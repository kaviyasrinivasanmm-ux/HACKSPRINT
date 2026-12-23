from functools import lru_cache
import os
from typing import Optional, Tuple
import joblib
from app.services.email_features import extract_email_53_features

EMAIL_MODEL_PATH = os.path.join(os.path.dirname(__file__), "../../models/email_clf.joblib")


@lru_cache(maxsize=1)
def load_email_model():
    """Load and cache models/email_clf.joblib once in memory."""
    if os.path.exists(EMAIL_MODEL_PATH):
        return joblib.load(EMAIL_MODEL_PATH)
    return None


def warmup_email_model():
    clf = load_email_model()
    if clf is not None:
        vec = extract_email_53_features(subject="warmup", body="hello world")
        clf.predict(vec)


def predict_email_phishing(
    subject: str = "",
    body: str = "",
    sender: str = "",
) -> Optional[Tuple[str, float, int, int]]:
    """
    Extracts the 53 numerical features from incoming email fields and runs
    email_clf.joblib. Returns (label, phish_prob, ml_score, confidence) or None.
    """
    clf = load_email_model()
    if clf is None:
        return None
    vec = extract_email_53_features(subject=subject, body=body, sender=sender)
    probs = clf.predict_proba(vec)[0]
    legit_prob = float(probs[0])
    phish_prob = float(probs[1])
    ml_score = int(round(phish_prob * 100))
    confidence = int(round(max(phish_prob, legit_prob) * 100))
    label = "Phishing" if phish_prob >= 0.5 else "Legitimate"
    return label, round(phish_prob, 4), ml_score, confidence
