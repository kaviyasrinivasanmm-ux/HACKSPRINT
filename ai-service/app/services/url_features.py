import re
from typing import Iterable, List
import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin

SUSPICIOUS_TLDS = (".xyz", ".top", ".tk", ".ml", ".ga", ".cf", ".gq", ".click", ".loan", ".buzz", ".icu", ".vip", ".club", ".info")
BRAND_KEYWORDS = ("paypal", "login", "secure", "verify", "account", "update", "bank", "ebay", "apple", "microsoft", "sbi", "hdfc", "icici", "paytm", "amazon", "skype")
IP_RE = re.compile(r"^\d{1,3}(?:\.\d{1,3}){3}$")


def normalize_url_for_model(url: str) -> str:
    """
    Normalize a raw URL string to match PhishStorm's `domain` column format
    (scheme stripped, whitespace trimmed, lowercase).
    Used identically during training and inference.
    """
    s = str(url or "").strip()
    s = re.sub(r"^https?://", "", s, flags=re.I)
    return s.lower()


def is_valid_url_string(url: str) -> bool:
    s = normalize_url_for_model(url)
    if len(s) < 4 or " " in s or "." not in s:
        return False
    return True


class UrlLexicalTransformer(BaseEstimator, TransformerMixin):
    """
    Extracts purely lexical features from a normalized URL string.
    Never fetches or resolves URLs and does not depend on PhishStorm's
    precomputed search-engine/ranking columns.
    """

    def fit(self, X: Iterable[str], y=None):
        return self

    def transform(self, X: Iterable[str]) -> np.ndarray:
        rows: List[List[float]] = []
        for raw in X:
            s = normalize_url_for_model(raw)
            host = s.split("/", 1)[0].split("?", 1)[0]
            length = float(len(s))
            host_len = float(len(host))
            dots = float(s.count("."))
            hyphens = float(s.count("-"))
            slashes = float(s.count("/"))
            digits = float(sum(c.isdigit() for c in s))
            at_count = float(s.count("@"))
            q_count = float(s.count("?"))
            eq_count = float(s.count("="))
            pct_count = float(s.count("%"))
            is_ip = 1.0 if IP_RE.match(host) else 0.0
            sus_tld = 1.0 if any(host.endswith(tld) for tld in SUSPICIOUS_TLDS) else 0.0
            brand_hits = float(sum(1 for kw in BRAND_KEYWORDS if kw in s))
            rows.append([
                length,
                host_len,
                dots,
                hyphens,
                slashes,
                digits,
                digits / max(1.0, length),
                at_count,
                q_count,
                eq_count,
                pct_count,
                is_ip,
                sus_tld,
                brand_hits,
            ])
        return np.asarray(rows, dtype=np.float64)
