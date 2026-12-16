"""Standalone HTTP inference server for Lokara AI Computer Vision."""

import base64
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os

from ai_service.analyzer import analyze_image, find_duplicate_candidates, get_active_model_version


_MAX_BODY_BYTES = 10 * 1024 * 1024


class _PayloadTooLargeError(ValueError):
    pass


class AIHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length < 0 or length > _MAX_BODY_BYTES:
            raise _PayloadTooLargeError("Request body too large")
        raw = self.rfile.read(length) if length > 0 else b"{}"
        return json.loads(raw.decode("utf-8"))

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/health":
            self._send_json(200, {"status": "ok", "model_version": get_active_model_version()})
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:  # noqa: N802
        expected_key = os.getenv("LOKARA_AI_API_KEY", "").strip()
        if expected_key:
            provided = self.headers.get("X-API-Key", "")
            if not hmac.compare_digest(provided, expected_key):
                self._send_json(401, {"error": "Unauthorized"})
                return
        try:
            body = self._read_json()
        except _PayloadTooLargeError as exc:
            self._send_json(413, {"error": str(exc)})
            return
        except Exception:
            self._send_json(400, {"error": "Invalid JSON body"})
            return

        if self.path == "/analyze":
            b64 = body.get("image_base64")
            if not b64:
                self._send_json(400, {"error": "image_base64 is required"})
                return
            try:
                raw_bytes = base64.b64decode(b64, validate=True)
                result = analyze_image(raw_bytes)
                self._send_json(200, result)
            except Exception as exc:
                self._send_json(400, {"error": f"Image analysis failed: {exc}"})
            return

        if self.path == "/duplicates":
            target = body.get("target") or {}
            existing = body.get("existing_reports") or []
            candidates = find_duplicate_candidates(target, existing)
            self._send_json(200, {"candidates": candidates})
            return

        self._send_json(404, {"error": "Not found"})


def create_ai_server(host: str = "127.0.0.1", port: int = 8001) -> ThreadingHTTPServer:
    return ThreadingHTTPServer((host, port), AIHandler)


if __name__ == "__main__":
    host = os.getenv("LOKARA_AI_HOST", "127.0.0.1")
    port = int(os.getenv("LOKARA_AI_PORT", "8001"))
    server = create_ai_server(host, port)
    print(f"Lokara AI service listening on http://{host}:{port}")
    server.serve_forever()
