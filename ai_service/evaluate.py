"""Evaluation harness for AI CV classifier (precision, recall, F1, confusion matrix)."""

import io
import json

import numpy as np
from PIL import Image, ImageDraw

from ai_service.analyzer import MODEL_VERSION, SUPPORTED_CATEGORIES, classify_damage


def _make_synthetic_dataset() -> list[tuple[str, bytes]]:
    rng = np.random.default_rng(42)
    samples = []

    for i in range(6):
        # 1. Pothole: neutral gray asphalt with dark central cavity
        base = rng.normal(135, 6, (256, 256, 3)).clip(90, 175).astype(np.uint8)
        img = Image.fromarray(base)
        draw = ImageDraw.Draw(img)
        cx, cy = 128 + (i % 3 - 1) * 10, 128 + (i % 2) * 8
        draw.ellipse((cx - 42, cy - 32, cx + 42, cy + 32), fill=(25, 25, 28))
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        samples.append((SUPPORTED_CATEGORIES[0], buf.getvalue()))

        # 2. Road crack: gray asphalt with branching dark thin lines
        base = rng.normal(130, 8, (256, 256, 3)).clip(85, 175).astype(np.uint8)
        img = Image.fromarray(base)
        draw = ImageDraw.Draw(img)
        for offset in range(30, 220, 32):
            draw.line((20, offset, 236, offset + ((offset + i * 7) % 25)), fill=(25, 25, 25), width=2)
            draw.line((offset, 20, offset + 15, 236), fill=(30, 30, 30), width=2)
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        samples.append((SUPPORTED_CATEGORIES[1], buf.getvalue()))

        # 3. Sidewalk damage: warm terracotta/brick paving blocks with gaps
        base = np.zeros((256, 256, 3), dtype=np.uint8)
        base[:, :, 0] = 175
        base[:, :, 1] = 105
        base[:, :, 2] = 75
        noise = rng.normal(0, 6, (256, 256, 3))
        arr = (base.astype(np.float32) + noise).clip(0, 255).astype(np.uint8)
        img = Image.fromarray(arr)
        draw = ImageDraw.Draw(img)
        for step in range(0, 256, 32):
            draw.line((step, 0, step, 255), fill=(80, 50, 40), width=2)
            draw.line((0, step, 255, step), fill=(80, 50, 40), width=2)
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        samples.append((SUPPORTED_CATEGORIES[2], buf.getvalue()))

    return samples


def evaluate_model() -> dict:
    dataset = _make_synthetic_dataset()
    labels = list(SUPPORTED_CATEGORIES)
    idx = {label: i for i, label in enumerate(labels)}
    matrix = [[0 for _ in labels] for _ in labels]

    for truth, image_bytes in dataset:
        pred = classify_damage(image_bytes)["suggested_category"]
        matrix[idx[truth]][idx[pred]] += 1

    per_class = {}
    for i, label in enumerate(labels):
        tp = matrix[i][i]
        fp = sum(matrix[r][i] for r in range(len(labels)) if r != i)
        fn = sum(matrix[i][c] for c in range(len(labels)) if c != i)
        precision = tp / (tp + fp) if (tp + fp) else 0.0
        recall = tp / (tp + fn) if (tp + fn) else 0.0
        f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0
        per_class[label] = {
            "precision": round(precision, 3),
            "recall": round(recall, 3),
            "f1_score": round(f1, 3),
        }

    return {
        "model_version": MODEL_VERSION,
        "dataset_type": "synthetic_benchmark_only",
        "sample_count": len(dataset),
        "note": "Evaluated on synthetic test fixtures only; field accuracy requires labeled Yogyakarta field photos.",
        "labels": labels,
        "confusion_matrix": matrix,
        "per_class": per_class,
    }


if __name__ == "__main__":
    print(json.dumps(evaluate_model(), indent=2))
