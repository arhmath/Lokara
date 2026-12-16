"""Evaluation harness for AI CV classifier (precision, recall, F1, confusion matrix)."""

import argparse
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from ai_service.analyzer import DATA_BACKED_CATEGORIES, MODEL_VERSION, SUPPORTED_CATEGORIES, classify_damage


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

        # 2. Road crack (merged into road damage): gray asphalt with branching dark thin lines
        base = rng.normal(130, 8, (256, 256, 3)).clip(85, 175).astype(np.uint8)
        img = Image.fromarray(base)
        draw = ImageDraw.Draw(img)
        for offset in range(30, 220, 32):
            draw.line((20, offset, 236, offset + ((offset + i * 7) % 25)), fill=(25, 25, 25), width=2)
            draw.line((offset, 20, offset + 15, 236), fill=(30, 30, 30), width=2)
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        samples.append((SUPPORTED_CATEGORIES[0], buf.getvalue()))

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
        samples.append((SUPPORTED_CATEGORIES[1], buf.getvalue()))

        # 4. Waste accumulation: green bin + blue/dark waste bags
        base = np.zeros((256, 256, 3), dtype=np.uint8)
        base[:, :, 0] = 65
        base[:, :, 1] = 135
        base[:, :, 2] = 95
        noise = rng.normal(0, 8, (256, 256, 3))
        arr = (base.astype(np.float32) + noise).clip(0, 255).astype(np.uint8)
        img = Image.fromarray(arr)
        draw = ImageDraw.Draw(img)
        draw.rectangle((40, 60, 120, 200), fill=(25, 140, 85))
        draw.ellipse((130, 120, 215, 210), fill=(40, 75, 130))
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        samples.append((SUPPORTED_CATEGORIES[2], buf.getvalue()))

    return samples


FOLDER_TO_LABEL = {
    "jalan-rusak": DATA_BACKED_CATEGORIES[0],
    "jalan-berlubang": DATA_BACKED_CATEGORIES[0],
    "retakan-jalan": DATA_BACKED_CATEGORIES[0],
    "trotoar-rusak": DATA_BACKED_CATEGORIES[1],
    "penumpukan-sampah": DATA_BACKED_CATEGORIES[2],
    **{c: c for c in DATA_BACKED_CATEGORIES},
}


def load_dataset_dir(dataset_dir: str) -> list[tuple[str, bytes]]:
    root = Path(dataset_dir)
    if not root.is_dir():
        raise FileNotFoundError(f"Dataset directory not found: {dataset_dir}")
    samples = []
    for sub in sorted(root.iterdir()):
        if not sub.is_dir():
            continue
        label = FOLDER_TO_LABEL.get(sub.name)
        if not label:
            continue
        for file in sorted(sub.iterdir()):
            if file.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".jfif") and file.is_file():
                samples.append((label, file.read_bytes()))
    return samples


def evaluate_model(dataset_dir: str | None = None) -> dict:
    if dataset_dir:
        dataset = load_dataset_dir(dataset_dir)
        dataset_type = "custom_directory"
        note = f"Evaluated on {len(dataset)} images from {dataset_dir}."
    else:
        dataset = _make_synthetic_dataset()
        dataset_type = "synthetic_benchmark_only"
        note = "Evaluated on synthetic test fixtures only; field accuracy requires labeled Kota Palu field photos."

    labels = list(SUPPORTED_CATEGORIES)
    idx = {label: i for i, label in enumerate(labels)}
    matrix = [[0 for _ in labels] for _ in labels]
    truth_counts = [0 for _ in labels]
    abstained = 0

    model_version = MODEL_VERSION
    for truth, image_bytes in dataset:
        res = classify_damage(image_bytes)
        model_version = res.get("model_version", model_version)
        truth_counts[idx[truth]] += 1
        pred = res.get("suggested_category")
        if pred is None:
            abstained += 1
            continue
        if pred not in idx:
            labels.append(pred)
            idx[pred] = len(labels) - 1
            truth_counts.append(0)
            for row in matrix:
                row.append(0)
            matrix.append([0 for _ in labels])
        matrix[idx[truth]][idx[pred]] += 1

    per_class = {}
    total_tp = 0
    for i, label in enumerate(labels):
        tp = matrix[i][i]
        total_tp += tp
        fp = sum(matrix[r][i] for r in range(len(labels)) if r != i)
        fn = truth_counts[i] - tp
        precision = tp / (tp + fp) if (tp + fp) else 0.0
        recall = tp / (tp + fn) if (tp + fn) else 0.0
        f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0
        per_class[label] = {
            "precision": round(precision, 3),
            "recall": round(recall, 3),
            "f1_score": round(f1, 3),
        }

    return {
        "model_version": model_version,
        "dataset_type": dataset_type,
        "sample_count": len(dataset),
        "accuracy": round(total_tp / len(dataset), 3) if dataset else 0.0,
        "abstained_count": abstained,
        "note": note,
        "labels": labels,
        "confusion_matrix": matrix,
        "per_class": per_class,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate Lokara CV damage classifier")
    parser.add_argument("--dataset-dir", help="Optional folder with category subfolders (jalan-berlubang, retakan-jalan, trotoar-rusak)")
    args = parser.parse_args()
    print(json.dumps(evaluate_model(args.dataset_dir), indent=2))
