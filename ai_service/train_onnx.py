"""Offline PyTorch MobileNetV3-Small trainer exporting ONNX + labels for ai_service."""

import argparse
import copy
import inspect
import json
from pathlib import Path
import random

from PIL import Image, ImageOps

from ai_service.evaluate import FOLDER_TO_LABEL

_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".jfif"}


def _is_valid_image(path: str) -> bool:
    return Path(path).suffix.lower() in _IMAGE_EXTS


def _exif_rgb_loader(path: str) -> Image.Image:
    with Image.open(path) as img:
        return ImageOps.exif_transpose(img).convert("RGB")


def _stratified_split(targets: list[int], val_ratio: float, seed: int) -> tuple[list[int], list[int]]:
    by_class: dict[int, list[int]] = {}
    for idx, cls_idx in enumerate(targets):
        by_class.setdefault(cls_idx, []).append(idx)

    rng = random.Random(seed)
    train_idx: list[int] = []
    val_idx: list[int] = []
    for idxs in by_class.values():
        rng.shuffle(idxs)
        n_val = int(round(len(idxs) * val_ratio)) if len(idxs) > 1 and val_ratio > 0 else 0
        n_val = min(n_val, len(idxs) - 1) if len(idxs) > 1 else 0
        val_idx.extend(idxs[:n_val])
        train_idx.extend(idxs[n_val:])
    return train_idx, val_idx


def train_and_export(
    dataset_dir: str,
    output_onnx: str,
    epochs: int = 12,
    batch_size: int = 16,
    lr: float = 3e-4,
    val_ratio: float = 0.15,
    seed: int = 42,
) -> None:
    try:
        import torch
        from torch import nn
        from torch.utils.data import DataLoader, Subset
        from torchvision import datasets, models, transforms
    except ImportError as exc:
        raise RuntimeError("PyTorch & torchvision are required only during offline training.") from exc

    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)

    norm = transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    train_tfm = transforms.Compose([
        transforms.RandomResizedCrop(224, scale=(0.7, 1.0)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomRotation(12),
        transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2),
        transforms.ToTensor(),
        norm,
    ])
    val_tfm = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        norm,
    ])

    train_base = datasets.ImageFolder(dataset_dir, transform=train_tfm, loader=_exif_rgb_loader, is_valid_file=_is_valid_image)
    val_base = datasets.ImageFolder(dataset_dir, transform=val_tfm, loader=_exif_rgb_loader, is_valid_file=_is_valid_image)
    if not train_base.classes:
        raise ValueError(f"No class folders found in {dataset_dir}")
    labels = [FOLDER_TO_LABEL.get(c, c) for c in train_base.classes]

    train_idx, val_idx = _stratified_split(train_base.targets, val_ratio, seed)
    train_loader = DataLoader(Subset(train_base, train_idx), batch_size=batch_size, shuffle=True, drop_last=len(train_idx) > batch_size)
    val_loader = DataLoader(Subset(val_base, val_idx), batch_size=batch_size, shuffle=False) if val_idx else None

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = models.mobilenet_v3_small(weights=models.MobileNet_V3_Small_Weights.DEFAULT)
    model.classifier[3] = nn.Linear(model.classifier[3].in_features, len(labels))
    model = model.to(device)

    loss_fn = nn.CrossEntropyLoss(label_smoothing=0.1)
    freeze_epochs = min(3, max(1, epochs // 4)) if epochs >= 3 else 0

    def _make_opt_and_sched(unfrozen: bool):
        for p in model.features.parameters():
            p.requires_grad = unfrozen
        if not unfrozen:
            opt = torch.optim.AdamW(model.classifier.parameters(), lr=1e-3, weight_decay=1e-4)
            return opt, None
        opt = torch.optim.AdamW(
            [
                {"params": model.features.parameters(), "lr": lr * 0.3},
                {"params": model.classifier.parameters(), "lr": lr},
            ],
            weight_decay=1e-4,
        )
        sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=max(1, epochs - freeze_epochs))
        return opt, sched

    opt, sched = _make_opt_and_sched(unfrozen=(freeze_epochs == 0))
    best_val_loss = float("inf")
    best_state = copy.deepcopy(model.state_dict())

    for epoch in range(epochs):
        if freeze_epochs > 0 and epoch == freeze_epochs:
            opt, sched = _make_opt_and_sched(unfrozen=True)

        model.train()
        train_loss = 0.0
        for x, y in train_loader:
            x, y = x.to(device), y.to(device)
            opt.zero_grad()
            loss = loss_fn(model(x), y)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            opt.step()
            train_loss += float(loss.item()) * x.size(0)
        if sched is not None:
            sched.step()
        train_loss /= max(1, len(train_idx))

        if val_loader:
            model.eval()
            val_loss = 0.0
            val_correct = 0
            with torch.no_grad():
                for x, y in val_loader:
                    x, y = x.to(device), y.to(device)
                    logits = model(x)
                    val_loss += float(loss_fn(logits, y).item()) * x.size(0)
                    val_correct += int((logits.argmax(dim=1) == y).sum().item())
            val_loss /= len(val_idx)
            val_acc = val_correct / len(val_idx)
            print(f"epoch={epoch + 1}/{epochs} train_loss={train_loss:.4f} val_loss={val_loss:.4f} val_acc={val_acc:.3f}")
            if val_loss < best_val_loss:
                best_val_loss = val_loss
                best_state = copy.deepcopy(model.state_dict())
        else:
            print(f"epoch={epoch + 1}/{epochs} train_loss={train_loss:.4f}")
            best_state = copy.deepcopy(model.state_dict())

    model.load_state_dict(best_state)
    model.eval().cpu()
    out_path = Path(output_onnx)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sidecar_data = out_path.with_name(out_path.name + ".data")
    if sidecar_data.exists():
        sidecar_data.unlink()

    dummy = torch.randn(1, 3, 224, 224)
    export_kwargs = {
        "input_names": ["input"],
        "output_names": ["logits"],
        "opset_version": 14,
        "export_params": True,
        "do_constant_folding": True,
    }
    if "dynamo" in inspect.signature(torch.onnx.export).parameters:
        export_kwargs["dynamo"] = False

    torch.onnx.export(model, dummy, str(out_path), **export_kwargs)
    out_path.with_suffix(".labels.json").write_text(json.dumps(labels, ensure_ascii=False, indent=2), encoding="utf-8")

    try:
        import cv2
        import numpy as np

        net = cv2.dnn.readNetFromONNX(str(out_path))
        net.setInput(np.zeros((1, 3, 224, 224), dtype=np.float32))
        logits = net.forward()
        if logits.shape[-1] != len(labels):
            raise RuntimeError(f"Unexpected ONNX output shape {logits.shape} for {len(labels)} labels")
    except ImportError:
        pass

    print(f"Exported {out_path} with labels={labels} (best_val_loss={best_val_loss:.4f})")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="Train single lightweight ONNX classifier for Lokara")
    p.add_argument("--dataset-dir", required=True)
    p.add_argument("--output", default="models/lokara_classifier.onnx")
    p.add_argument("--epochs", type=int, default=12)
    p.add_argument("--val-ratio", type=float, default=0.15)
    p.add_argument("--seed", type=int, default=42)
    args = p.parse_args()
    train_and_export(args.dataset_dir, args.output, epochs=args.epochs, val_ratio=args.val_ratio, seed=args.seed)
