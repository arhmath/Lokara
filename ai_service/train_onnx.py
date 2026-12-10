"""Offline PyTorch MobileNetV3-Small trainer exporting ONNX + labels for ai_service."""

import argparse
import inspect
import json
from pathlib import Path

from ai_service.evaluate import FOLDER_TO_LABEL


def train_and_export(dataset_dir: str, output_onnx: str, epochs: int = 8, batch_size: int = 16, lr: float = 3e-4) -> None:
    try:
        import torch
        from torch import nn
        from torch.utils.data import DataLoader
        from torchvision import datasets, models, transforms
    except ImportError as exc:
        raise RuntimeError("PyTorch & torchvision are required only during offline training.") from exc

    tfm = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.RandomHorizontalFlip(),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    ds = datasets.ImageFolder(dataset_dir, transform=tfm)
    if not ds.classes:
        raise ValueError(f"No class folders found in {dataset_dir}")
    labels = [FOLDER_TO_LABEL.get(c, c) for c in ds.classes]

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = models.mobilenet_v3_small(weights=models.MobileNet_V3_Small_Weights.DEFAULT)
    model.classifier[3] = nn.Linear(model.classifier[3].in_features, len(labels))
    model = model.to(device)

    loader = DataLoader(ds, batch_size=batch_size, shuffle=True)
    opt = torch.optim.AdamW(model.parameters(), lr=lr)
    loss_fn = nn.CrossEntropyLoss()

    model.train()
    for epoch in range(epochs):
        total_loss = 0.0
        for x, y in loader:
            x, y = x.to(device), y.to(device)
            opt.zero_grad()
            loss = loss_fn(model(x), y)
            loss.backward()
            opt.step()
            total_loss += float(loss.item()) * x.size(0)
        print(f"epoch={epoch + 1}/{epochs} loss={total_loss / len(ds):.4f}")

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

    print(f"Exported {out_path} with labels={labels}")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="Train single lightweight ONNX classifier for Lokara")
    p.add_argument("--dataset-dir", required=True)
    p.add_argument("--output", default="models/lokara_classifier.onnx")
    p.add_argument("--epochs", type=int, default=8)
    args = p.parse_args()
    train_and_export(args.dataset_dir, args.output, epochs=args.epochs)
