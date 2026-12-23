from functools import lru_cache
import os
from typing import Optional, Tuple
import joblib

MESSAGE_MODEL_PATH = os.path.join(os.path.dirname(__file__), "../../models/message_clf.joblib")


@lru_cache(maxsize=1)
def load_message_model():
    """Load and cache models/message_clf.joblib once in memory."""
    if os.path.exists(MESSAGE_MODEL_PATH):
        return joblib.load(MESSAGE_MODEL_PATH)
    return None


def warmup_message_model():
    clf = load_message_model()
    if clf is not None:
        clf.predict(["warmup message check"])


def predict_message_scam(text: str) -> Optional[Tuple[str, float, int, int]]:
    """
    Runs the saved TF-IDF + LogisticRegression message pipeline on plain text.
    Returns (label, scam_prob, ml_score, confidence) or None.
    """
    clf = load_message_model()
    if clf is None or not (text or "").strip():
        return None
    probs = clf.predict_proba([text])[0]
    safe_prob = float(probs[0])
    scam_prob = float(probs[1])
    ml_score = int(round(scam_prob * 100))
    confidence = int(round(max(scam_prob, safe_prob) * 100))
    label = "Suspicious" if scam_prob >= 0.5 else "Safe"
    return label, round(scam_prob, 4), ml_score, confidence
