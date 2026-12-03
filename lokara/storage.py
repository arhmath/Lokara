"""Validated, EXIF-stripped, compressed local image storage and perceptual hashing."""

from dataclasses import dataclass
import hashlib
import io
from pathlib import Path
import uuid

import filetype
from PIL import Image, ImageOps

from lokara.constants import ALLOWED_IMAGE_MIMES


@dataclass
class StoredImage:
    storage_key: str
    mime_type: str
    size_bytes: int
    sha256: str
    phash: str
    processed_bytes: bytes


def compute_dhash(image: Image.Image, hash_size: int = 8) -> str:
    """Compute 64-bit difference hash (dHash) as 16-char hex string."""
    gray = image.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.LANCZOS)
    pixels = list(gray.getdata())
    bits = []
    for row in range(hash_size):
        offset = row * (hash_size + 1)
        for col in range(hash_size):
            bits.append("1" if pixels[offset + col] > pixels[offset + col + 1] else "0")
    return f"{int(''.join(bits), 2):016x}"


def hamming_distance_hex(h1: str | None, h2: str | None) -> int | None:
    if not h1 or not h2 or len(h1) != len(h2):
        return None
    try:
        return (int(h1, 16) ^ int(h2, 16)).bit_count()
    except ValueError:
        return None


def validate_and_store_image(
    raw_bytes: bytes,
    upload_dir: str,
    max_upload_bytes: int,
    max_dim: int = 1600,
) -> StoredImage:
    if not raw_bytes:
        raise ValueError("Empty image payload")
    if len(raw_bytes) > max_upload_bytes:
        raise ValueError(f"Image exceeds max size of {max_upload_bytes} bytes")

    kind = filetype.guess(raw_bytes)
    if kind is None or kind.mime not in ALLOWED_IMAGE_MIMES:
        raise ValueError("Unsupported image format; allowed: JPEG, PNG, WebP")

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img:
            # Apply EXIF orientation then strip metadata by re-encoding
            clean = ImageOps.exif_transpose(img)
            if clean.mode not in ("RGB", "RGBA"):
                clean = clean.convert("RGB")
            clean.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
            phash = compute_dhash(clean)

            out = io.BytesIO()
            if kind.mime == "image/png":
                clean.save(out, format="PNG", optimize=True)
                ext, out_mime = "png", "image/png"
            elif kind.mime == "image/webp":
                clean.save(out, format="WEBP", quality=82)
                ext, out_mime = "webp", "image/webp"
            else:
                if clean.mode == "RGBA":
                    clean = clean.convert("RGB")
                clean.save(out, format="JPEG", quality=82, optimize=True)
                ext, out_mime = "jpg", "image/jpeg"
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"Invalid or corrupted image file: {exc}") from exc

    processed = out.getvalue()
    sha256 = hashlib.sha256(processed).hexdigest()
    storage_key = f"{uuid.uuid4().hex}.{ext}"
    root = Path(upload_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    target = (root / storage_key).resolve()
    if target.parent != root:
        raise ValueError("Invalid storage path")
    target.write_bytes(processed)

    return StoredImage(
        storage_key=storage_key,
        mime_type=out_mime,
        size_bytes=len(processed),
        sha256=sha256,
        phash=phash,
        processed_bytes=processed,
    )


def resolve_storage_path(upload_dir: str, storage_key: str) -> Path:
    if not storage_key or "/" in storage_key or "\\" in storage_key or ".." in storage_key:
        raise ValueError("Invalid storage key")
    root = Path(upload_dir).resolve()
    target = (root / storage_key).resolve()
    if target.parent != root or not target.is_file():
        raise FileNotFoundError("File not found")
    return target
