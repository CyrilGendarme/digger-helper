"""
OCR for catalog numbers photographed on sleeves and labels.

The text can be heavily stylised (script, outline, condensed display faces) on
busy backgrounds (gradients, halftones, label rings, glare). One engine on one
image is not reliable there, so the pipeline reads several versions of the image
and lets the readings vote:

1. Decode, apply the EXIF orientation, cap the size.
2. Build variants: the photo itself, a contrast-equalised version, a smaller scale.
3. Read every variant:
   - RapidOCR (PaddleOCR detection + recognition models on ONNX runtime), when
     installed: a learned text detector that copes with stylised type and noisy
     backgrounds far better than Tesseract.
   - Tesseract, as the fallback engine (or an extra voter): binarised and
     inverted versions, single-line and sparse-text page modes.
4. Assemble detected boxes into text lines, so "FL5-" + "5163" becomes one reading.
5. Clean readings and fix lookalike characters inside digit runs (O→0, I→1...).
6. Rank: engine confidence × agreement between variants × text size × how much
   the text looks like a catalog number. The best few are returned, best first.
"""

from __future__ import annotations

import importlib
import io
import logging
import os
import re
import shutil
import subprocess
import threading
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from functools import lru_cache
from typing import Any, Callable, List

import pytesseract
from PIL import Image, ImageFilter, ImageOps, UnidentifiedImageError

from app.config import settings
from app.models.ocr import TextBlock

logger = logging.getLogger(__name__)

# Longest image side fed to the engines. Catalog numbers fill a good part of the
# cropped frame, so this keeps them well above the recogniser's 48 px line height.
MAX_SIDE = 1280
# Number of ranked candidates returned to the app.
MAX_CANDIDATES = 4


class InvalidImageError(ValueError):
    """The uploaded bytes are not an image Pillow can decode."""


# ── Readings and candidates ────────────────────────────────────────────────
@dataclass
class Box:
    """One piece of text an engine found: text, confidence 0–1, pixel bounds."""

    text: str
    conf: float
    x0: float
    y0: float
    x1: float
    y1: float

    @property
    def height(self) -> float:
        return self.y1 - self.y0


@dataclass
class Reading:
    """A candidate string from one variant, with what is needed to score it."""

    text: str
    conf: float
    height: float  # relative to the image height, 0–1
    touches_edge: bool  # cut by the top/bottom of the frame: likely clutter


_ALLOWED = re.compile(r"[^A-Z0-9 \-/.]")
_SPACES = re.compile(r"\s+")


def clean_text(raw: str) -> str:
    """Upper-case catalog-style text: letters, digits, space - / . only."""
    text = _ALLOWED.sub(" ", (raw or "").upper())
    text = _SPACES.sub(" ", text).strip(" -/.")
    # "FL5 - 5163" → "FL5-5163"
    return re.sub(r"\s*([-/])\s*", r"\1", text)


# Lookalikes that are almost certainly digits when they sit inside a digit run.
_TO_DIGIT = str.maketrans({"O": "0", "Q": "0", "D": "0", "I": "1", "L": "1", "|": "1",
                           "Z": "2", "S": "5", "B": "8", "G": "6", "T": "7"})


# Digits that are almost certainly letters when they sit between two letters.
_TO_LETTER = {"0": "O", "1": "I", "5": "S", "8": "B"}


def fix_lookalikes(text: str) -> str:
    """Fix lookalike characters from the characters around them.

    Letters *between* digits become digits ("AUS1O7" → "AUS107"), and 0/1/5/8
    *between* letters become O/I/S/B ("EV0C 416" → "EVOC 416"). Characters at
    the edge of a run are left alone: catalog numbers often end in a letter
    ("COVQ28L") or mix both in a prefix ("K7-001").
    """
    chars = list(text)
    digit_idx = [i for i, c in enumerate(chars) if c.isdigit()]
    for a, b in zip(digit_idx, digit_idx[1:]):
        gap = chars[a + 1:b]
        if 0 < len(gap) <= 2 and all(c.isalpha() for c in gap):
            mapped = [c.translate(_TO_DIGIT) for c in gap]
            if all(m.isdigit() for m in mapped):
                chars[a + 1:b] = mapped
    for i in range(1, len(chars) - 1):
        if chars[i] in _TO_LETTER and chars[i - 1].isalpha() and chars[i + 1].isalpha():
            chars[i] = _TO_LETTER[chars[i]]
    return "".join(chars)


def normalize_key(text: str) -> str:
    """Comparison key: letters and digits only."""
    return re.sub(r"[^A-Z0-9]", "", text.upper())


_CATNO = re.compile(r"^[A-Z]{1,8}[0-9]?[ \-/.]?[0-9]{1,6}[A-Z]{0,3}$")


def shape_score(text: str) -> float:
    """How much a string looks like a catalog number (TRU123, SHVL 804, K7-001)."""
    key = normalize_key(text)
    if len(key) < 2:
        return 0.15
    has_letter = any(c.isalpha() for c in key)
    has_digit = any(c.isdigit() for c in key)
    if _CATNO.match(text):
        return 1.4
    if has_letter and has_digit and 3 <= len(key) <= 16:
        return 1.15
    if len(key) > 24:
        return 0.5
    if has_digit and not has_letter:
        return 0.8  # half a catalog number, e.g. the digits alone
    return 0.85  # words: an artist or label name is still a useful search


def assemble_lines(boxes: List[Box]) -> List[List[Box]]:
    """Group boxes into text lines (vertical overlap), each sorted left to right."""
    lines: List[List[Box]] = []
    for box in sorted(boxes, key=lambda b: (b.y0 + b.y1) / 2):
        for line in lines:
            ref = line[-1]
            overlap = min(ref.y1, box.y1) - max(ref.y0, box.y0)
            if overlap > 0.5 * min(ref.height, box.height):
                line.append(box)
                break
        else:
            lines.append([box])
    return [sorted(line, key=lambda b: b.x0) for line in lines]


def join_line(line: List[Box]) -> str:
    """Join a line's boxes, with a space where there is a visible gap."""
    out = line[0].text
    for prev, box in zip(line, line[1:]):
        gap = box.x0 - prev.x1
        right = box.text
        # Overlapping detections may read the shared character twice ("SZY" + "Y41").
        if gap < 0 and out and right and out[-1] == right[0]:
            right = right[1:]
        sep = " " if gap > 0.25 * max(prev.height, box.height) else ""
        out = f"{out}{sep}{right}"
    return out


def readings_from_boxes(boxes: List[Box], image_height: float) -> List[Reading]:
    """Turn one variant's boxes into candidate readings (whole lines and single boxes)."""
    boxes = [b for b in boxes if clean_text(b.text)]
    if not boxes:
        return []
    readings: List[Reading] = []
    for line in assemble_lines(boxes):
        candidates = [line] + ([[b] for b in line] if len(line) > 1 else [])
        for part in candidates:
            text = fix_lookalikes(clean_text(join_line(part)))
            if not normalize_key(text):
                continue
            chars = [len(normalize_key(b.text)) or 1 for b in part]
            conf = sum(b.conf * n for b, n in zip(part, chars)) / sum(chars)
            top, bottom = min(b.y0 for b in part), max(b.y1 for b in part)
            edge = 0.02 * image_height
            readings.append(Reading(
                text=text,
                conf=conf,
                height=(bottom - top) / image_height,
                touches_edge=top <= edge or bottom >= image_height - edge,
            ))
    return readings


def rank_readings(per_variant: List[List[Reading]], limit: int = MAX_CANDIDATES) -> List[TextBlock]:
    """Merge the readings of all variants and rank them (see module docstring)."""
    groups: dict[str, list[Reading]] = defaultdict(list)
    for readings in per_variant:
        best_in_variant: dict[str, Reading] = {}
        for r in readings:
            key = normalize_key(r.text)
            if key not in best_in_variant or r.conf > best_in_variant[key].conf:
                best_in_variant[key] = r
        for key, r in best_in_variant.items():
            groups[key].append(r)
    if not groups:
        return []

    tallest = max(r.height for rs in groups.values() for r in rs) or 1.0
    variants = max(1, len(per_variant))
    # A reading contained in a longer one ("AT6-7" in "AT6-77") is evidence for the
    # longer reading, and is itself likely a truncation.
    keys = list(groups)
    support = {k: 0.0 for k in keys}
    truncated = set()
    for short in keys:
        for long in keys:
            if short != long and len(short) >= 2 and short in long:
                support[long] += 0.5 * len(groups[short])
                truncated.add(short)
    scored = []
    for key, rs in groups.items():
        votes = min(variants, len(rs) + support[key])
        conf = sum(r.conf for r in rs) / len(rs)
        height = max(r.height for r in rs)
        # Most frequent spelling wins the display form (separators can differ).
        display = max({r.text for r in rs}, key=lambda t: (sum(r.text == t for r in rs), len(t)))
        score = (
            conf
            * (0.6 + 0.4 * votes / variants)
            * (height / tallest) ** 0.5
            * shape_score(display)
            * (0.6 if all(r.touches_edge for r in rs) else 1.0)
            * (0.85 if key in truncated else 1.0)
        )
        scored.append((score, display))

    scored.sort(key=lambda s: -s[0])
    best = scored[0][0] or 1.0
    return [TextBlock(text=text, confidence=round(min(1.0, score / best * min(1.0, best)), 3))
            for score, text in scored[:limit]]


# ── Image preparation ──────────────────────────────────────────────────────
def load_image(image_bytes: bytes) -> Image.Image:
    """Decode, rotate upright from EXIF, RGB, longest side capped at MAX_SIDE."""
    try:
        decoded = Image.open(io.BytesIO(image_bytes))
        decoded.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise InvalidImageError(f"Could not decode image: {exc}") from exc
    # Phone photos often store rotation as EXIF metadata instead of rotating pixels.
    image: Image.Image = ImageOps.exif_transpose(decoded).convert("RGB")
    scale = MAX_SIDE / max(image.size)
    if scale < 1:
        image = image.resize(
            (max(1, round(image.width * scale)), max(1, round(image.height * scale))),
            Image.Resampling.LANCZOS,
        )
    return image


def _equalised(image: Image.Image) -> Image.Image:
    """Stretch contrast per channel: lifts faint or low-contrast print."""
    return ImageOps.equalize(ImageOps.autocontrast(image, cutoff=1))


def _half(image: Image.Image) -> Image.Image:
    """A smaller scale: the detector sometimes splits very large glyphs."""
    return image.resize((max(1, image.width * 2 // 3), max(1, image.height * 2 // 3)),
                        Image.Resampling.LANCZOS)


RAPID_VARIANTS: List[Callable[[Image.Image], Image.Image]] = [lambda im: im, _equalised, _half]


# ── RapidOCR engine ────────────────────────────────────────────────────────
_rapid_engine: Any = None
_rapid_lock = threading.Lock()


def rapidocr_available() -> bool:
    try:
        import rapidocr_onnxruntime  # noqa: F401
    except ImportError:
        return False
    return True


def _get_rapid() -> Any:
    global _rapid_engine
    with _rapid_lock:
        if _rapid_engine is None:
            from rapidocr_onnxruntime import RapidOCR

            threads = settings.ocr_threads or -1
            _rapid_engine = RapidOCR(
                det_limit_side_len=960,
                det_limit_type="max",  # default "min" would upscale wide crops
                text_score=0.2,  # keep weak readings: ranking decides, not a cut-off
                # Crops are upright (horizontal frame + EXIF): the 180° classifier
                # can only flip correct lines upside down.
                use_cls=False,
                intra_op_num_threads=threads,
                inter_op_num_threads=threads,
            )
        return _rapid_engine


def rapid_boxes(image: Image.Image) -> List[Box]:
    # Imported at runtime only: numpy ships with RapidOCR, and its type stubs
    # need a newer Python than mypy targets here.
    np = importlib.import_module("numpy")
    engine = _get_rapid()
    # RapidOCR expects BGR arrays (OpenCV order).
    result, _ = engine(np.asarray(image)[:, :, ::-1])
    boxes = []
    for points, text, conf in result or []:
        xs = [p[0] for p in points]
        ys = [p[1] for p in points]
        boxes.append(Box(text=str(text), conf=float(conf),
                         x0=min(xs), y0=min(ys), x1=max(xs), y1=max(ys)))
    return boxes


def read_with_rapidocr(image: Image.Image) -> List[List[Reading]]:
    per_variant = []
    for make in RAPID_VARIANTS:
        variant = make(image)
        per_variant.append(readings_from_boxes(rapid_boxes(variant), variant.height))
    return per_variant


# ── Tesseract engine ───────────────────────────────────────────────────────
_TESS_WHITELIST = "-c tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-/. "
_TESS_TARGET_HEIGHT = 220  # px: Tesseract reads best with ~30–60 px glyphs


def _resolve_tesseract_binary() -> str:
    configured = settings.tesseract_cmd.strip()
    if configured and configured != "tesseract":
        return configured
    discovered = shutil.which("tesseract")
    if discovered:
        return discovered
    for candidate in ("/usr/bin/tesseract", "/usr/local/bin/tesseract"):
        if os.path.exists(candidate):
            return candidate
    return "tesseract"


pytesseract.pytesseract.tesseract_cmd = _resolve_tesseract_binary()


@lru_cache(maxsize=1)
def _tesseract_runtime_info() -> dict:
    """Resolve the binary and its version once — spawning `tesseract --version` is slow."""
    configured_cmd = pytesseract.pytesseract.tesseract_cmd
    binary_path = (
        configured_cmd if os.path.exists(configured_cmd) else shutil.which(configured_cmd)
    )
    version = "unknown"
    if binary_path:
        try:
            proc = subprocess.run(
                [binary_path, "--version"], check=False, capture_output=True, text=True, timeout=2
            )
            first_line = (proc.stdout or "").splitlines()
            if first_line:
                version = first_line[0].strip()
        except Exception:
            pass
    return {
        "configured_cmd": configured_cmd,
        "resolved_binary": binary_path or "not-found",
        "version": version,
    }


def tesseract_available() -> bool:
    return _tesseract_runtime_info()["resolved_binary"] != "not-found"


def _otsu_threshold(gray: Image.Image) -> int:
    hist = gray.histogram()
    total = sum(hist)
    sum_all = sum(i * h for i, h in enumerate(hist))
    best_t, best_var, w_b, sum_b = 128, -1.0, 0, 0.0
    for t in range(256):
        w_b += hist[t]
        if w_b == 0 or w_b == total:
            continue
        sum_b += t * hist[t]
        m_b = sum_b / w_b
        m_f = (sum_all - sum_b) / (total - w_b)
        var = w_b * (total - w_b) * (m_b - m_f) ** 2
        if var > best_var:
            best_t, best_var = t, var
    return best_t


def tesseract_variants(image: Image.Image) -> List[Image.Image]:
    """Grey, binarised and inverted-binarised versions at a Tesseract-friendly size."""
    scale = _TESS_TARGET_HEIGHT / image.height
    sized = image.resize((max(1, round(image.width * scale)), _TESS_TARGET_HEIGHT),
                         Image.Resampling.LANCZOS)
    gray = ImageOps.autocontrast(ImageOps.grayscale(sized), cutoff=1).filter(ImageFilter.MedianFilter(3))
    t = _otsu_threshold(gray)
    binary = gray.point(lambda v: 255 if v > t else 0)
    # Tesseract wants dark text on a light page; the text may be either polarity.
    return [ImageOps.expand(v, border=20, fill=255)
            for v in (gray, binary, ImageOps.invert(binary))]


def _tesseract_boxes(image: Image.Image, psm: int) -> List[Box]:
    data = pytesseract.image_to_data(
        image, lang="eng", config=f"--psm {psm} --oem 3 {_TESS_WHITELIST}",
        output_type=pytesseract.Output.DICT,
    )
    boxes = []
    for text, conf, x, y, w, h in zip(data["text"], data["conf"], data["left"], data["top"],
                                      data["width"], data["height"]):
        conf = float(conf)
        if text.strip() and conf >= 0:
            boxes.append(Box(text=text, conf=conf / 100, x0=x, y0=y, x1=x + w, y1=y + h))
    return boxes


def read_with_tesseract(image: Image.Image) -> List[List[Reading]]:
    jobs = [(v, psm) for v in tesseract_variants(image) for psm in (7, 11)]
    try:
        # Each call is a separate tesseract process: run them side by side.
        with ThreadPoolExecutor(max_workers=len(jobs)) as pool:
            results = list(pool.map(lambda j: (j[0], _tesseract_boxes(*j)), jobs))
    except pytesseract.TesseractNotFoundError as exc:
        info = _tesseract_runtime_info()
        logger.error("[ocr] tesseract missing | configured_cmd=%s resolved_binary=%s",
                     info["configured_cmd"], info["resolved_binary"])
        raise RuntimeError(
            "Tesseract executable not found. Install 'tesseract-ocr' on the host/container."
        ) from exc
    return [readings_from_boxes(boxes, variant.height) for variant, boxes in results]


# ── Entry point ────────────────────────────────────────────────────────────
def _engines() -> List[str]:
    """Engines to run, from OCR_ENGINE: auto | rapidocr | tesseract | both."""
    choice = (settings.ocr_engine or "auto").lower()
    if choice == "both":
        return ["rapidocr", "tesseract"]
    if choice in ("rapidocr", "tesseract"):
        return [choice]
    return ["rapidocr"] if rapidocr_available() else ["tesseract"]


def warm_up() -> None:
    """Load the OCR models ahead of the first scan (call in a background thread)."""
    if "rapidocr" not in _engines():
        return
    started = time.perf_counter()
    try:
        rapid_boxes(Image.new("RGB", (320, 96), (255, 255, 255)))
        logger.info("[ocr] RapidOCR ready in %.0f ms", (time.perf_counter() - started) * 1000)
    except Exception:
        logger.exception("[ocr] RapidOCR warm-up failed; falling back on first use")


def extract_text(image_bytes: bytes) -> List[TextBlock]:
    """Read the catalog number in an image. Returns ranked candidates, best first."""
    started = time.perf_counter()
    image = load_image(image_bytes)
    engines = _engines()

    per_variant: List[List[Reading]] = []
    for engine in engines:
        per_variant += read_with_rapidocr(image) if engine == "rapidocr" else read_with_tesseract(image)

    blocks = rank_readings(per_variant)
    logger.info(
        "[ocr] done | engines=%s size=%sx%s candidates=%r elapsed_ms=%.0f",
        "+".join(engines), image.width, image.height,
        [(b.text, b.confidence) for b in blocks], (time.perf_counter() - started) * 1000,
    )
    return blocks


