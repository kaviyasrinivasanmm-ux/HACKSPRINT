from datetime import datetime, timezone
from functools import lru_cache
import os
import re
from typing import Any, Dict, List, Optional, Tuple
import uuid
import joblib

from app.services.ocr_service import extract_text_from_image

IMAGE_MODEL_PATH = os.path.join(os.path.dirname(__file__), "../../models/image_clf.joblib")


@lru_cache(maxsize=1)
def load_image_model():
    """Load and cache models/image_clf.joblib once in memory."""
    if os.path.exists(IMAGE_MODEL_PATH):
        return joblib.load(IMAGE_MODEL_PATH)
    return None


def warmup_image_model():
    clf = load_image_model()
    if clf is not None:
        clf.predict(["warmup screenshot notification check"])


def predict_image_text_scam(text: str) -> Optional[Tuple[str, float, int, int]]:
    """
    Run the saved TF-IDF + LogisticRegression image-text pipeline on OCR-extracted text.
    Returns (label, scam_prob, ml_score, confidence) or None.
    """
    clf = load_image_model()
    if clf is None or not (text or "").strip():
        return None
    probs = clf.predict_proba([text])[0]
    safe_prob = float(probs[0])
    scam_prob = float(probs[1])
    ml_score = int(round(scam_prob * 100))
    confidence = int(round(max(scam_prob, safe_prob) * 100))
    label = "Suspicious" if scam_prob >= 0.5 else "Safe"
    return label, round(scam_prob, 4), ml_score, confidence


def extract_context_indicators(text: str) -> Tuple[List[Dict[str, Any]], int, str]:
    """
    Context-aware indicator extraction on OCR-extracted text.
    Does NOT flag benign mentions of 'OTP' or 'payment' without scam context.
    """
    lower = (text or "").lower()
    indicators: List[Dict[str, Any]] = []
    rule_score = 0
    threat_type = "None detected"

    has_never_share_warning = bool(
        re.search(r"\b(do not|don't|never)\s+share\s+(this\s+)?(your\s+)?(otp|pin|cvv)\b", lower)
    )
    has_receipt_context = bool(
        re.search(r"\b(payment\s+of|paid\s+rs|was\s+successful|upi\s+(ref|transaction\s+id)|order\s+id|receipt|credited\s+with|debited\s+from)\b", lower)
    )

    # 1. OTP / PIN theft in suspicious request context (ignore protective bank OTP notices)
    if not has_never_share_warning and re.search(
        r"\b(share|send|forward|provide|tell|enter|confirm)\b.{0,35}\b(otp|6-digit\s+code|verification\s+code|upi\s*pin|cvv|atm\s*pin|netbanking\s*pin)\b"
        r"|\baccidentally\s+sent.{0,25}\botp\b",
        lower,
    ):
        rule_score += 36
        threat_type = "Financial scam"
        indicators.append({
            "id": "ind-ocr-otp-theft",
            "label": "Suspicious request for OTP, PIN, or CVV",
            "description": "Extracted text asks the user to share or enter a secret OTP, PIN, or CVV.",
            "severity": "high",
        })

    # 2. UPI / payment bait context (ignore genuine payment receipts)
    if re.search(
        r"\b(pay|send)\s+(rs\.?|inr|₹)?\s*\d+.{0,35}\b(fee|registration|processing|clearance|customs|redelivery|verification\s+fee)\b"
        r"|\b(scan\s+qr|approve\s+collect|enter\s+(your\s+)?upi\s*pin).{0,40}\b(receive|refund|cashback|reward|claim|won)\b"
        r"|\b(receive\s+money|claim\s+refund).{0,35}\b(upi\s*pin|scan\s+qr|link)\b",
        lower,
    ):
        rule_score += 36
        threat_type = "Financial scam"
        indicators.append({
            "id": "ind-ocr-upi-bait",
            "label": "Suspicious payment fee or UPI collect trap",
            "description": "Asks to pay a fee, scan a QR code, or enter a UPI PIN to receive money or a refund.",
            "severity": "high",
        })
    elif not has_receipt_context and re.search(r"\b(refund\s+link|verify\s+upi|kyc\s+fee)\b", lower):
        rule_score += 28
        threat_type = "Financial scam"
        indicators.append({
            "id": "ind-ocr-payment-bait",
            "label": "Suspicious payment or refund link",
            "description": "Contains refund/verification payment bait outside a genuine receipt context.",
            "severity": "medium",
        })

    # 3. Account suspension / urgency / legal threat
    if re.search(
        r"\b(blocked|suspended|deactivated|frozen|disconnected|banned|detained|legal\s+notice|arrest|warrant|penalty)\b",
        lower,
    ) and re.search(
        r"\b(within\s+\d+\s+hours?|in\s+\d+\s+hours?|today|tonight|immediately|urgent|act\s+now|update\s+(kyc|pan)|click|call)\b",
        lower,
    ):
        rule_score += 30
        if threat_type == "None detected":
            threat_type = "Phishing"
        indicators.append({
            "id": "ind-ocr-urgency-threat",
            "label": "Account suspension or legal urgency threat",
            "description": "Threatens account block, disconnection, or legal action with an urgent deadline.",
            "severity": "high",
        })

    # 4. Suspicious URLs / unencrypted links / shortened links
    if re.search(r"\.(xyz|top|tk|ml|ga|cf|gq|click|loan|buzz|icu|vip)\b", lower) or re.search(
        r"http://[^\s]+(login|verify|secure|bank|kyc|account|update|track|pay|refund)", lower
    ):
        rule_score += 32
        if threat_type == "None detected":
            threat_type = "Phishing"
        indicators.append({
            "id": "ind-ocr-suspicious-url",
            "label": "Suspicious or unencrypted verification link",
            "description": "Screenshot contains an unencrypted HTTP link or high-risk domain extension.",
            "severity": "high",
        })
    elif re.search(r"\b(bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|t\.me)\b", lower):
        rule_score += 20
        if threat_type == "None detected":
            threat_type = "Phishing"
        indicators.append({
            "id": "ind-ocr-short-url",
            "label": "Shortened or Telegram redirect link",
            "description": "Conceals the real destination behind a shortened or external chat link.",
            "severity": "medium",
        })

    # 5. Fake lottery / prize / job / callback traps
    if re.search(r"\b(won|winner|lottery|lucky\s+draw|scratch\s+card)\b", lower) and re.search(
        r"\b(prize|claim|reward|cash|iphone|rs\.?|₹)\b", lower
    ):
        rule_score += 30
        threat_type = "Lottery/prize scam"
        indicators.append({
            "id": "ind-ocr-prize",
            "label": "Unexpected lottery or prize claim",
            "description": "Promises an unexpected prize or reward.",
            "severity": "high",
        })

    if re.search(r"\b(earn\s+rs\.?|daily\s+payout|work\s+from\s+home|liking\s+youtube|rating\s+hotels|data\s+entry)\b", lower):
        rule_score += 28
        if threat_type == "None detected":
            threat_type = "Other suspicious"
        indicators.append({
            "id": "ind-ocr-job-scam",
            "label": "Suspicious work-from-home or task job offer",
            "description": "Matches common high-daily-pay task or registration-fee job scams.",
            "severity": "medium",
        })

    if re.search(r"\b(call|whatsapp|contact)\b.{0,30}\b(?:\+91[-\s]?)?[6-9]\d{9}\b", lower):
        rule_score += 20
        if threat_type == "None detected":
            threat_type = "Fake/impersonation"
        indicators.append({
            "id": "ind-ocr-callback",
            "label": "Unsolicited personal callback number",
            "description": "Asks to call or message a personal 10-digit mobile number.",
            "severity": "medium",
        })

    return indicators, min(100, rule_score), threat_type


def analyze_image_content(
    image_bytes: Optional[bytes] = None,
    image_data_url: Optional[str] = None,
    filename: Optional[str] = None,
    extra_text: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Complete image upload -> OpenCV preprocessing -> Tesseract OCR -> ML classification -> risk analysis.
    """
    try:
        ocr_result = extract_text_from_image(
            image_bytes=image_bytes,
            image_data_url=image_data_url,
            filename=filename,
        )
    except RuntimeError:
        if not (extra_text or "").strip():
            raise
        fallback_text = (extra_text or "").strip()
        ocr_result = {
            "raw_text": fallback_text,
            "normalized_text": fallback_text,
            "ocr_confidence": 70.0,
            "word_count": len(fallback_text.split()),
            "preprocessing_applied": ["client_ocr_fallback"],
        }

    extracted_text = ocr_result["normalized_text"] or (extra_text or "").strip()
    ocr_confidence = float(ocr_result["ocr_confidence"])
    word_count = len(extracted_text.split())

    if len(extracted_text.strip()) < 6 or word_count < 2:
        return {
            "id": f"chk-{uuid.uuid4().hex[:8]}",
            "inputType": "image",
            "threatType": "Other suspicious",
            "riskScore": 50,
            "riskLevel": "needs_review",
            "riskCategory": "NEEDS_REVIEW",
            "confidence": 25,
            "ocrConfidence": ocr_confidence,
            "extractedText": extracted_text or None,
            "modelPrediction": None,
            "modelProbability": None,
            "indicators": [{
                "id": "ind-ocr-unreadable",
                "label": "Could not extract enough readable text from image",
                "description": "Image text is too blurry, small, or absent for reliable OCR classification.",
                "severity": "medium",
            }],
            "recommendation": "needs_review",
            "summary": "Could not extract sufficient readable text from the image. Please upload a clearer screenshot or paste the text directly.",
            "createdAt": datetime.now(timezone.utc).isoformat(),
            "rawInputPreview": str(filename or "Uploaded image")[:240],
        }

    ml_pred = predict_image_text_scam(extracted_text)
    indicators, rule_score, threat_type = extract_context_indicators(extracted_text)

    model_prediction = None
    model_probability = None
    ml_confidence = None
    ml_score = 0

    if ml_pred is not None:
        model_prediction, model_probability, ml_score, ml_confidence = ml_pred
        if model_probability >= 0.5:
            if threat_type == "None detected":
                threat_type = "Other suspicious"
            indicators.append({
                "id": "ind-image-ml",
                "label": "OCR Image-Text ML model flagged as suspicious",
                "description": f"Trained TF-IDF image-text classifier predicted suspicious ({ml_score}% probability).",
                "severity": "high" if model_probability >= 0.7 else "medium",
            })
        else:
            indicators.append({
                "id": "ind-image-legit",
                "label": "OCR Image-Text ML model predicted safe",
                "description": f"Trained TF-IDF image-text classifier predicted safe ({ml_confidence}% probability).",
                "severity": "low",
            })

    # Combine ML probability and contextual indicator score without inflating benign receipts/OTPs
    if ml_pred is not None and model_probability is not None:
        if model_probability >= 0.5:
            final_score = max(ml_score, min(100, int(round(0.65 * ml_score + 0.35 * max(ml_score, rule_score)))))
        else:
            # If ML says Safe and no high-severity scam context matched, keep score in LOW range
            final_score = max(ml_score, rule_score) if rule_score >= 34 else ml_score
    else:
        final_score = max(5, rule_score)

    final_score = max(1, min(100, final_score))
    risk_level = "low" if final_score <= 33 else "medium" if final_score <= 66 else "high"
    risk_category = risk_level.upper()
    recommendation = "safe" if risk_level == "low" else "suspicious"

    # Combine model confidence with OCR readability confidence
    base_conf = ml_confidence if ml_confidence is not None else 75
    combined_confidence = int(round(min(99, max(35, 0.75 * base_conf + 0.25 * ocr_confidence))))

    summary = (
        f"No significant scam pattern detected in extracted screenshot text (OCR confidence: {ocr_confidence:.1f}%)."
        if recommendation == "safe"
        else f"Potential {threat_type.lower()} detected in screenshot ({final_score}/100, OCR confidence: {ocr_confidence:.1f}%). Verify before taking action."
    )

    return {
        "id": f"chk-{uuid.uuid4().hex[:8]}",
        "inputType": "image",
        "threatType": threat_type,
        "riskScore": final_score,
        "riskLevel": risk_level,
        "riskCategory": risk_category,
        "confidence": combined_confidence,
        "ocrConfidence": ocr_confidence,
        "extractedText": extracted_text,
        "modelPrediction": model_prediction,
        "modelProbability": model_probability,
        "indicators": indicators,
        "recommendation": recommendation,
        "summary": summary,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "rawInputPreview": extracted_text[:240],
        "preprocessingApplied": ocr_result["preprocessing_applied"],
    }
