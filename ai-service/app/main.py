from contextlib import asynccontextmanager
import os
import time
import uuid
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.models.schemas import (
    ContentAnalyzeRequest,
    CorrelateRequest,
    EntityExtractRequest,
    InsightsRequest,
    TimelineRequest,
)
from app.services.content import MODEL_VERSION, analyze_content, warmup_model
from app.services.correlation import correlate_entities
from app.services.entities import extract_entities_from_case
from app.services.image_service import analyze_image_content
from app.services.ocr_service import is_tesseract_available
from app.services.timeline import generate_timeline_events


@asynccontextmanager
async def lifespan(app: FastAPI):
    warmup_model()
    yield


app = FastAPI(title="HACKSPRINT AI Service", version="1.0.0", lifespan=lifespan)

# Simple in-memory cache keyed by (endpoint, case_id/hash, model_version)
_RESPONSE_CACHE: dict[str, dict] = {}

origins = [o.strip() for o in os.getenv("AI_CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={
            "code": "AI_INTERNAL_ERROR",
            "message": "An internal AI processing error occurred.",
            "requestId": str(uuid.uuid4()),
        },
    )


@app.get("/v1/health")
def health():
    return {
        "status": "ok",
        "model_version": MODEL_VERSION,
        "ocr_available": is_tesseract_available(),
        "spacy_available": os.getenv("AI_ENABLE_SPACY", "false").lower() == "true",
    }


@app.get("/v1/models")
def models():
    return {
        "models": [
            {"name": "threat-classifier", "version": MODEL_VERSION, "type": "tfidf+logreg"},
            {"name": "ocr-image-classifier", "version": "ocr-tfidf-logreg-v1.0", "type": "opencv+tesseract+tfidf+logreg"},
            {"name": "entity-extractor", "version": "regex-phonenumbers-tld-v1", "type": "rule+validator"},
        ]
    }


@app.post("/v1/entities/extract")
def extract_entities(req: EntityExtractRequest):
    cache_key = f"ent:{req.case_id}:{hash(req.description)}:{len(req.evidence_texts)}:{MODEL_VERSION}"
    if cache_key in _RESPONSE_CACHE:
        return _RESPONSE_CACHE[cache_key]
    t0 = time.time()
    entities = extract_entities_from_case(
        req.case_id,
        req.description,
        req.suspect,
        [e.model_dump() for e in req.evidence_texts],
    )
    res = {
        "requestId": str(uuid.uuid4()),
        "model_version": MODEL_VERSION,
        "processingMs": int((time.time() - t0) * 1000),
        "entities": entities,
    }
    if len(_RESPONSE_CACHE) > 256:
        _RESPONSE_CACHE.clear()
    _RESPONSE_CACHE[cache_key] = res
    return res


@app.post("/v1/correlate")
def correlate(req: CorrelateRequest):
    t0 = time.time()
    relations = correlate_entities(req.case_id, req.entities, req.other_cases)
    return {
        "requestId": str(uuid.uuid4()),
        "model_version": MODEL_VERSION,
        "processingMs": int((time.time() - t0) * 1000),
        "relations": relations,
    }


@app.post("/v1/timeline/generate")
def timeline(req: TimelineRequest):
    t0 = time.time()
    events = generate_timeline_events(
        req.case_id,
        req.submitted_at,
        req.incident_date,
        req.incident_time,
        req.discovery_date,
        req.description,
        req.transaction_id,
    )
    return {
        "requestId": str(uuid.uuid4()),
        "model_version": MODEL_VERSION,
        "processingMs": int((time.time() - t0) * 1000),
        "events": events,
    }


@app.post("/v1/content/analyze")
def content_analyze(req: ContentAnalyzeRequest):
    return analyze_content(req.model_dump())


@app.post("/v1/content/analyze-image")
async def content_analyze_image(file: UploadFile = File(...)):
    image_bytes = await file.read()
    try:
        return analyze_image_content(image_bytes=image_bytes, filename=file.filename)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/v1/insights/generate")
def insights(req: InsightsRequest):
    t0 = time.time()
    generated = []
    xcase = [r for r in req.relations if r.get("type") == "same-entity-across-cases"]
    if xcase:
        linked = list({r.get("linkedCaseId") for r in xcase if r.get("linkedCaseId")})
        generated.append({
            "id": f"ins-{req.case_id}-xcase",
            "caseId": req.case_id,
            "title": f"Possible link to {', '.join(linked)}",
            "explanation": f"{len(xcase)} indicator(s) also appear in other accessible cases. Verify as an investigative lead.",
            "severity": "important",
            "confidence": 0.89,
            "reason": xcase[0].get("reason", "Cross-case entity overlap"),
            "evidenceRefs": linked,
            "linkedCaseIds": linked,
            "reviewStatus": "unreviewed",
            "modelVersion": MODEL_VERSION,
            "createdAt": req.entities[0]["firstSeen"] if req.entities else "",
        })
    return {
        "requestId": str(uuid.uuid4()),
        "model_version": MODEL_VERSION,
        "processingMs": int((time.time() - t0) * 1000),
        "insights": generated,
    }
