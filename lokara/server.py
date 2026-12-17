"""REST API HTTP server with RBAC, rate limiting, and multipart/JSON support."""

import base64
from email.parser import BytesParser
from email.policy import default as email_policy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import re
from urllib.parse import parse_qs, urlparse

from lokara.ai_client import AIClient
from lokara.config import Settings
from lokara.constants import PALU_REGIONS, PRIORITIES, REPORT_STATUSES
from lokara.db import create_connection, init_db
from lokara.security import PersistentRateLimiter, RateLimiter
from lokara.seed import ensure_user
from lokara.services import AppError, ForbiddenError, LokaraService, ValidationError


def _parse_bool(value: str | None, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes")


def _extract_image_bytes(body: dict) -> bytes | None:
    b64 = body.get("image_base64")
    if not b64:
        return None
    # Strip optional data URI prefix e.g. data:image/jpeg;base64,...
    if isinstance(b64, str) and "," in b64 and b64.startswith("data:"):
        b64 = b64.split(",", 1)[1]
    try:
        return base64.b64decode(b64, validate=True)
    except Exception as exc:
        raise ValidationError("Invalid base64 image payload") from exc


def make_handler(service: LokaraService, limiter: RateLimiter, settings: Settings):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args) -> None:  # noqa: A002
            return

        def _client_ip(self) -> str:
            forwarded = self.headers.get("X-Forwarded-For")
            if forwarded:
                return forwarded.split(",")[0].strip()
            return self.client_address[0] if self.client_address else "unknown"

        def _cors_origin(self) -> str | None:
            allowed = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
            if not allowed:
                return None
            if "*" in allowed:
                return "*"
            req_origin = self.headers.get("Origin")
            if req_origin and req_origin in allowed:
                return req_origin
            return allowed[0]

        def _send_cors_headers(self) -> None:
            origin = self._cors_origin()
            if origin:
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
                self.send_header("Access-Control-Max-Age", "3600")

        def _send_json(self, status: int, payload: dict, extra_headers: dict | None = None) -> None:
            body = json.dumps(payload).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self._send_cors_headers()
            if extra_headers:
                for k, v in extra_headers.items():
                    self.send_header(k, str(v))
            self.end_headers()
            self.wfile.write(body)

        def _send_bytes(self, status: int, data: bytes, content_type: str) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(data)

        def _read_body_and_file(self) -> tuple[dict, bytes | None]:
            ctype = self.headers.get("Content-Type", "")
            if ctype.lower().startswith("multipart/form-data"):
                length = int(self.headers.get("Content-Length", "0"))
                if length > settings.max_upload_bytes * 2:
                    raise ValidationError("Request payload too large")
                raw = self.rfile.read(length) if length > 0 else b""
                header_bytes = f"Content-Type: {ctype}\r\nMIME-Version: 1.0\r\n\r\n".encode("latin-1")
                msg = BytesParser(policy=email_policy).parsebytes(header_bytes + raw)
                if not msg.is_multipart():
                    raise ValidationError("Invalid multipart/form-data body")
                fields: dict = {}
                img_bytes: bytes | None = None
                for part in msg.iter_parts():
                    name = part.get_param("name", header="content-disposition")
                    if not name:
                        continue
                    payload = part.get_payload(decode=True) or b""
                    if part.get_filename() or name in ("image", "file", "photo"):
                        img_bytes = payload if payload else None
                    else:
                        val = payload.decode("utf-8", errors="replace")
                        if name in ("latitude", "longitude") and val.strip() != "":
                            try:
                                fields[name] = float(val)
                            except ValueError as exc:
                                raise ValidationError(f"Invalid {name} value") from exc
                        elif name == "is_public":
                            fields[name] = _parse_bool(val, True)
                        else:
                            fields[name] = val
                return fields, img_bytes
            body = self._read_json()
            return body, _extract_image_bytes(body)

        def _read_json(self) -> dict:
            length = int(self.headers.get("Content-Length", "0"))
            if length > settings.max_upload_bytes * 2:
                raise ValidationError("Request payload too large")
            raw = self.rfile.read(length) if length > 0 else b"{}"
            try:
                data = json.loads(raw.decode("utf-8"))
                if not isinstance(data, dict):
                    raise ValidationError("JSON body must be an object")
                return data
            except ValidationError:
                raise
            except Exception as exc:
                raise ValidationError("Invalid JSON request body") from exc

        def _bearer_token(self) -> str | None:
            auth = self.headers.get("Authorization", "")
            if auth.startswith("Bearer "):
                return auth[7:].strip()
            return None

        def _require_user(self) -> dict:
            return service.authenticate(self._bearer_token() or "")

        def _require_admin(self) -> dict:
            user = self._require_user()
            if user["role"] != "ADMIN":
                raise ForbiddenError("Admin role required")
            return user

        def _optional_user(self) -> dict | None:
            tok = self._bearer_token()
            if not tok:
                return None
            return service.authenticate(tok)

        def _check_rate(self, bucket: str, limit: int) -> None:
            key = f"{bucket}:{self._client_ip()}"
            allowed, retry_after = limiter.allow(key, limit, settings.rate_window_seconds)
            if not allowed:
                self._send_json(
                    429,
                    {"error": {"code": "RATE_LIMITED", "message": "Too many requests; try again later"}},
                    extra_headers={"Retry-After": retry_after},
                )
                raise _Handled()

        def _dispatch(self, method: str) -> None:
            parsed = urlparse(self.path)
            path = parsed.path.rstrip("/") or "/"
            qs = parse_qs(parsed.query)

            def q1(name: str, default: str | None = None) -> str | None:
                vals = qs.get(name)
                return vals[0] if vals else default

            # --- Health & Meta ---
            if method == "GET" and path == "/api/health":
                self._send_json(200, {"status": "ok", "service": "lokara-backend"})
                return

            if method == "GET" and path == "/api/meta":
                self._send_json(
                    200,
                    {
                        "regions": list(PALU_REGIONS),
                        "statuses": list(REPORT_STATUSES),
                        "priorities": list(PRIORITIES),
                    },
                )
                return

            if method == "GET" and path == "/api/categories":
                self._send_json(200, {"items": service.list_categories(active_only=True)})
                return

            # --- Auth & Profile (FR-01) ---
            if method == "POST" and path == "/api/auth/register":
                self._check_rate("auth", settings.auth_rate_limit)
                body = self._read_json()
                res = service.register(
                    body.get("name", ""),
                    body.get("email", ""),
                    body.get("password", ""),
                    body.get("phone"),
                )
                self._send_json(201, res)
                return

            if method == "POST" and path == "/api/auth/login":
                self._check_rate("auth", settings.auth_rate_limit)
                body = self._read_json()
                res = service.login(body.get("email", ""), body.get("password", ""))
                self._send_json(200, res)
                return

            if method == "POST" and path == "/api/auth/logout":
                tok = self._bearer_token()
                if tok:
                    service.logout(tok)
                self._send_json(200, {"ok": True})
                return

            if method == "POST" and path == "/api/auth/reset-password":
                self._check_rate("auth", settings.auth_rate_limit)
                body = self._read_json()
                res = service.reset_password(
                    email=body.get("email", ""),
                    confirm_name=body.get("confirm_name", ""),
                    new_password=body.get("new_password", ""),
                    confirm_password=body.get("confirm_password", ""),
                    confirm_phone=body.get("confirm_phone"),
                    confirm_identity=bool(body.get("confirm_identity", False)),
                )
                self._send_json(200, res)
                return

            if method == "GET" and path == "/api/auth/me":
                user = self._require_user()
                self._send_json(200, {"user": user})
                return

            if method == "PATCH" and path == "/api/auth/me":
                user = self._require_user()
                body = self._read_json()
                updated = service.update_profile(
                    user["id"],
                    name=body.get("name"),
                    phone=body.get("phone"),
                    current_password=body.get("current_password"),
                    new_password=body.get("new_password"),
                )
                self._send_json(200, {"user": updated})
                return

            # --- AI helper endpoint (FR-03) ---
            if method == "POST" and path == "/api/ai/analyze":
                self._require_user()
                _, img_bytes = self._read_body_and_file()
                if not img_bytes:
                    raise ValidationError("image_base64 or multipart image is required")
                res = service.ai_client.analyze_photo(img_bytes)
                self._send_json(200, res)
                return

            # --- Protected file download (NFR 12.2) ---
            m = re.fullmatch(r"/api/files/([^/]+)", path)
            if method == "GET" and m:
                key = m.group(1)
                user = self._optional_user()
                data, mime = service.read_authorized_file(key, user)
                self._send_bytes(200, data, mime)
                return

            # --- Public Map, Reports, Statistics (FR-04, FR-06, FR-11) ---
            if method == "GET" and path == "/api/map/reports":
                res = service.list_reports(
                    category_id=q1("category_id"),
                    status=q1("status"),
                    region=q1("region"),
                    q=q1("q"),
                    bbox=q1("bbox"),
                    near_lat=q1("near_lat"),
                    near_lng=q1("near_lng"),
                    radius_m=q1("radius_m"),
                    include_demo=_parse_bool(q1("include_demo"), True),
                    public_only=True,
                    require_coords=True,
                    limit=q1("limit", "100"),
                    offset=q1("offset", "0"),
                )
                self._send_json(200, res)
                return

            if method == "GET" and path == "/api/reports":
                res = service.list_reports(
                    category_id=q1("category_id"),
                    status=q1("status"),
                    region=q1("region"),
                    q=q1("q"),
                    bbox=q1("bbox"),
                    near_lat=q1("near_lat"),
                    near_lng=q1("near_lng"),
                    radius_m=q1("radius_m"),
                    include_demo=_parse_bool(q1("include_demo"), True),
                    public_only=True,
                    limit=q1("limit", "20"),
                    offset=q1("offset", "0"),
                )
                self._send_json(200, res)
                return

            if method == "POST" and path == "/api/reports":
                self._check_rate("report", settings.report_rate_limit)
                user = self._require_user()
                body, img_bytes = self._read_body_and_file()
                created = service.create_report(
                    user_id=user["id"],
                    title=body.get("title", ""),
                    description=body.get("description", ""),
                    category_id=body.get("category_id", ""),
                    region=body.get("region", ""),
                    public_location_label=body.get("public_location_label", ""),
                    latitude=body.get("latitude"),
                    longitude=body.get("longitude"),
                    visibility=body.get("visibility", "PUBLIC"),
                    image_bytes=img_bytes,
                )
                self._send_json(201, created)
                return

            m = re.fullmatch(r"/api/reports/([^/]+)", path)
            if method == "GET" and m:
                self._send_json(200, service.get_public_report(m.group(1)))
                return

            if method == "GET" and path == "/api/statistics":
                res = service.get_public_statistics(include_demo=_parse_bool(q1("include_demo"), False))
                self._send_json(200, res)
                return

            # --- Citizen Area (FR-05, FR-12) ---
            if method == "GET" and path == "/api/my/reports":
                user = self._require_user()
                res = service.list_reports(
                    user_id=user["id"],
                    status=q1("status"),
                    q=q1("q"),
                    public_only=False,
                    include_private=True,
                    include_demo=True,
                    limit=q1("limit", "20"),
                    offset=q1("offset", "0"),
                )
                self._send_json(200, res)
                return

            m = re.fullmatch(r"/api/my/reports/([^/]+)", path)
            if method == "GET" and m:
                user = self._require_user()
                self._send_json(200, service.get_my_report(user["id"], m.group(1)))
                return
            if method == "DELETE" and m:
                user = self._require_user()
                self._send_json(200, service.delete_my_report(user["id"], m.group(1)))
                return

            if method == "GET" and path == "/api/notifications":
                user = self._require_user()
                self._send_json(200, service.list_notifications(user["id"]))
                return

            if method == "POST" and path == "/api/notifications/read-all":
                user = self._require_user()
                self._send_json(200, service.mark_all_notifications_read(user["id"]))
                return

            m = re.fullmatch(r"/api/notifications/([^/]+)/read", path)
            if method == "POST" and m:
                user = self._require_user()
                self._send_json(200, service.mark_notification_read(user["id"], m.group(1)))
                return

            # --- Admin Area (FR-07, FR-08, FR-09, FR-10) ---
            if path.startswith("/api/admin"):
                admin = self._require_admin()

                if method == "GET" and path == "/api/admin/dashboard":
                    self._send_json(200, service.get_admin_dashboard())
                    return

                if method == "GET" and path == "/api/admin/statistics":
                    self._send_json(200, service.get_public_statistics(include_demo=True))
                    return

                if method == "GET" and path == "/api/admin/reports":
                    res = service.list_reports(
                        category_id=q1("category_id"),
                        status=q1("status"),
                        region=q1("region"),
                        q=q1("q"),
                        include_demo=_parse_bool(q1("include_demo"), True),
                        public_only=False,
                        include_private=True,
                        limit=q1("limit", "20"),
                        offset=q1("offset", "0"),
                    )
                    self._send_json(200, res)
                    return

                m = re.fullmatch(r"/api/admin/reports/([^/]+)", path)
                if m and method == "GET":
                    self._send_json(200, service.get_admin_report(m.group(1)))
                    return
                if m and method == "PATCH":
                    body = self._read_json()
                    updated = service.update_report_metadata(
                        m.group(1),
                        category_id=body.get("category_id"),
                        priority=body.get("priority"),
                        visibility=body.get("visibility"),
                        public_location_label=body.get("public_location_label"),
                    )
                    self._send_json(200, updated)
                    return

                m = re.fullmatch(r"/api/admin/reports/([^/]+)/status", path)
                if m and method == "PATCH":
                    body = self._read_json()
                    updated = service.change_report_status(
                        admin["id"],
                        m.group(1),
                        body.get("status", ""),
                        body.get("note", ""),
                        duplicate_of_report_id=body.get("duplicate_of_report_id"),
                    )
                    self._send_json(200, updated)
                    return

                m = re.fullmatch(r"/api/admin/reports/([^/]+)/follow-ups", path)
                if m and method == "POST":
                    body = self._read_json()
                    updated = service.add_follow_up(
                        admin["id"],
                        m.group(1),
                        responsible_party=body.get("responsible_party", ""),
                        coordination_status=body.get("coordination_status", ""),
                        description=body.get("description", ""),
                        evidence_reference=body.get("evidence_reference"),
                        confirmation_source=body.get("confirmation_source"),
                        is_public=bool(body.get("is_public", True)),
                    )
                    self._send_json(201, updated)
                    return

                m = re.fullmatch(r"/api/admin/reports/([^/]+)/images", path)
                if m and method == "POST":
                    body, img_bytes = self._read_body_and_file()
                    if not img_bytes:
                        raise ValidationError("image_base64 or multipart image is required")
                    img = service.upload_report_image(
                        m.group(1),
                        img_bytes,
                        image_type=body.get("image_type", "PROGRESS"),
                        moderation_status=body.get("moderation_status", "PENDING"),
                    )
                    self._send_json(201, img)
                    return

                m = re.fullmatch(r"/api/admin/images/([^/]+)", path)
                if m and method == "PATCH":
                    body = self._read_json()
                    res = service.moderate_image(m.group(1), body.get("moderation_status", ""))
                    self._send_json(200, res)
                    return

                if method == "GET" and path == "/api/admin/categories":
                    self._send_json(200, {"items": service.list_categories(active_only=False)})
                    return

                if method == "POST" and path == "/api/admin/categories":
                    body = self._read_json()
                    cat = service.create_category(
                        body.get("name", ""),
                        body.get("description", ""),
                        bool(body.get("is_ai_supported", False)),
                    )
                    self._send_json(201, cat)
                    return

                m = re.fullmatch(r"/api/admin/categories/([^/]+)", path)
                if m and method == "PATCH":
                    body = self._read_json()
                    self._send_json(200, service.update_category(m.group(1), **body))
                    return

                if method == "GET" and path == "/api/admin/settings":
                    self._send_json(200, service.get_settings())
                    return

                if method == "PATCH" and path == "/api/admin/settings":
                    body = self._read_json()
                    self._send_json(200, service.update_settings(body))
                    return

                if method == "POST" and path == "/api/admin/maintenance/retention":
                    body = self._read_json()
                    days = body.get("retention_days")
                    self._send_json(200, service.run_retention_cleanup(int(days) if days is not None else None))
                    return

            self._send_json(404, {"error": {"code": "NOT_FOUND", "message": "Endpoint not found"}})

        def _handle(self, method: str) -> None:
            try:
                self._dispatch(method)
            except _Handled:
                return
            except AppError as exc:
                self._send_json(exc.status_code, {"error": {"code": exc.code, "message": exc.message}})
            except Exception as exc:
                self._send_json(500, {"error": {"code": "INTERNAL_ERROR", "message": str(exc)}})

        def do_GET(self) -> None:  # noqa: N802
            self._handle("GET")

        def do_POST(self) -> None:  # noqa: N802
            self._handle("POST")

        def do_PATCH(self) -> None:  # noqa: N802
            self._handle("PATCH")

        def do_DELETE(self) -> None:  # noqa: N802
            self._handle("DELETE")

        def do_OPTIONS(self) -> None:  # noqa: N802
            self.send_response(204)
            self._send_cors_headers()
            self.send_header("Content-Length", "0")
            self.end_headers()

    return Handler


class _Handled(Exception):
    pass


def create_app_server(settings: Settings | None = None, ai_client: AIClient | None = None):
    settings = settings or Settings()
    settings.ensure_dirs()
    conn = create_connection(settings.effective_dsn())
    init_db(conn, enable_postgis=settings.enable_postgis)
    demo_pw = os.getenv("LOKARA_DEMO_PASSWORD", "LokaraDemo2026!")
    ensure_user(conn, "Juri Lomba (Demo)", "juri@lokara.id", demo_pw, "CITIZEN")
    ensure_user(conn, "Admin Juri (Demo)", "adminjuri@lokara.id", demo_pw, "ADMIN")
    service = LokaraService(conn, settings, ai_client=ai_client)
    limiter = PersistentRateLimiter(conn, redis_client=service.cache)
    handler = make_handler(service, limiter, settings)
    server = ThreadingHTTPServer((settings.host, settings.port), handler)
    return server, service, conn


if __name__ == "__main__":
    cfg = Settings()
    srv, _, _ = create_app_server(cfg)
    print(f"Lokara backend listening on http://{cfg.host}:{cfg.port}")
    srv.serve_forever()
