import re
from typing import Iterable, List
from sklearn.base import BaseEstimator, TransformerMixin

URL_RE = re.compile(r"(?:https?|hxxps?)://[^\s<>\"']+|www\.[^\s<>\"']+", re.I)
UPI_RE = re.compile(r"\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[-\s]?)?\d{8,12}\b")
MONEY_NUM_RE = re.compile(r"\b\d+(?:[.,]\d+)?\b")
PUNCT_RE = re.compile(r"[^a-z0-9_\s]")
WS_RE = re.compile(r"\s+")


def normalize_message_text(text: str) -> str:
    """
    Shared text normalization for SMS & WhatsApp messages (used identically
    in training and inference). Preserves scam indicator words (otp, upi, kyc,
    urgent, verify, payment, etc.) and normalizes URLs, UPI handles, phones,
    and numeric amounts into informative tokens.
    """
    s = str(text or "").strip().lower()
    if not s:
        return ""

    # Replace URLs with urltoken + preserve TLD hint
    def _url_repl(m: re.Match) -> str:
        u = m.group(0)
        tld_match = re.search(r"\.(xyz|top|tk|ml|ga|cf|gq|icu|info|com|in|org)\b", u)
        tld_tok = f" tld_{tld_match.group(1)} " if tld_match else " "
        return f" urltoken{tld_tok}"

    s = URL_RE.sub(_url_repl, s)
    s = UPI_RE.sub(" upihandletoken ", s)
    s = PHONE_RE.sub(" phonetoken ", s)
    s = MONEY_NUM_RE.sub(" numtoken ", s)
    s = PUNCT_RE.sub(" ", s)
    s = WS_RE.sub(" ", s).strip()
    return s


class MessageTextNormalizer(BaseEstimator, TransformerMixin):
    """Scikit-learn compatible transformer wrapping normalize_message_text."""

    def fit(self, X: Iterable[str], y=None):
        return self

    def transform(self, X: Iterable[str]) -> List[str]:
        return [normalize_message_text(item) for item in X]
