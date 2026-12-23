from functools import lru_cache
import base64
import importlib
from io import BytesIO
import os
import re
from urllib.parse import urlparse
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import joblib
from app.services.url_features import normalize_url_for_model
from app.services.email_service import predict_email_phishing, warmup_email_model
from app.services.message_service import predict_message_scam, warmup_message_model
from app.services.image_service import analyze_image_content, warmup_image_model
from app.services.ocr_service import extract_text_from_image

MODEL_PATH = os.path.join(os.path.dirname(__file__), "../../models/threat_clf.joblib")
MODEL_VERSION = "phishstorm-url-logreg-v2.0"

BRAND_OFFICIAL_DOMAINS = {
    "sbi": ["sbi.co.in", "onlinesbi.sbi", "onlinesbi.com"],
    "hdfc": ["hdfcbank.com"],
    "icici": ["icicibank.com"],
    "axis": ["axisbank.com"],
    "paytm": ["paytm.com"],
    "phonepe": ["phonepe.com"],
    "gpay": ["pay.google.com", "google.com"],
    "amazon": ["amazon.in", "amazon.com"],
    "google": ["google.com", "accounts.google.com"],
    "uidai": ["uidai.gov.in"],
}


@lru_cache(maxsize=1)
def _load_model():
    """Load and cache the scikit-learn pipeline once in memory."""
    if os.path.exists(MODEL_PATH):
        return joblib.load(MODEL_PATH)
    return None


def warmup_model():
    clf = _load_model()
    if clf is not None:
        clf.predict([normalize_url_for_model("https://example.com")])
    warmup_email_model()
    warmup_message_model()
    warmup_image_model()


def _try_ocr_from_data_url(image_data_url: Optional[str]) -> str:
    if not image_data_url or not image_data_url.startswith("data:image/"):
        return ""
    if image_data_url.startswith("data:image/svg+xml"):
        return ""
    try:
        res = extract_text_from_image(image_data_url=image_data_url)
        return res.get("normalized_text", "")
    except Exception:
        return ""


def analyze_content(payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Static/lexical + optional OCR + ML content analysis. NEVER fetches or resolves URLs.
    """
    input_type = payload.get("inputType", "url")
    if input_type == "image" and payload.get("imageDataUrl"):
        return analyze_image_content(
            image_data_url=payload.get("imageDataUrl"),
            filename=payload.get("fileName"),
            extra_text=payload.get("text"),
        )
    ocr_text = _try_ocr_from_data_url(payload.get("imageDataUrl")) if input_type in {"image", "sms"} and not payload.get("text") else ""
    combined = " ".join(
        [
            str(payload.get("url") or ""),
            str(payload.get("text") or ""),
            ocr_text,
            str(payload.get("sender") or ""),
            str(payload.get("subject") or ""),
            str(payload.get("fileName") or ""),
        ]
    ).lower()

    indicators: List[Dict[str, Any]] = []
    score = 5
    threat_type = "None detected"

    # URL lexical checks
    raw_url = (payload.get("url") or "").strip()
    if raw_url:
        norm_url = raw_url if re.match(r"^https?://", raw_url, re.I) else f"http://{raw_url}"
        hostname = (urlparse(norm_url).hostname or raw_url).lower()

        if re.match(r"^\d{1,3}(?:\.\d{1,3}){3}$", hostname):
            score += 40
            indicators.append({
                "id": "ind-ip-url",
                "label": "Raw IP address instead of domain name",
                "description": "Legitimate services use official domains, not raw IP addresses.",
                "severity": "high",
            })
            threat_type = "Phishing"

        if "@" in raw_url:
            score += 35
            indicators.append({
                "id": "ind-at-url",
                "label": "Deceptive '@' symbol in URL",
                "description": "Can disguise the real website destination.",
                "severity": "high",
            })
            threat_type = "Phishing"

        for brand, official_list in BRAND_OFFICIAL_DOMAINS.items():
            if brand in hostname:
                if not any(hostname == off or hostname.endswith(f".{off}") for off in official_list):
                    score += 42
                    indicators.append({
                        "id": "ind-lookalike-brand",
                        "label": f"Possible {brand.upper()} lookalike domain",
                        "description": f"The domain '{hostname}' mentions '{brand}' but is not an official {brand.upper()} domain.",
                        "severity": "high",
                    })
                    threat_type = "Fake/impersonation"
                    break

    if re.search(r"\.(xyz|top|tk|ml|ga|cf|gq|click|loan|buzz|icu|vip|club)\b", combined):
        score += 32
        indicators.append({
            "id": "ind-tld",
            "label": "Suspicious domain ending",
            "description": "Uses a domain extension frequently seen in temporary phishing sites.",
            "severity": "high",
        })
        if threat_type == "None detected":
            threat_type = "Phishing"

    if re.search(r"http://[^\s]+(login|verify|secure|bank|kyc|account|update|signin)", combined):
        score += 28
        indicators.append({
            "id": "ind-http-login",
            "label": "Unencrypted login or verification link",
            "description": "Legitimate banks do not ask you to sign in over unencrypted http:// links.",
            "severity": "high",
        })
        threat_type = "Phishing"

    if re.search(r"\b(bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd)\b", combined):
        score += 22
        indicators.append({
            "id": "ind-short",
            "label": "Hidden destination link",
            "description": "Shortened URL conceals the real destination.",
            "severity": "medium",
        })

    if re.search(r"\b(urgent|immediately|expires today|blocked|suspended|deactivated|within 24 hours|last warning|act now|2 hours|disconnected|electricity bill|power cut|customs|parcel seized|arrest|warrant|legal notice)\b", combined):
        score += 30
        indicators.append({
            "id": "ind-urgency",
            "label": "High-pressure urgency or threat",
            "description": "Creates artificial deadlines or fear so you act without verifying.",
            "severity": "medium",
        })
        if threat_type == "None detected":
            threat_type = "Phishing"

    if re.search(r"\b(call|helpline|contact|whatsapp)\b.*\b(?:\+91[-\s]?)?[6-9]\d{9}\b", combined):
        score += 20
        indicators.append({
            "id": "ind-callback-trap",
            "label": "Unsolicited callback phone number",
            "description": "Urges calling a personal mobile number instead of an official helpline.",
            "severity": "medium",
        })
        if threat_type == "None detected":
            threat_type = "Fake/impersonation"

    if re.search(r"\b(otp|pin|cvv|password|kyc|aadhaar|pan card|reactivate|verify account|update pan|bank details)\b", combined):
        score += 32
        indicators.append({
            "id": "ind-creds",
            "label": "Requests sensitive credentials or KYC",
            "description": "Genuine organizations never ask for OTP, PIN, or CVV via links or messages.",
            "severity": "high",
        })
        threat_type = "Financial scam"

    if re.search(r"\b(send rs|pay rs|processing fee|registration fee|scan qr|upi pin|receive money|refund link)\b", combined):
        score += 30
        indicators.append({
            "id": "ind-payment-bait",
            "label": "Suspicious payment or fee request",
            "description": "You never need to pay a fee or enter a UPI PIN to receive money.",
            "severity": "high",
        })
        threat_type = "Financial scam"

    if re.search(r"\b(won|winner|lottery|prize|cashback|reward|lucky draw)\b", combined):
        score += 28
        indicators.append({
            "id": "ind-prize",
            "label": "Unexpected prize or cashback offer",
            "description": "Commonly used to trick users into paying fees or sharing bank details.",
            "severity": "high",
        })
        threat_type = "Lottery/prize scam"

    ml_confidence = None
    model_prediction = None
    model_probability = None
    clf = _load_model()
    if input_type == "url" and clf is not None and raw_url:
        norm_for_ml = normalize_url_for_model(raw_url)
        probs = clf.predict_proba([norm_for_ml])[0]
        legit_prob = float(probs[0])
        phish_prob = float(probs[1])
        ml_score = int(round(phish_prob * 100))
        ml_confidence = int(round(max(phish_prob, legit_prob) * 100))
        model_prediction = "Phishing" if phish_prob >= 0.5 else "Legitimate"
        model_probability = round(phish_prob, 4)

        # Ensure model probability >= 34% contributes to risk score (prevents borderline phishing from falling into Low Risk)
        if ml_score >= 34:
            score = max(score, ml_score)

        if phish_prob >= 0.5:
            if threat_type == "None detected":
                threat_type = "Phishing"
            indicators.append({
                "id": "ind-phishstorm-ml",
                "label": "PhishStorm URL model flagged as phishing",
                "description": f"Trained PhishStorm URL classifier predicted phishing ({ml_score}% probability).",
                "severity": "high" if phish_prob >= 0.7 else "medium",
            })
        else:
            indicators.append({
                "id": "ind-phishstorm-legit",
                "label": "PhishStorm URL model predicted legitimate",
                "description": f"Trained PhishStorm URL classifier predicted legitimate ({int(round(legit_prob * 100))}% probability).",
                "severity": "low",
            })

    if input_type == "email" and (payload.get("text") or payload.get("subject")):
        email_pred = predict_email_phishing(
            subject=str(payload.get("subject") or ""),
            body=str(payload.get("text") or ""),
            sender=str(payload.get("sender") or ""),
        )
        if email_pred is not None:
            e_label, e_prob, e_score, e_conf = email_pred
            model_prediction = e_label
            model_probability = e_prob
            ml_confidence = e_conf
            if e_score >= 34:
                score = max(score, e_score)
            if e_prob >= 0.5:
                if threat_type == "None detected":
                    threat_type = "Phishing"
                indicators.append({
                    "id": "ind-email-ml",
                    "label": "Email ML model flagged as phishing",
                    "description": f"Trained 53-feature email classifier predicted phishing ({e_score}% probability).",
                    "severity": "high" if e_prob >= 0.7 else "medium",
                })
            else:
                indicators.append({
                    "id": "ind-email-legit",
                    "label": "Email ML model predicted legitimate",
                    "description": f"Trained 53-feature email classifier predicted legitimate ({e_conf}% probability).",
                    "severity": "low",
                })

    msg_text = str(payload.get("text") or ocr_text or "").strip()
    if input_type == "sms" and msg_text:
        msg_pred = predict_message_scam(msg_text)
        if msg_pred is not None:
            m_label, m_prob, m_score, m_conf = msg_pred
            model_prediction = m_label
            model_probability = m_prob
            ml_confidence = m_conf
            if m_score >= 34:
                score = max(score, m_score)
            if m_prob >= 0.5:
                if threat_type == "None detected":
                    threat_type = "Other suspicious"
                indicators.append({
                    "id": "ind-message-ml",
                    "label": "SMS/WhatsApp ML model flagged as suspicious",
                    "description": f"Trained message classifier predicted suspicious ({m_score}% probability).",
                    "severity": "high" if m_prob >= 0.7 else "medium",
                })
            else:
                indicators.append({
                    "id": "ind-message-legit",
                    "label": "SMS/WhatsApp ML model predicted safe",
                    "description": f"Trained message classifier predicted safe ({m_conf}% probability).",
                    "severity": "low",
                })

    is_image = input_type == "image" or (input_type == "sms" and not (payload.get("text") or "").strip() and bool(payload.get("fileName")))
    has_real_content = bool(raw_url) or len((payload.get("text") or "").strip()) >= 8 or len(ocr_text) >= 5 or len(indicators) > 0

    if not has_real_content:
        return {
            "id": f"chk-{uuid.uuid4().hex[:8]}",
            "inputType": input_type,
            "threatType": "Other suspicious",
            "riskScore": 50,
            "riskLevel": "needs_review",
            "confidence": 25,
            "extractedText": ocr_text or None,
            "indicators": [{
                "id": "ind-unreadable",
                "label": "Could not extract readable text from image" if is_image else "Insufficient content to verify safely",
                "description": "Please paste the message text directly or submit for manual review.",
                "severity": "medium",
            }],
            "recommendation": "needs_review",
            "summary": "Could not analyze this content with enough confidence. Please paste text/links directly or report for manual review.",
            "createdAt": datetime.now(timezone.utc).isoformat(),
            "rawInputPreview": str(payload.get("fileName") or raw_url or "Uploaded content")[:240],
        }

    final_score = min(100, score)
    risk_level = "low" if final_score <= 33 else "medium" if final_score <= 66 else "high"
    recommendation = "safe" if risk_level == "low" else "suspicious"
    confidence = ml_confidence if ml_confidence is not None else (90 if len(indicators) >= 2 else 78 if len(indicators) == 1 else 74)

    if risk_level == "low" and not indicators:
        indicators.append({
            "id": "ind-clean",
            "label": "No known scam patterns matched",
            "description": "Automated check did not find common phishing or credential-harvesting patterns.",
            "severity": "low",
        })

    summary = (
        "No significant threat detected. Always verify the sender before sharing personal details."
        if recommendation == "safe"
        else f"Potential {threat_type.lower()} detected ({final_score}/100). Do not click links, reply, or pay."
    )

    preview = raw_url or payload.get("text") or ocr_text or payload.get("fileName") or "Submitted content"
    return {
        "id": f"chk-{uuid.uuid4().hex[:8]}",
        "inputType": input_type,
        "threatType": threat_type,
        "riskScore": final_score,
        "riskLevel": risk_level,
        "confidence": confidence,
        "modelPrediction": model_prediction,
        "modelProbability": model_probability,
        "extractedText": ocr_text or None,
        "indicators": indicators,
        "recommendation": recommendation,
        "summary": summary,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "rawInputPreview": str(preview)[:240],
    }
