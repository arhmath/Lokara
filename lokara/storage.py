"""Validated, EXIF-stripped, compressed image storage (local disk or Supabase Storage) and dHash."""

from dataclasses import dataclass
import hashlib
import io
from pathlib import Path
import urllib.error
import urllib.request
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


def _validate_storage_key(storage_key: str) -> str:
    if not storage_key or "/" in storage_key or "\\" in storage_key or ".." in storage_key:
        raise ValueError("Invalid storage key")
    return storage_key


class LocalObjectStorage:
    """Filesystem object storage for local dev and tests."""

    def __init__(self, upload_dir: str) -> None:
        self.upload_dir = upload_dir

    def put_bytes(self, storage_key: str, data: bytes, mime_type: str) -> None:  # noqa: ARG002
        key = _validate_storage_key(storage_key)
        root = Path(self.upload_dir).resolve()
        root.mkdir(parents=True, exist_ok=True)
        target = (root / key).resolve()
        if target.parent != root:
            raise ValueError("Invalid storage path")
        target.write_bytes(data)

    def get_bytes(self, storage_key: str) -> bytes:
        return resolve_storage_path(self.upload_dir, storage_key).read_bytes()

    def delete(self, storage_key: str) -> bool:
        try:
            resolve_storage_path(self.upload_dir, storage_key).unlink(missing_ok=True)
            return True
        except (ValueError, FileNotFoundError):
            return False


class SupabaseObjectStorage:
    """Private Supabase Storage bucket client via Storage REST API."""

    def __init__(
        self,
        supabase_url: str,
        service_key: str,
        bucket: str = "lokara-evidence",
        timeout: float = 10.0,
        opener=urllib.request.urlopen,
    ) -> None:
        self.base_url = supabase_url.rstrip("/")
        self.service_key = service_key
        self.bucket = bucket
        self.timeout = timeout
        self._opener = opener

    def _object_url(self, storage_key: str) -> str:
        key = _validate_storage_key(storage_key)
        return f"{self.base_url}/storage/v1/object/{self.bucket}/{key}"

    def _headers(self, extra: dict | None = None) -> dict:
        hdrs = {
            "Authorization": f"Bearer {self.service_key}",
            "apikey": self.service_key,
        }
        if extra:
            hdrs.update(extra)
        return hdrs

    def put_bytes(self, storage_key: str, data: bytes, mime_type: str) -> None:
        req = urllib.request.Request(
            self._object_url(storage_key),
            data=data,
            headers=self._headers({"Content-Type": mime_type, "x-upsert": "true"}),
            method="POST",
        )
        with self._opener(req, timeout=self.timeout) as resp:
            resp.read()

    def get_bytes(self, storage_key: str) -> bytes:
        req = urllib.request.Request(self._object_url(storage_key), headers=self._headers(), method="GET")
        try:
            with self._opener(req, timeout=self.timeout) as resp:
                return resp.read()
        except urllib.error.HTTPError as exc:
            if exc.code in (400, 404):
                raise FileNotFoundError("File not found") from exc
            raise

    def delete(self, storage_key: str) -> bool:
        req = urllib.request.Request(self._object_url(storage_key), headers=self._headers(), method="DELETE")
        try:
            with self._opener(req, timeout=self.timeout) as resp:
                resp.read()
            return True
        except urllib.error.HTTPError as exc:
            if exc.code in (400, 404):
                return False
            raise


def create_object_storage(settings) -> LocalObjectStorage | SupabaseObjectStorage:
    if getattr(settings, "supabase_url", "").strip() and getattr(settings, "supabase_service_key", "").strip():
        return SupabaseObjectStorage(
            settings.supabase_url,
            settings.supabase_service_key,
            bucket=settings.supabase_storage_bucket,
        )
    return LocalObjectStorage(settings.upload_dir)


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
    storage: LocalObjectStorage | SupabaseObjectStorage | None = None,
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
    backend = storage or LocalObjectStorage(upload_dir)
    backend.put_bytes(storage_key, processed, out_mime)

    return StoredImage(
        storage_key=storage_key,
        mime_type=out_mime,
        size_bytes=len(processed),
        sha256=sha256,
        phash=phash,
        processed_bytes=processed,
    )


def resolve_storage_path(upload_dir: str, storage_key: str) -> Path:
    key = _validate_storage_key(storage_key)
    root = Path(upload_dir).resolve()
    target = (root / key).resolve()
    if target.parent != root or not target.is_file():
        raise FileNotFoundError("File not found")
    return target
