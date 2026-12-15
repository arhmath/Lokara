"""Resilient AI client with timeout and graceful fallback when AI service is unavailable."""

import base64
import json
import urllib.error
import urllib.request

from ai_service.analyzer import MODEL_VERSION, find_duplicate_candidates


class AIClient:
    def __init__(self, base_url: str, timeout: float = 2.0, enabled: bool = True, api_key: str = "") -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.enabled = enabled
        self.api_key = api_key.strip()

    def _headers(self) -> dict[str, str]:
        hdrs = {"Content-Type": "application/json"}
        if self.api_key:
            hdrs["X-API-Key"] = self.api_key
        return hdrs

    def analyze_photo(self, image_bytes: bytes | None) -> dict:
        if not self.enabled or not image_bytes:
            return {
                "status": "SKIPPED" if not image_bytes else "DISABLED",
                "available": False,
                "suggested_category": None,
                "confidence": None,
                "image_quality_result": {"status": "SKIPPED", "issues": []},
                "model_version": MODEL_VERSION,
                "phash": None,
            }

        payload = json.dumps({"image_base64": base64.b64encode(image_bytes).decode("ascii")}).encode("utf-8")
        req = urllib.request.Request(
            f"{self.base_url}/analyze",
            data=payload,
            headers=self._headers(),
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                data["status"] = "OK"
                data["available"] = True
                return data
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError):
            # NFR 12.5: AI failure must never block manual report submission
            return {
                "status": "UNAVAILABLE",
                "available": False,
                "suggested_category": None,
                "confidence": None,
                "image_quality_result": {"status": "UNAVAILABLE", "issues": []},
                "model_version": MODEL_VERSION,
                "phash": None,
                "fallback_message": "Layanan AI sedang tidak tersedia; silakan pilih kategori secara manual.",
            }

    def detect_duplicates(self, target: dict, existing_reports: list[dict]) -> list[dict]:
        # Local fast duplicate heuristic fallback if AI endpoint unavailable
        if self.enabled:
            payload = json.dumps({"target": target, "existing_reports": existing_reports}).encode("utf-8")
            req = urllib.request.Request(
                f"{self.base_url}/duplicates",
                data=payload,
                headers=self._headers(),
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                    return json.loads(resp.read().decode("utf-8")).get("candidates", [])
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError):
                pass
        return find_duplicate_candidates(target, existing_reports)
