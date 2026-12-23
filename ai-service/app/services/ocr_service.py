import base64
from io import BytesIO
import os
import re
import shutil
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image
import pytesseract
from pytesseract import Output

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg"}
ALLOWED_MIME_TYPES = {"image/png", "image/jpeg", "image/jpg"}


def _configure_tesseract() -> Optional[str]:
    """Locate and configure the Tesseract executable if not already on PATH."""
    env_cmd = os.getenv("TESSERACT_CMD", "").strip()
    if env_cmd and os.path.exists(env_cmd):
        pytesseract.pytesseract.tesseract_cmd = env_cmd
        return env_cmd

    which_cmd = shutil.which("tesseract")
    if which_cmd:
        pytesseract.pytesseract.tesseract_cmd = which_cmd
        return which_cmd

    for candidate in (
        os.path.join(os.environ.get("LOCALAPPDATA", ""), "Programs", "Tesseract-OCR", "tesseract.exe"),
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    ):
        if os.path.exists(candidate):
            pytesseract.pytesseract.tesseract_cmd = candidate
            return candidate
    return None


def is_tesseract_available() -> bool:
    """Return True if the Tesseract OCR binary is available."""
    return _configure_tesseract() is not None


def decode_data_url(image_data_url: str) -> Tuple[bytes, str]:
    """Decode a base64 data URL into raw bytes and MIME type."""
    if not image_data_url or not image_data_url.startswith("data:"):
        raise ValueError("Invalid image data URL.")
    if "," not in image_data_url:
        raise ValueError("Malformed image data URL.")
    header, b64_data = image_data_url.split(",", 1)
    mime = header[5:].split(";", 1)[0].strip().lower()
    if mime not in ALLOWED_MIME_TYPES:
        raise ValueError(f"Unsupported image MIME type '{mime}'. Only PNG, JPG, and JPEG are supported.")
    try:
        raw_bytes = base64.b64decode(b64_data, validate=False)
    except Exception as exc:
        raise ValueError("Invalid base64 image payload.") from exc
    if not raw_bytes:
        raise ValueError("Uploaded image is empty.")
    return raw_bytes, mime


def validate_and_decode_image(
    image_bytes: Optional[bytes] = None,
    image_data_url: Optional[str] = None,
    filename: Optional[str] = None,
) -> Tuple[np.ndarray, Dict[str, Any]]:
    """
    Validate PNG/JPG/JPEG image bytes or data URL and decode to an OpenCV BGR array.
    """
    if filename:
        _, ext = os.path.splitext(filename.strip().lower())
        if ext and ext not in ALLOWED_EXTENSIONS:
            raise ValueError(f"Unsupported file extension '{ext}'. Only PNG, JPG, and JPEG are allowed.")

    mime = "unknown"
    if image_bytes is None:
        if not image_data_url:
            raise ValueError("No image bytes or imageDataUrl provided.")
        image_bytes, mime = decode_data_url(image_data_url)
    elif not image_bytes:
        raise ValueError("Uploaded image file is empty.")

    # Verify image format using Pillow first (validates PNG/JPEG headers safely)
    try:
        with Image.open(BytesIO(image_bytes)) as pil_img:
            fmt = (pil_img.format or "").upper()
            if fmt not in {"PNG", "JPEG", "JPG"}:
                raise ValueError(f"Unsupported image format '{fmt}'. Only PNG, JPG, and JPEG are supported.")
            mime = "image/png" if fmt == "PNG" else "image/jpeg"
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("Uploaded file is not a valid PNG, JPG, or JPEG image.") from exc

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if bgr is None or bgr.size == 0:
        raise ValueError("Could not decode image bytes.")

    h, w = bgr.shape[:2]
    return bgr, {"mime": mime, "width": int(w), "height": int(h)}


def preprocess_image_for_ocr(image_bgr: np.ndarray) -> Tuple[List[Tuple[str, np.ndarray]], List[str]]:
    """
    Preprocess screenshot with OpenCV for clearer OCR:
    - Upscale small/low-resolution screenshots
    - Convert to grayscale
    - Denoise while preserving edges
    - Enhance contrast with CLAHE
    - Produce both contrast-enhanced grayscale and adaptive-thresholded variants
    """
    steps: List[str] = []
    h, w = image_bgr.shape[:2]
    work = image_bgr

    # Upscale small screenshots so Tesseract reads small UI/chat fonts accurately
    if max(h, w) < 1200 or min(h, w) < 700:
        scale = min(2.5, max(1200 / max(h, w), 700 / max(1, min(h, w))))
        if scale > 1.05:
            work = cv2.resize(
                work,
                (int(round(w * scale)), int(round(h * scale))),
                interpolation=cv2.INTER_CUBIC,
            )
            steps.append(f"upscale:{scale:.2f}x")
    elif max(h, w) > 2600:
        scale = 2600 / max(h, w)
        work = cv2.resize(
            work,
            (int(round(w * scale)), int(round(h * scale))),
            interpolation=cv2.INTER_AREA,
        )
        steps.append(f"downscale:{scale:.2f}x")

    gray = cv2.cvtColor(work, cv2.COLOR_BGR2GRAY)
    steps.append("grayscale")

    # Mild sharpening + denoising for blurry/compressed screenshots
    denoised = cv2.fastNlMeansDenoising(gray, None, h=10, templateWindowSize=7, searchWindowSize=21)
    steps.append("denoise")

    clahe = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8))
    enhanced = clahe.apply(denoised)
    steps.append("clahe_contrast")

    # Invert if dark-mode screenshot (mean luminance < 110) so Tesseract sees dark text on light background
    if float(np.mean(enhanced)) < 110.0:
        enhanced = cv2.bitwise_not(enhanced)
        steps.append("dark_mode_invert")

    # Adaptive threshold variant helps with uneven backgrounds / colored notification banners
    thresh = cv2.adaptiveThreshold(
        enhanced,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        31,
        11,
    )
    steps.append("adaptive_threshold")

    return [("enhanced_gray", enhanced), ("adaptive_thresh", thresh)], steps


def normalize_ocr_text(raw_text: str) -> str:
    """
    Clean OCR output while preserving meaningful words, URLs, numbers,
    UPI handles (@), currency markers, and punctuation.
    """
    if not raw_text:
        return ""
    text = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    # Fix common OCR spacing artifacts inside URLs (e.g. "http : //", "example . com")
    text = re.sub(r"\b(https?)\s*:\s*//\s*", r"\1://", text, flags=re.I)
    text = re.sub(r"([a-z0-9-])\s*\.\s*(com|in|org|net|xyz|top|tk|co\.in|gov\.in|bit\.ly)\b", r"\1.\2", text, flags=re.I)
    # Remove stray pipe/box artifacts on isolated lines
    cleaned_lines: List[str] = []
    for line in text.splitlines():
        line = re.sub(r"[ \t]+", " ", line).strip()
        if line and not re.fullmatch(r"[|_~`^•·]+", line):
            cleaned_lines.append(line)
    return "\n".join(cleaned_lines).strip()


def _run_tesseract_pass(img: np.ndarray, psm: int) -> Tuple[str, float, int]:
    """Run Tesseract image_to_data for a given PSM and return (text, mean_conf, word_count)."""
    config = f"--oem 3 --psm {psm}"
    data = pytesseract.image_to_data(img, output_type=Output.DICT, config=config)

    words_by_line: Dict[Tuple[int, int, int], List[str]] = {}
    confs: List[float] = []

    n = len(data.get("text", []))
    for i in range(n):
        token = str(data["text"][i] or "").strip()
        try:
            conf = float(data["conf"][i])
        except (TypeError, ValueError):
            conf = -1.0

        if token and conf >= 0:
            confs.append(conf)
            key = (
                int(data.get("block_num", [0] * n)[i]),
                int(data.get("par_num", [0] * n)[i]),
                int(data.get("line_num", [0] * n)[i]),
            )
            words_by_line.setdefault(key, []).append(token)

    lines = [" ".join(words) for words in words_by_line.values() if words]
    joined_text = "\n".join(lines).strip()
    if not joined_text:
        joined_text = pytesseract.image_to_string(img, config=config).strip()

    mean_conf = float(sum(confs) / len(confs)) if confs else 0.0
    return joined_text, round(mean_conf, 2), len(confs)


def extract_text_from_image(
    image_bytes: Optional[bytes] = None,
    image_data_url: Optional[str] = None,
    filename: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Full OpenCV + Tesseract OCR pipeline for PNG/JPG/JPEG screenshots.
    Handles multi-region screenshots and reports OCR confidence.
    """
    bgr, meta = validate_and_decode_image(
        image_bytes=image_bytes,
        image_data_url=image_data_url,
        filename=filename,
    )
    if _configure_tesseract() is None:
        raise RuntimeError(
            "Tesseract OCR executable not found. Install Tesseract OCR or set TESSERACT_CMD."
        )
    variants, steps = preprocess_image_for_ocr(bgr)

    best_raw = ""
    best_conf = 0.0
    best_words = 0
    best_score = -1.0
    best_variant = "enhanced_gray"

    # Try enhanced grayscale (PSM 6 uniform block + PSM 3 auto multi-region) and adaptive threshold (PSM 6)
    candidates = [
        (variants[0][0], variants[0][1], 6),
        (variants[0][0], variants[0][1], 3),
        (variants[1][0], variants[1][1], 6),
    ]
    for variant_name, img_variant, psm in candidates:
        raw, conf, word_count = _run_tesseract_pass(img_variant, psm=psm)
        # Prefer passes with meaningful word count and high confidence
        quality_score = conf * (min(word_count, 40) / 10.0 + 0.5) if word_count > 0 else 0.0
        if quality_score > best_score:
            best_score = quality_score
            best_raw = raw
            best_conf = conf
            best_words = word_count
            best_variant = f"{variant_name}:psm{psm}"
        if conf >= 82.0 and word_count >= 8:
            break

    normalized = normalize_ocr_text(best_raw)
    return {
        "raw_text": best_raw,
        "normalized_text": normalized,
        "ocr_confidence": best_conf,
        "word_count": best_words,
        "image_width": meta["width"],
        "image_height": meta["height"],
        "mime": meta["mime"],
        "best_pass": best_variant,
        "preprocessing_applied": steps,
    }
