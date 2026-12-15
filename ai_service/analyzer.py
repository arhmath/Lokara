"""Lightweight computer vision heuristics for civic issue photo quality and category suggestion."""

from datetime import datetime
import io
import json
import logging
import math
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps
from rapidfuzz import fuzz

from lokara.storage import compute_dhash, hamming_distance_hex

try:
    import cv2
except ImportError:  # pragma: no cover
    cv2 = None

_LOG = logging.getLogger(__name__)
MODEL_VERSION = "lokara-cv-heuristic-v1"
SUPPORTED_CATEGORIES = (
    "Jalan rusak",
    "Trotoar atau jalur pedestrian rusak",
    "Penumpukan sampah di area publik",
)
DATA_BACKED_CATEGORIES = SUPPORTED_CATEGORIES
_DEFAULT_ONNX_LABELS = tuple(sorted(DATA_BACKED_CATEGORIES))
_UNUSABLE_QUALITY_ISSUES = frozenset({"BLANK_OR_IRRELEVANT", "TOO_DARK", "OVEREXPOSED"})
_LEGACY_LABEL_MAP = {
    "Jalan berlubang": "Jalan rusak",
    "Jalan berlubang dan retakan jalan": "Jalan rusak",
    "Retakan atau kerusakan permukaan jalan": "Jalan rusak",
}
_ONNX_CACHE: dict[str, tuple[float, object, tuple[str, ...]]] = {}


def _open_rgb(image_bytes: bytes) -> Image.Image:
    with Image.open(io.BytesIO(image_bytes)) as raw:
        return ImageOps.exif_transpose(raw).convert("RGB")


def _laplacian_variance(gray: np.ndarray) -> float:
    padded = np.pad(gray, 1, mode="edge")
    lap = (
        padded[:-2, 1:-1]
        + padded[2:, 1:-1]
        + padded[1:-1, :-2]
        + padded[1:-1, 2:]
        - 4.0 * padded[1:-1, 1:-1]
    )
    return float(np.var(lap))


def _check_image_quality_pil(rgb: Image.Image) -> dict:
    width, height = rgb.size
    resized = rgb.resize((256, 256), Image.Resampling.BILINEAR)

    arr = np.asarray(resized, dtype=np.float32)
    gray = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]

    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))
    sharpness = _laplacian_variance(gray)

    issues = []
    if width < 200 or height < 200:
        issues.append("LOW_RESOLUTION")
    if brightness < 35.0:
        issues.append("TOO_DARK")
    elif brightness > 235.0:
        issues.append("OVEREXPOSED")
    if contrast < 10.0:
        issues.append("BLANK_OR_IRRELEVANT")
    elif sharpness < 35.0:
        issues.append("BLURRY")

    return {
        "status": "OK" if not issues else "WARN",
        "issues": issues,
        "metrics": {
            "width": width,
            "height": height,
            "brightness": round(brightness, 2),
            "contrast": round(contrast, 2),
            "sharpness": round(sharpness, 2),
        },
    }


def check_image_quality(image_bytes: bytes) -> dict:
    """Assess brightness, blurriness, resolution, and flatness of an uploaded image."""
    return _check_image_quality_pil(_open_rgb(image_bytes))


def _load_onnx_classifier():
    """Load optional 1-model ONNX classifier configured via LOKARA_AI_MODEL_PATH."""
    if cv2 is None or not hasattr(cv2, "dnn"):
        return None
    model_path = Path(os.getenv("LOKARA_AI_MODEL_PATH", "models/lokara_classifier.onnx"))
    if not model_path.is_file():
        return None

    mtime = model_path.stat().st_mtime
    cache_key = str(model_path.resolve())
    cached = _ONNX_CACHE.get(cache_key)
    if cached and cached[0] == mtime:
        return cached[1], cached[2], model_path.name

    labels_env = os.getenv("LOKARA_AI_LABELS_PATH", "").strip()
    label_candidates = [Path(labels_env)] if labels_env else [
        model_path.with_suffix(".labels.json"),
        model_path.parent / "lokara_labels.json",
    ]
    labels = None
    for lp in label_candidates:
        if lp.is_file():
            loaded = json.loads(lp.read_text(encoding="utf-8"))
            if isinstance(loaded, list) and all(isinstance(x, str) for x in loaded) and loaded:
                labels = tuple(loaded)
                break
    if labels is None:
        _LOG.warning("Labels file missing for %s; falling back to sorted default labels", model_path)
        labels = _DEFAULT_ONNX_LABELS

    net = cv2.dnn.readNetFromONNX(str(model_path))
    _ONNX_CACHE[cache_key] = (mtime, net, labels)
    return net, labels, model_path.name


def get_active_model_version() -> str:
    """Return active model identifier (ONNX filename if loadable, else heuristic fallback)."""
    try:
        loaded = _load_onnx_classifier()
        if loaded is not None:
            return f"onnx:{loaded[2]}"
    except Exception as exc:
        _LOG.warning("Failed checking active ONNX model: %s", exc)
    return MODEL_VERSION


def _resize_center_crop_224(rgb: Image.Image) -> Image.Image:
    w, h = rgb.size
    scale = 256.0 / min(w, h)
    nw, nh = max(224, int(round(w * scale))), max(224, int(round(h * scale)))
    resized = rgb.resize((nw, nh), Image.Resampling.BILINEAR)
    left = (nw - 224) // 2
    top = (nh - 224) // 2
    return resized.crop((left, top, left + 224, top + 224))


def _predict_onnx_pil(rgb: Image.Image, net, labels: tuple[str, ...], model_name: str) -> dict:
    cropped = _resize_center_crop_224(rgb)
    arr = np.asarray(cropped, dtype=np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    norm = (arr - mean) / std
    blob = np.transpose(norm, (2, 0, 1))[np.newaxis, ...].astype(np.float32)

    net.setInput(blob)
    logits = np.asarray(net.forward(), dtype=np.float32).reshape(-1)
    if logits.size < len(labels):
        raise ValueError("ONNX output shape smaller than label list")
    logits = logits[: len(labels)]
    exp = np.exp(logits - np.max(logits))
    probs = exp / np.sum(exp)
    best_idx = int(np.argmax(probs))
    best_prob = float(probs[best_idx])

    min_conf = float(os.getenv("LOKARA_AI_MIN_CONFIDENCE", "0.60"))
    if best_prob < min_conf:
        return {
            "suggested_category": None,
            "confidence": round(best_prob, 3),
            "is_supported": False,
            "model_version": f"onnx:{model_name}",
            "disclaimer": "Keyakinan AI rendah atau foto di luar 3 kategori utama; silakan pilih kategori secara manual.",
        }

    suggested = _LEGACY_LABEL_MAP.get(labels[best_idx], labels[best_idx])

    return {
        "suggested_category": suggested,
        "confidence": round(best_prob, 3),
        "is_supported": True,
        "model_version": f"onnx:{model_name}",
        "disclaimer": "Rekomendasi awal AI; verifikasi manusia tetap diperlukan dan confidence bukan bukti validitas.",
    }


def _classify_damage_pil(rgb: Image.Image) -> dict:
    loaded = _load_onnx_classifier()
    if loaded is not None:
        net, labels, model_name = loaded
        try:
            return _predict_onnx_pil(rgb, net, labels, model_name)
        except Exception as exc:
            _LOG.warning("ONNX inference failed, falling back to heuristic: %s", exc)

    resized = rgb.resize((256, 256), Image.Resampling.BILINEAR)
    arr = np.asarray(resized, dtype=np.float32)
    gray = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]

    # Feature 1: dark localized center vs brighter surrounding road (pothole cavity)
    center = gray[64:192, 64:192]
    border_mean = float((np.mean(gray) * 4 - np.mean(center)) / 3.0)
    dark_cavity_ratio = float(np.mean(center < max(35.0, border_mean - 30.0)))

    # Feature 2: high-frequency thin edge network (surface cracks)
    gx = np.abs(np.diff(gray, axis=1))
    gy = np.abs(np.diff(gray, axis=0))
    edge_density = float((np.mean(gx > 22.0) + np.mean(gy > 22.0)) / 2.0)

    # Feature 3: warm/terracotta/red-brown or regular grid paving vs neutral gray asphalt (sidewalk)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    warm_ratio = float(np.mean((r - b) > 15.0))
    cool_green_ratio = float(np.mean(((g - r) > 12.0) | ((b - r) > 12.0)))
    color_sat = float(np.mean(np.max(arr, axis=2) - np.min(arr, axis=2)))
    grid_energy = float(np.mean(np.abs(np.diff(gray[::16, :], axis=1))))

    pothole_score = min(1.0, dark_cavity_ratio * 2.1 + (0.2 if border_mean > 80 and dark_cavity_ratio > 0.15 else 0.0))
    crack_score = min(1.0, edge_density * 3.5 + (0.3 if dark_cavity_ratio < 0.12 and edge_density > 0.03 and color_sat < 18.0 else 0.0))
    road_damage_score = min(1.0, max(pothole_score, crack_score))
    sidewalk_score = min(1.0, warm_ratio * 1.4 + min(0.4, max(0.0, color_sat - 12.0) / 60.0) + (min(0.25, grid_energy / 40.0) if color_sat > 12.0 else 0.0))
    trash_score = min(1.0, cool_green_ratio * 1.8 + (0.25 if cool_green_ratio > 0.15 and warm_ratio < 0.25 else 0.0))

    scores = {
        "Jalan rusak": road_damage_score,
        "Trotoar atau jalur pedestrian rusak": sidewalk_score,
        "Penumpukan sampah di area publik": trash_score,
    }
    best_cat = max(scores, key=scores.get)
    raw_best = scores[best_cat]
    total = sum(scores.values()) + 1e-6
    confidence = round(max(0.34, min(0.95, 0.35 + 0.6 * (raw_best / total))), 3)

    return {
        "suggested_category": best_cat,
        "confidence": confidence,
        "is_supported": True,
        "model_version": MODEL_VERSION,
        "disclaimer": "Rekomendasi awal AI; verifikasi manusia tetap diperlukan dan confidence bukan bukti validitas.",
    }


def classify_damage(image_bytes: bytes) -> dict:
    """Suggest initial damage category using ONNX model when available, else pixel heuristic."""
    return _classify_damage_pil(_open_rgb(image_bytes))


def analyze_image(image_bytes: bytes) -> dict:
    rgb = _open_rgb(image_bytes)
    phash = compute_dhash(rgb)
    quality = _check_image_quality_pil(rgb)
    if _UNUSABLE_QUALITY_ISSUES.intersection(quality["issues"]):
        prediction = {
            "suggested_category": None,
            "confidence": 0.0,
            "is_supported": False,
            "model_version": get_active_model_version(),
            "disclaimer": "Foto belum memenuhi kualitas dasar; silakan ambil ulang foto atau pilih kategori secara manual.",
        }
    else:
        prediction = _classify_damage_pil(rgb)
    return {
        **prediction,
        "image_quality_result": quality,
        "phash": phash,
    }


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def find_duplicate_candidates(
    target: dict,
    existing_reports: list[dict],
    max_distance_m: float = 200.0,
    max_days: int = 14,
) -> list[dict]:
    """Rank existing reports that may duplicate the target report across location, category, time, text, and photo."""
    candidates = []
    target_text = f"{target.get('title', '')} {target.get('description', '')}".strip()
    target_time = _parse_iso(target.get("created_at"))

    for item in existing_reports:
        if item.get("id") == target.get("id"):
            continue
        if item.get("status") in ("DITOLAK", "DUPLIKAT"):
            continue

        score = 0.0
        reasons = []

        # Category match
        if item.get("category_id") == target.get("category_id"):
            score += 0.25
            reasons.append("same_category")

        # Location proximity
        t_lat, t_lon = target.get("latitude"), target.get("longitude")
        i_lat, i_lon = item.get("latitude"), item.get("longitude")
        dist_m = None
        if None not in (t_lat, t_lon, i_lat, i_lon):
            dist_m = haversine_meters(t_lat, t_lon, i_lat, i_lon)
            if dist_m <= max_distance_m:
                loc_score = 0.35 * max(0.0, 1.0 - dist_m / max_distance_m)
                score += loc_score
                reasons.append(f"nearby_{int(dist_m)}m")
            elif dist_m > 1000:
                continue

        # Time window
        i_time = _parse_iso(item.get("created_at"))
        if target_time and i_time:
            delta_days = abs((target_time - i_time).total_seconds()) / 86400.0
            if delta_days <= max_days:
                score += 0.1 * max(0.0, 1.0 - delta_days / max_days)
                reasons.append("recent")

        # Text similarity
        item_text = f"{item.get('title', '')} {item.get('description', '')}".strip()
        if target_text and item_text:
            text_sim = fuzz.token_set_ratio(target_text, item_text) / 100.0
            if text_sim >= 0.55:
                score += 0.2 * text_sim
                reasons.append(f"text_sim_{text_sim:.2f}")

        # Image perceptual hash similarity
        t_phash = target.get("phash")
        i_phash = item.get("phash")
        dist_bits = hamming_distance_hex(t_phash, i_phash)
        if dist_bits is not None and dist_bits <= 12:
            img_sim = 1.0 - (dist_bits / 64.0)
            score += 0.25 * img_sim
            reasons.append(f"image_sim_{img_sim:.2f}")

        if score >= 0.45:
            candidates.append(
                {
                    "report_id": item["id"],
                    "report_code": item["report_code"],
                    "title": item["title"],
                    "score": round(min(1.0, score), 3),
                    "distance_meters": round(dist_m, 1) if dist_m is not None else None,
                    "reasons": reasons,
                }
            )

    candidates.sort(key=lambda c: c["score"], reverse=True)
    return candidates[:5]


def _parse_iso(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value)
    except ValueError:
        return None
