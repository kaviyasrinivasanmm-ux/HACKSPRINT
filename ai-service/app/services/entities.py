import ipaddress
import re
from datetime import datetime, timezone
from typing import Any, Dict, List
import phonenumbers
import tldextract

KNOWN_BRANDS = ["sbi", "hdfc", "icici", "paytm", "phonepe", "gpay", "amazon", "google"]
SHORTENERS = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "rb.gy", "cutt.ly"}
DISPOSABLE_DOMAINS = {"tempmail.com", "mailinator.com", "guerrillamail.com", "10minutemail.com"}

UPI_RE = re.compile(r"\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okicici|oksbi|okhdfcbank|ybl|ibl|paytm|upi|axl)\b", re.I)
EMAIL_RE = re.compile(r"\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b")
URL_RE = re.compile(r"\b(?:https?|hxxps?):\/\/[^\s<>\"{}|\\^`\[\]]+", re.I)
IP_RE = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b")
PHONE_RE = re.compile(r"(?:\+91[-\s]?|\+44[-\s]?|0)?[6-9]\d{9}\b|\+\d{10,14}\b")
CRYPTO_RE = re.compile(r"\b(?:0x[a-fA-F0-9]{40}|(?:1|3|bc1)[a-zA-HJ-NP-Z0-9]{25,39})\b")
HANDLE_RE = re.compile(r"(?:^|\s)(@[a-zA-Z0-9._]{3,30})\b")


def defang_url(url: str) -> str:
    refanged = url.replace("hxxps://", "https://").replace("hxxp://", "http://").replace("[.]", ".")
    return re.sub(r"^https?://", lambda m: "hxxps://" if m.group(0).lower().startswith("https") else "hxxp://", refanged, flags=re.I).replace(".", "[.]")


def extract_entities_from_case(
    case_id: str,
    description: str,
    suspect: Dict[str, Any],
    evidence_texts: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    sources = [{"field": "description", "evidenceId": None, "text": description or ""}]
    for key in ["phones", "emails", "urls", "bankOrUpiIds", "socialHandles"]:
        vals = suspect.get(key) or []
        if vals:
            sources.append({"field": f"suspect.{key}", "evidenceId": None, "text": " ".join(vals)})
    for ev in evidence_texts:
        sources.append({"field": f"evidence:{ev['file_name']}", "evidenceId": ev["id"], "text": ev["text"]})

    by_key: Dict[str, Dict[str, Any]] = {}
    now_iso = datetime.now(timezone.utc).isoformat()

    def add_entity(etype: str, raw: str, norm: str, conf: float, reason: str, src: Dict[str, Any], start: int, end: int, flags: List[str]):
        key = f"{etype}:{norm}"
        snippet = src["text"][max(0, start - 24):min(len(src["text"]), end + 24)]
        ref = {
            "evidenceId": src["evidenceId"],
            "field": src["field"],
            "start": start,
            "end": end,
            "snippet": snippet,
        }
        if key in by_key:
            by_key[key]["occurrences"] += 1
            by_key[key]["sources"].append(ref)
        else:
            by_key[key] = {
                "id": f"ent-{case_id}-{len(by_key) + 1}",
                "caseId": case_id,
                "type": etype,
                "rawValue": raw,
                "normalizedValue": norm,
                "confidence": conf,
                "reason": reason,
                "sources": [ref],
                "firstSeen": now_iso,
                "occurrences": 1,
                "flags": flags,
                "reviewStatus": "unreviewed",
            }

    for src in sources:
        txt = src["text"]
        for m in URL_RE.finditer(txt):
            raw = m.group(0)
            ext = tldextract.extract(raw.replace("hxxp", "http").replace("[.]", "."))
            domain = f"{ext.domain}.{ext.suffix}".lower() if ext.suffix else ""
            flags = []
            if domain in SHORTENERS:
                flags.append("shortener")
            if ext.suffix in {"xyz", "top", "tk", "ml", "ga", "cf"}:
                flags.append("suspicious_tld")
            if any(b in ext.domain.lower() for b in KNOWN_BRANDS):
                flags.append("lookalike_brand")
            add_entity("url", raw, defang_url(raw), 0.95, "Matched URL pattern (displayed defanged).", src, m.start(), m.end(), flags)

        for m in EMAIL_RE.finditer(txt):
            raw = m.group(0)
            norm = raw.lower()
            dom = norm.split("@")[1]
            flags = ["disposable_email"] if dom in DISPOSABLE_DOMAINS else []
            add_entity("email", raw, norm, 0.94, "Matched email address format.", src, m.start(), m.end(), flags)

        for m in UPI_RE.finditer(txt):
            raw = m.group(0)
            add_entity("upi", raw, raw.lower(), 0.92, "Matched Indian UPI handle pattern.", src, m.start(), m.end(), [])

        for m in IP_RE.finditer(txt):
            raw = m.group(0)
            try:
                ipaddress.ip_address(raw)
                add_entity("ip", raw, raw, 0.96, "Validated IPv4 address.", src, m.start(), m.end(), [])
            except ValueError:
                pass

        for m in PHONE_RE.finditer(txt):
            raw = m.group(0)
            try:
                parsed = phonenumbers.parse(raw, "IN")
                if phonenumbers.is_possible_number(parsed):
                    norm = phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164)
                    add_entity("phone", raw, norm, 0.90, "Parsed & normalized phone number (E.164).", src, m.start(), m.end(), [])
            except Exception:
                pass

        for m in CRYPTO_RE.finditer(txt):
            raw = m.group(0)
            add_entity("crypto_wallet", raw, raw, 0.91, "Matched BTC/ETH wallet pattern.", src, m.start(), m.end(), [])

        for m in HANDLE_RE.finditer(txt):
            raw = m.group(1)
            add_entity("social_handle", raw, raw.lower(), 0.84, "Matched social @handle.", src, m.start(1), m.end(1), [])

    return list(by_key.values())
