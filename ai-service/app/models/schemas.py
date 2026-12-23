from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class ErrorResponse(BaseModel):
    code: str
    message: str
    requestId: str


class EvidenceTextItem(BaseModel):
    id: str
    file_name: str
    text: str = Field(..., max_length=100000)


class EntityExtractRequest(BaseModel):
    case_id: str
    description: str = Field("", max_length=50000)
    suspect: Dict[str, Any] = Field(default_factory=dict)
    evidence_texts: List[EvidenceTextItem] = Field(default_factory=list)


class EntitySourceRef(BaseModel):
    evidenceId: Optional[str] = None
    field: str
    start: int
    end: int
    snippet: str


class ExtractedEntity(BaseModel):
    id: str
    caseId: str
    type: str
    rawValue: str
    normalizedValue: str
    confidence: float
    reason: str
    sources: List[EntitySourceRef]
    firstSeen: str
    occurrences: int
    flags: List[str] = Field(default_factory=list)
    reviewStatus: Literal["unreviewed", "confirmed", "dismissed"] = "unreviewed"


class CorrelateRequest(BaseModel):
    case_id: str
    entities: List[Dict[str, Any]] = Field(default_factory=list)
    other_cases: List[Dict[str, Any]] = Field(default_factory=list)


class TimelineRequest(BaseModel):
    case_id: str
    submitted_at: str
    incident_date: str = ""
    incident_time: Optional[str] = None
    discovery_date: str = ""
    description: str = Field("", max_length=50000)
    transaction_id: Optional[str] = None


class ContentAnalyzeRequest(BaseModel):
    inputType: Literal["url", "image", "email", "sms"]
    url: Optional[str] = Field(None, max_length=4000)
    text: Optional[str] = Field(None, max_length=25000)
    sender: Optional[str] = Field(None, max_length=320)
    subject: Optional[str] = Field(None, max_length=500)
    channel: Optional[Literal["sms", "whatsapp"]] = None
    fileName: Optional[str] = None
    imageDataUrl: Optional[str] = Field(None, max_length=5000000)


class InsightsRequest(BaseModel):
    case_id: str
    entities: List[Dict[str, Any]] = Field(default_factory=list)
    relations: List[Dict[str, Any]] = Field(default_factory=list)
    description: str = Field("", max_length=50000)
