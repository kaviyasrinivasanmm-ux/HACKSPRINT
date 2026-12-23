"""
53-Feature Email Extractor matching the schema of
it4lia/PhishingEmailCuratedDatasets_Cleaned:
  [0..7]   subject_structural (8)
  [8..19]  body_structural (12)
  [20..27] url_link (8)
  [28..37] header_sender (10)
  [38..47] content_keywords (10)
  [48..52] source_quality (5)
Total = 53 float32 features.
"""
import re
from email.utils import parseaddr, parsedate_to_datetime
import numpy as np

URL_RE = re.compile(r"https?://[^\s<>\"']+|www\.[^\s<>\"']+", re.I)
HTML_TAG_RE = re.compile(r"<[a-zA-Z][^>]*>")
IP_IN_URL_RE = re.compile(r"https?://\d{1,3}(?:\.\d{1,3}){3}")
SUSPICIOUS_TLDS = (".xyz", ".top", ".tk", ".ml", ".ga", ".cf", ".gq", ".click", ".loan", ".buzz", ".info", ".icu")
FREE_EMAIL_DOMAINS = {"gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com", "protonmail.com", "mail.com", "gmx.com"}

URGENCY_WORDS = ("urgent", "immediately", "expires", "expire", "suspended", "blocked", "warning", "deadline", "24 hours", "act now", "limited time")
MONEY_WORDS = ("bank", "money", "cash", "cashback", "prize", "won", "winner", "lottery", "million", "dollar", "rs", "inr", "usd", "payment", "refund", "transfer", "wire")
ACTION_WORDS = ("click", "verify", "confirm", "update", "login", "sign in", "reset", "download", "open", "submit", "reply")
GREET_WORDS = ("dear", "hello", "greetings", "valued customer", "dear user", "sir", "madam")
THREAT_WORDS = ("terminate", "closed", "close", "legal", "arrest", "court", "unauthorized", "compromised", "penalty", "fine")


def _count_matches(text_lower: str, words: tuple[str, ...]) -> float:
    return float(sum(text_lower.count(w) for w in words))


def extract_email_53_features(
    subject: str = "",
    body: str = "",
    sender: str = "",
    receiver: str = "",
    date_str: str = "",
) -> np.ndarray:
    subj = (subject or "").strip()
    bdy = (body or "").strip()
    snd = (sender or "").strip()
    rcv = (receiver or "").strip()

    # --- 1. subject_structural (8): indices 0..7 ---
    s_len = float(len(subj))
    s_words = float(len(subj.split())) if subj else 0.0
    s_digits = sum(c.isdigit() for c in subj) / max(1.0, s_len)
    s_upper = sum(c.isupper() for c in subj) / max(1.0, s_len)
    s_special = float(sum(c in "!@#$%^&*()_+=[]{}|;:'\",.<>?/\\" for c in subj))
    s_refwd = 1.0 if re.match(r"^(re|fwd|fw)\s*:", subj, re.I) else 0.0
    s_excl = float(subj.count("!"))
    s_empty = 1.0 if not subj else 0.0

    # --- 2. body_structural (12): indices 8..19 ---
    b_len = float(len(bdy))
    words_list = bdy.split() if bdy else []
    b_words = float(len(words_list))
    b_lines = float(len(bdy.splitlines())) if bdy else 0.0
    b_digits = sum(c.isdigit() for c in bdy) / max(1.0, b_len)
    b_upper = sum(c.isupper() for c in bdy) / max(1.0, b_len)
    b_special = sum(c in "!@#$%^&*()_+=[]{}|;:'\",.<>?/\\" for c in bdy) / max(1.0, b_len)
    html_tags = HTML_TAG_RE.findall(bdy)
    b_html_cnt = float(len(html_tags))
    b_is_html = 1.0 if b_html_cnt > 0 else 0.0
    b_ws_ratio = sum(c.isspace() for c in bdy) / max(1.0, b_len)
    b_avg_wlen = (sum(len(w) for w in words_list) / b_words) if b_words > 0 else 0.0
    b_uniq_ratio = (len(set(w.lower() for w in words_list)) / b_words) if b_words > 0 else 0.0
    b_empty = 1.0 if not bdy else 0.0

    # --- 3. url_link (8): indices 20..27 ---
    urls = URL_RE.findall(bdy)
    u_count = float(len(urls))
    u_has_ip = 1.0 if any(IP_IN_URL_RE.search(u) for u in urls) else 0.0
    u_has_https = 1.0 if any(u.lower().startswith("https://") for u in urls) else 0.0
    u_avg_len = (sum(len(u) for u in urls) / u_count) if u_count > 0 else 0.0
    u_max_len = float(max((len(u) for u in urls), default=0))
    u_sus_tld = float(sum(1 for u in urls if any(t in u.lower() for t in SUSPICIOUS_TLDS)))
    u_has_at = 1.0 if any("@" in u for u in urls) else 0.0
    u_has_redir = 1.0 if any("redirect" in u.lower() or "url=" in u.lower() for u in urls) else 0.0

    # --- 4. header_sender (10): indices 28..37 ---
    disp_name, addr = parseaddr(snd)
    addr_lower = addr.lower()
    snd_domain = addr_lower.split("@")[1] if "@" in addr_lower else ""
    h_is_free = 1.0 if snd_domain in FREE_EMAIL_DOMAINS else 0.0
    h_has_disp = 1.0 if bool(disp_name.strip()) else 0.0
    h_mismatch = 1.0 if (disp_name and "@" in disp_name and disp_name.lower() != addr_lower) else 0.0
    h_snd_len = float(len(snd))
    h_dom_ip = 1.0 if re.match(r"^\d{1,3}(?:\.\d{1,3}){3}$", snd_domain) else 0.0

    h_date_valid = 0.0
    h_date_hour = 0.0
    h_date_wknd = 0.0
    if date_str:
        try:
            dt = parsedate_to_datetime(date_str)
            h_date_valid = 1.0
            h_date_hour = float(dt.hour)
            h_date_wknd = 1.0 if dt.weekday() >= 5 else 0.0
        except Exception:
            pass

    rcv_count = float(len([x for x in rcv.split(",") if x.strip()])) if rcv else 0.0
    rcv_empty = 1.0 if not rcv else 0.0

    # --- 5. content_keywords (10): indices 38..47 ---
    full_lower = f"{subj} {bdy}".lower()
    k_urg = _count_matches(full_lower, URGENCY_WORDS)
    k_mon = _count_matches(full_lower, MONEY_WORDS)
    k_act = _count_matches(full_lower, ACTION_WORDS)
    k_grt = _count_matches(full_lower, GREET_WORDS)
    k_thr = _count_matches(full_lower, THREAT_WORDS)
    k_pw = 1.0 if ("password" in full_lower or "pin" in full_lower or "otp" in full_lower) else 0.0
    k_acc = 1.0 if "account" in full_lower else 0.0
    k_ver = 1.0 if "verify" in full_lower else 0.0
    k_clk = 1.0 if ("click here" in full_lower or "click the link" in full_lower) else 0.0
    k_uns = 1.0 if "unsubscribe" in full_lower else 0.0

    # --- 6. source_quality (5): indices 48..52 ---
    q_has_snd = 1.0 if bool(snd) else 0.0
    q_has_date = 1.0 if bool(date_str) else 0.0
    q_has_rcv = 1.0 if bool(rcv) else 0.0
    q_urls_flag = 1.0 if u_count > 0 else 0.0
    q_enc_issue = 0.0

    vec = np.array(
        [[
            s_len, s_words, s_digits, s_upper, s_special, s_refwd, s_excl, s_empty,
            b_len, b_words, b_lines, b_digits, b_upper, b_special, b_html_cnt, b_is_html,
            b_ws_ratio, b_avg_wlen, b_uniq_ratio, b_empty,
            u_count, u_has_ip, u_has_https, u_avg_len, u_max_len, u_sus_tld, u_has_at, u_has_redir,
            h_is_free, h_has_disp, h_mismatch, h_snd_len, h_dom_ip, h_date_valid, h_date_hour, h_date_wknd, rcv_count, rcv_empty,
            k_urg, k_mon, k_act, k_grt, k_thr, k_pw, k_acc, k_ver, k_clk, k_uns,
            q_has_snd, q_has_date, q_has_rcv, q_urls_flag, q_enc_issue,
        ]],
        dtype=np.float32,
    )
    return vec
