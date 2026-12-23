import re
from datetime import datetime
from typing import Any, Dict, List, Optional
import dateparser

DATE_TOKEN_RE = re.compile(
    r"\b(?:\d{1,2}/\d{1,2}/\d{2,4}|\d{4}-\d{2}-\d{2}|yesterday|today|last\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b",
    re.I,
)


def generate_timeline_events(
    case_id: str,
    submitted_at: str,
    incident_date: str,
    incident_time: Optional[str],
    discovery_date: str,
    description: str,
    transaction_id: Optional[str],
) -> List[Dict[str, Any]]:
    events: List[Dict[str, Any]] = []
    time_part = incident_time or "09:00"

    if incident_date:
        events.append({
            "id": f"aitl-{case_id}-1",
            "caseId": case_id,
            "timestamp": f"{incident_date}T{time_part}:00.000Z",
            "precision": "exact" if incident_time else "date-only",
            "title": "Reported incident occurrence",
            "description": "Primary incident date recorded by citizen.",
            "sourceRef": "complaint.incidentDate",
            "confidence": 0.92,
            "type": "contact",
            "origin": "generated",
            "reviewStatus": "unreviewed",
        })

    if transaction_id:
        events.append({
            "id": f"aitl-{case_id}-tx",
            "caseId": case_id,
            "timestamp": f"{incident_date or discovery_date}T{time_part}:15.000Z",
            "precision": "approximate",
            "title": "Financial transaction referenced",
            "description": f"Transaction ID {transaction_id}",
            "sourceRef": "complaint.transactionId",
            "confidence": 0.88,
            "type": "payment",
            "origin": "generated",
            "reviewStatus": "unreviewed",
        })

    # Parse date expressions in description relative to submitted_at
    try:
        base_dt = datetime.fromisoformat(submitted_at.replace("Z", "+00:00"))
    except Exception:
        base_dt = datetime.utcnow()

    for idx, m in enumerate(DATE_TOKEN_RE.finditer(description or "")):
        token = m.group(0)
        parsed = dateparser.parse(
            token,
            settings={"RELATIVE_BASE": base_dt.replace(tzinfo=None), "DATE_ORDER": "DMY"},
        )
        if parsed:
            events.append({
                "id": f"aitl-{case_id}-ext-{idx}",
                "caseId": case_id,
                "timestamp": parsed.isoformat() + "Z",
                "precision": "approximate",
                "title": f"Date mention in narrative ('{token}')",
                "description": description[max(0, m.start() - 30):min(len(description), m.end() + 40)],
                "sourceRef": "complaint.description",
                "confidence": 0.7,
                "type": "message",
                "origin": "generated",
                "reviewStatus": "unreviewed",
            })

    if discovery_date:
        warning = (
            "Discovery date appears earlier than incident date."
            if incident_date and discovery_date < incident_date
            else None
        )
        events.append({
            "id": f"aitl-{case_id}-disc",
            "caseId": case_id,
            "timestamp": f"{discovery_date}T18:00:00.000Z",
            "precision": "date-only",
            "title": "Incident discovered by reporter",
            "description": "Citizen noticed the suspicious activity.",
            "sourceRef": "complaint.discoveryDate",
            "confidence": 0.9,
            "type": "discovery",
            "origin": "generated",
            "reviewStatus": "unreviewed",
            "inconsistencyWarning": warning,
        })

    events.append({
        "id": f"aitl-{case_id}-rep",
        "caseId": case_id,
        "timestamp": submitted_at,
        "precision": "exact",
        "title": "Complaint filed on HACKSPRINT",
        "description": f"Case {case_id} formally logged.",
        "sourceRef": "case.submittedAt",
        "confidence": 1.0,
        "type": "report",
        "origin": "generated",
        "reviewStatus": "unreviewed",
    })

    events.sort(key=lambda e: e["timestamp"])
    return events
