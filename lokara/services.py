"""Core domain services implementing PRD FR-01 through FR-12 and NFR privacy/security rules."""

from datetime import datetime, timedelta, timezone
import hashlib
import json
import math
from pathlib import Path
import re
import sqlite3
import time
import uuid

from ai_service.analyzer import haversine_meters
from lokara.ai_client import AIClient
from lokara.cache import create_redis_client
from lokara.config import Settings
from lokara.constants import (
    PALU_REGIONS,
    IMAGE_TYPES,
    MODERATION_STATUSES,
    PRIORITIES,
    REPORT_STATUSES,
    VISIBILITIES,
)
from lokara.db import utc_now_iso
from lokara.security import create_access_token, decode_access_token, hash_password, verify_password
from lokara.storage import create_object_storage, validate_and_store_image

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class AppError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


class ValidationError(AppError):
    def __init__(self, message: str) -> None:
        super().__init__(400, "VALIDATION_ERROR", message)


class UnauthorizedError(AppError):
    def __init__(self, message: str = "Authentication required") -> None:
        super().__init__(401, "UNAUTHORIZED", message)


class ForbiddenError(AppError):
    def __init__(self, message: str = "Forbidden") -> None:
        super().__init__(403, "FORBIDDEN", message)


class NotFoundError(AppError):
    def __init__(self, message: str = "Resource not found") -> None:
        super().__init__(404, "NOT_FOUND", message)


class ConflictError(AppError):
    def __init__(self, message: str) -> None:
        super().__init__(409, "CONFLICT", message)


def _user_dict(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "role": row["role"],
        "phone": row["phone"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _generalize_coord(val: float | None, generalized: bool) -> float | None:
    if val is None:
        return None
    return round(val, 2) if generalized else round(val, 6)


class LokaraService:
    def __init__(self, conn, settings: Settings, ai_client: AIClient | None = None, storage=None, cache=None) -> None:
        self.conn = conn
        self.settings = settings
        self.ai_client = ai_client or AIClient(
            settings.ai_service_url,
            settings.ai_timeout_seconds,
            api_key=settings.ai_api_key,
        )
        self.storage = storage or create_object_storage(settings)
        self.cache = cache if cache is not None else create_redis_client(settings)

    def _reports_cache_version(self) -> int:
        if self.cache is None:
            return 0
        val = self.cache.get_json("lokara:v:reports")
        return int(val) if isinstance(val, int) else 0

    def _bump_reports_cache(self) -> None:
        if self.cache is not None:
            self.cache.incr("lokara:v:reports")

    def _invalidate_categories_cache(self) -> None:
        if self.cache is not None:
            self.cache.delete("lokara:categories:active", "lokara:categories:all")

    def _cache_user(self, user_dict: dict) -> None:
        if self.cache is not None and user_dict.get("id"):
            self.cache.set_json(f"lokara:user:{user_dict['id']}", user_dict, ttl_seconds=180)

    def _invalidate_user_cache(self, user_id: str) -> None:
        if self.cache is not None and user_id:
            self.cache.delete(f"lokara:user:{user_id}")

    # --- Auth & Profile (FR-01) ---

    def register(self, name: str, email: str, password: str, phone: str | None = None) -> dict:
        name = (name or "").strip()
        email = (email or "").strip().lower()
        phone = phone.strip() if isinstance(phone, str) and phone.strip() else None

        if len(name) < 2 or len(name) > 100:
            raise ValidationError("Name must be between 2 and 100 characters")
        if not EMAIL_RE.match(email):
            raise ValidationError("Invalid email format")
        if not password or len(password) < 8:
            raise ValidationError("Password must be at least 8 characters")

        existing = self.conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        if existing:
            raise ConflictError("Email already registered")

        user_id = str(uuid.uuid4())
        now = utc_now_iso()
        # Public registration always creates CITIZEN role
        self.conn.execute(
            """
            INSERT INTO users (id, name, email, password_hash, role, phone, created_at, updated_at)
            VALUES (?, ?, ?, ?, 'CITIZEN', ?, ?, ?)
            """,
            (user_id, name, email, hash_password(password), phone, now, now),
        )
        self.conn.commit()
        user = self.conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        user_dict = _user_dict(user)
        self._cache_user(user_dict)
        token = create_access_token(user_id, "CITIZEN", self.settings.jwt_secret, self.settings.jwt_exp_seconds)
        return {"token": token, "user": user_dict}

    def login(self, email: str, password: str) -> dict:
        email = (email or "").strip().lower()
        row = self.conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if not row or not verify_password(password or "", row["password_hash"]):
            raise UnauthorizedError("Invalid email or password")
        user_dict = _user_dict(row)
        self._cache_user(user_dict)
        token = create_access_token(row["id"], row["role"], self.settings.jwt_secret, self.settings.jwt_exp_seconds)
        return {"token": token, "user": user_dict}

    def logout(self, token: str) -> None:
        try:
            payload = decode_access_token(token, self.settings.jwt_secret)
        except Exception as exc:
            raise UnauthorizedError("Invalid token") from exc
        jti = payload.get("jti")
        exp = int(payload.get("exp", 0))
        if jti:
            self.conn.execute(
                "INSERT INTO revoked_tokens (jti, expires_at) VALUES (?, ?) ON CONFLICT DO NOTHING",
                (jti, exp),
            )
            self.conn.commit()
            ttl = exp - int(time.time())
            if self.cache is not None and ttl > 0:
                self.cache.set_flag(f"lokara:revoked:{jti}", ttl)

    def authenticate(self, token: str) -> dict:
        if not token:
            raise UnauthorizedError("Missing authorization token")
        try:
            payload = decode_access_token(token, self.settings.jwt_secret)
        except Exception as exc:
            raise UnauthorizedError("Invalid or expired token") from exc
        jti = payload.get("jti")
        uid = payload.get("sub")
        revoked_cached: bool | None = None
        cached_user: dict | None = None
        if self.cache is not None:
            revoked_cached, cached_user = self.cache.get_auth_state(
                f"lokara:revoked:{jti}" if jti else None,
                f"lokara:user:{uid}" if uid else None,
            )
        if revoked_cached is True:
            raise UnauthorizedError("Token has been revoked")
        if revoked_cached is None and jti:
            revoked = self.conn.execute("SELECT 1 FROM revoked_tokens WHERE jti = ?", (jti,)).fetchone()
            if revoked:
                raise UnauthorizedError("Token has been revoked")
        if isinstance(cached_user, dict) and cached_user.get("id") == uid:
            return cached_user
        user = self.conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        if not user:
            raise UnauthorizedError("User no longer exists")
        user_dict = _user_dict(user)
        self._cache_user(user_dict)
        return user_dict

    def update_profile(
        self,
        user_id: str,
        name: str | None = None,
        phone: str | None = None,
        current_password: str | None = None,
        new_password: str | None = None,
    ) -> dict:
        row = self.conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not row:
            raise NotFoundError("User not found")

        updates = {}
        if name is not None:
            clean = name.strip()
            if len(clean) < 2 or len(clean) > 100:
                raise ValidationError("Name must be between 2 and 100 characters")
            updates["name"] = clean
        if phone is not None:
            updates["phone"] = phone.strip() or None
        if new_password is not None:
            if not current_password or not verify_password(current_password, row["password_hash"]):
                raise ValidationError("Current password is incorrect")
            if len(new_password) < 8:
                raise ValidationError("New password must be at least 8 characters")
            updates["password_hash"] = hash_password(new_password)

        if updates:
            updates["updated_at"] = utc_now_iso()
            set_clause = ", ".join(f"{k} = ?" for k in updates)
            self.conn.execute(f"UPDATE users SET {set_clause} WHERE id = ?", (*updates.values(), user_id))
            self.conn.commit()

        updated = self.conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        user_dict = _user_dict(updated)
        if updates:
            self._cache_user(user_dict)
        return user_dict

    def reset_password(
        self,
        email: str,
        confirm_name: str,
        new_password: str,
        confirm_password: str,
        confirm_phone: str | None = None,
        confirm_identity: bool = False,
    ) -> dict:
        if not confirm_identity:
            raise ValidationError("Centang konfirmasi kesadaran penggantian kata sandi terlebih dahulu")
        if not new_password or len(new_password) < 8:
            raise ValidationError("Kata sandi baru minimal 8 karakter")
        if new_password != confirm_password:
            raise ValidationError("Konfirmasi kata sandi baru tidak cocok")

        clean_email = (email or "").strip().lower()
        clean_name = (confirm_name or "").strip().lower()
        if not clean_email or not clean_name:
            raise ValidationError("Email dan nama lengkap wajib diisi ulang untuk konfirmasi")

        row = self.conn.execute("SELECT * FROM users WHERE email = ?", (clean_email,)).fetchone()
        stored_name = (row["name"] or "").strip().lower() if row else ""
        if not row or stored_name != clean_name:
            raise UnauthorizedError("Konfirmasi identitas akun tidak cocok")

        stored_phone = (row["phone"] or "").strip()
        if stored_phone and (confirm_phone or "").strip() != stored_phone:
            raise UnauthorizedError("Konfirmasi identitas akun tidak cocok")

        now = utc_now_iso()
        self.conn.execute(
            "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
            (hash_password(new_password), now, row["id"]),
        )
        self.conn.commit()
        self._invalidate_user_cache(row["id"])
        return {"ok": True}

    # --- Categories ---

    def list_categories(self, active_only: bool = True) -> list[dict]:
        cache_key = f"lokara:categories:{'active' if active_only else 'all'}"
        if self.cache is not None:
            cached = self.cache.get_json(cache_key)
            if isinstance(cached, list):
                return cached

        sql = "SELECT * FROM categories"
        if active_only:
            sql += " WHERE is_active = 1"
        sql += " ORDER BY created_at ASC, name ASC"
        rows = self.conn.execute(sql).fetchall()
        items = [
            {
                "id": r["id"],
                "slug": r["slug"],
                "name": r["name"],
                "description": r["description"],
                "is_ai_supported": bool(r["is_ai_supported"]),
                "is_active": bool(r["is_active"]),
            }
            for r in rows
        ]
        if self.cache is not None:
            self.cache.set_json(cache_key, items, ttl_seconds=300)
        return items

    def create_category(self, name: str, description: str, is_ai_supported: bool = False) -> dict:
        name = (name or "").strip()
        description = (description or "").strip()
        if len(name) < 3:
            raise ValidationError("Category name must be at least 3 characters")
        slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
        if self.conn.execute("SELECT 1 FROM categories WHERE slug = ? OR name = ?", (slug, name)).fetchone():
            raise ConflictError("Category already exists")
        cat_id = str(uuid.uuid4())
        now = utc_now_iso()
        self.conn.execute(
            """
            INSERT INTO categories (id, slug, name, description, is_ai_supported, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, 1, ?)
            """,
            (cat_id, slug, name, description, 1 if is_ai_supported else 0, now),
        )
        self.conn.commit()
        self._invalidate_categories_cache()
        return self.get_category(cat_id)

    def update_category(self, category_id: str, **fields) -> dict:
        self.get_category(category_id)
        allowed = {}
        if "name" in fields and fields["name"] is not None:
            n = fields["name"].strip()
            if len(n) < 3:
                raise ValidationError("Category name must be at least 3 characters")
            allowed["name"] = n
        if "description" in fields and fields["description"] is not None:
            allowed["description"] = fields["description"].strip()
        if "is_ai_supported" in fields and fields["is_ai_supported"] is not None:
            allowed["is_ai_supported"] = 1 if fields["is_ai_supported"] else 0
        if "is_active" in fields and fields["is_active"] is not None:
            allowed["is_active"] = 1 if fields["is_active"] else 0
        if allowed:
            clause = ", ".join(f"{k} = ?" for k in allowed)
            self.conn.execute(f"UPDATE categories SET {clause} WHERE id = ?", (*allowed.values(), category_id))
            self.conn.commit()
            self._invalidate_categories_cache()
        return self.get_category(category_id)

    def get_category(self, category_id: str) -> dict:
        r = self.conn.execute("SELECT * FROM categories WHERE id = ?", (category_id,)).fetchone()
        if not r:
            raise NotFoundError("Category not found")
        return {
            "id": r["id"],
            "slug": r["slug"],
            "name": r["name"],
            "description": r["description"],
            "is_ai_supported": bool(r["is_ai_supported"]),
            "is_active": bool(r["is_active"]),
        }

    # --- Reports (FR-02, FR-03, FR-04, FR-05, FR-06) ---

    def _generate_report_code(self, created_at_iso: str) -> str:
        day = created_at_iso[:10].replace("-", "")
        short = uuid.uuid4().hex[:6].upper()
        return f"LKR-{day}-{short}"

    def _create_notification(self, user_id: str, report_id: str | None, ntype: str, title: str, message: str) -> None:
        self.conn.execute(
            """
            INSERT INTO notifications (id, user_id, report_id, type, title, message, is_read, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 0, ?)
            """,
            (str(uuid.uuid4()), user_id, report_id, ntype, title, message, utc_now_iso()),
        )

    def _fetch_recent_candidates_source(self) -> list[dict]:
        rows = self.conn.execute(
            """
            SELECT r.id, r.report_code, r.title, r.description, r.category_id, r.status,
                   r.latitude, r.longitude, r.created_at,
                   (SELECT phash FROM report_images ri WHERE ri.report_id = r.id ORDER BY ri.created_at ASC LIMIT 1) AS phash
            FROM reports r
            WHERE r.status NOT IN ('DITOLAK', 'DUPLIKAT')
            ORDER BY r.created_at DESC
            LIMIT 200
            """
        ).fetchall()
        return [dict(r) for r in rows]

    def create_report(
        self,
        user_id: str,
        title: str,
        description: str,
        category_id: str,
        region: str,
        public_location_label: str,
        latitude: float | None = None,
        longitude: float | None = None,
        visibility: str = "PUBLIC",
        image_bytes: bytes | None = None,
        is_demo: bool = False,
    ) -> dict:
        title = (title or "").strip()
        description = (description or "").strip()
        public_location_label = (public_location_label or "").strip()
        region = (region or "").strip()

        if len(title) < 5 or len(title) > 150:
            raise ValidationError("Title must be between 5 and 150 characters")
        if len(description) < 10 or len(description) > 2000:
            raise ValidationError("Description must be between 10 and 2000 characters")
        if region not in PALU_REGIONS:
            raise ValidationError(f"Region must be one of Kota Palu areas: {', '.join(PALU_REGIONS)}")
        if len(public_location_label) < 3 or len(public_location_label) > 200:
            raise ValidationError("public_location_label must be between 3 and 200 characters")
        if visibility not in VISIBILITIES:
            raise ValidationError(f"Invalid visibility; allowed: {', '.join(VISIBILITIES)}")

        if (latitude is None) != (longitude is None):
            raise ValidationError("Both latitude and longitude must be provided together")
        if latitude is not None:
            if not (-90.0 <= float(latitude) <= 90.0) or not (-180.0 <= float(longitude) <= 180.0):
                raise ValidationError("Invalid latitude or longitude range")
            latitude = float(latitude)
            longitude = float(longitude)

        cat = self.conn.execute(
            "SELECT * FROM categories WHERE (id = ? OR slug = ?) AND is_active = 1",
            (category_id, category_id),
        ).fetchone()
        if not cat:
            raise ValidationError("Selected category does not exist or is inactive")

        stored_img = None
        if image_bytes is not None:
            try:
                stored_img = validate_and_store_image(
                    image_bytes,
                    self.settings.upload_dir,
                    self.settings.max_upload_bytes,
                    storage=self.storage,
                )
            except ValueError as exc:
                raise ValidationError(str(exc)) from exc

        now = utc_now_iso()
        report_id = str(uuid.uuid4())
        report_code = self._generate_report_code(now)

        # Run AI analysis & duplicate detection gracefully (never block report creation)
        ai_enabled = self._get_setting("ai_enabled", "true") == "true"
        self.ai_client.enabled = ai_enabled
        ai_result = self.ai_client.analyze_photo(stored_img.processed_bytes if stored_img else None)
        dup_candidates = self.ai_client.detect_duplicates(
            {
                "id": report_id,
                "title": title,
                "description": description,
                "category_id": cat["id"],
                "latitude": latitude,
                "longitude": longitude,
                "created_at": now,
                "phash": stored_img.phash if stored_img else None,
            },
            self._fetch_recent_candidates_source(),
        )

        self.conn.execute(
            """
            INSERT INTO reports (
                id, report_code, user_id, title, description, category_id, status, priority,
                latitude, longitude, region, public_location_label, visibility, is_demo, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, 'MENUNGGU_VERIFIKASI', NULL, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                report_id,
                report_code,
                user_id,
                title,
                description,
                cat["id"],
                latitude,
                longitude,
                region,
                public_location_label,
                visibility,
                1 if is_demo else 0,
                now,
                now,
            ),
        )

        if stored_img:
            auto_approve = self._get_setting("auto_approve_initial_images", "false") == "true"
            mod_status = "APPROVED" if auto_approve else "PENDING"
            self.conn.execute(
                """
                INSERT INTO report_images (
                    id, report_id, storage_key, image_type, moderation_status,
                    mime_type, size_bytes, sha256, phash, created_at
                )
                VALUES (?, ?, ?, 'INITIAL', ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    report_id,
                    stored_img.storage_key,
                    mod_status,
                    stored_img.mime_type,
                    stored_img.size_bytes,
                    stored_img.sha256,
                    stored_img.phash,
                    now,
                ),
            )

        self.conn.execute(
            """
            INSERT INTO report_status_history (id, report_id, actor_user_id, old_status, new_status, note, created_at)
            VALUES (?, ?, ?, NULL, 'MENUNGGU_VERIFIKASI', ?, ?)
            """,
            (str(uuid.uuid4()), report_id, user_id, "Laporan diterima oleh sistem.", now),
        )

        self.conn.execute(
            """
            INSERT INTO ai_analyses (
                id, report_id, suggested_category, confidence, image_quality_result,
                duplicate_candidate, model_version, status, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(uuid.uuid4()),
                report_id,
                ai_result.get("suggested_category"),
                ai_result.get("confidence"),
                json.dumps(ai_result.get("image_quality_result") or {}),
                json.dumps(dup_candidates),
                ai_result.get("model_version", "unknown"),
                ai_result.get("status", "UNKNOWN"),
                now,
            ),
        )

        self._create_notification(
            user_id,
            report_id,
            "REPORT_SUBMITTED",
            f"Laporan {report_code} terkirim",
            f"Laporan '{title}' telah diterima dan menunggu verifikasi admin.",
        )
        self.conn.commit()
        self._bump_reports_cache()
        return self.get_my_report(user_id, report_id)

    def _serialize_report_summary(self, row: sqlite3.Row, include_private: bool = False) -> dict:
        generalized = row["visibility"] == "GENERALIZED" and not include_private
        keys = set(row.keys())
        thumb_key = row["thumbnail_key"] if "thumbnail_key" in keys else None
        data = {
            "id": row["id"],
            "report_code": row["report_code"],
            "title": row["title"],
            "description": row["description"] if "description" in keys else None,
            "category_id": row["category_id"],
            "category_name": row["category_name"],
            "status": row["status"],
            "priority": row["priority"],
            "latitude": _generalize_coord(row["latitude"], generalized),
            "longitude": _generalize_coord(row["longitude"], generalized),
            "location_generalized": generalized,
            "region": row["region"],
            "public_location_label": row["public_location_label"],
            "visibility": row["visibility"],
            "is_demo": bool(row["is_demo"]),
            "thumbnail_url": f"/api/files/{thumb_key}" if thumb_key else None,
            "history_count": int(row["history_count"]) if "history_count" in keys and row["history_count"] is not None else 0,
            "responsible_party": row["responsible_party"] if "responsible_party" in keys else None,
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }
        if include_private:
            data["user_id"] = row["user_id"]
            if "reporter_name" in keys:
                data["reporter"] = {"id": row["user_id"], "name": row["reporter_name"], "email": row["reporter_email"]}
        return data

    def _parse_geo_bounds(
        self,
        bbox: str | None,
        near_lat: float | str | None,
        near_lng: float | str | None,
        radius_m: float | str | None,
    ) -> tuple[tuple[float, float, float, float] | None, tuple[float, float, float] | None]:
        bounds = None
        proximity = None
        if bbox:
            try:
                parts = [float(x.strip()) for x in bbox.split(",")]
                if len(parts) != 4:
                    raise ValueError
                min_lat, min_lng, max_lat, max_lng = parts
                if min_lat > max_lat or min_lng > max_lng:
                    raise ValueError
                bounds = (min_lat, min_lng, max_lat, max_lng)
            except ValueError as exc:
                raise ValidationError("bbox must be 'min_lat,min_lng,max_lat,max_lng'") from exc

        if any(v is not None for v in (near_lat, near_lng, radius_m)):
            if near_lat is None or near_lng is None:
                raise ValidationError("near_lat and near_lng are required together")
            try:
                lat = float(near_lat)
                lng = float(near_lng)
                rad = float(radius_m) if radius_m is not None else 2000.0
            except (TypeError, ValueError) as exc:
                raise ValidationError("Invalid near_lat, near_lng, or radius_m") from exc
            if not (-90.0 <= lat <= 90.0) or not (-180.0 <= lng <= 180.0) or not (1.0 <= rad <= 50000.0):
                raise ValidationError("Invalid proximity coordinates or radius_m (1..50000)")
            dlat = rad / 111000.0
            dlng = rad / (111000.0 * max(0.1, math.cos(math.radians(lat))))
            p_bounds = (lat - dlat, lng - dlng, lat + dlat, lng + dlng)
            if bounds:
                bounds = (
                    max(bounds[0], p_bounds[0]),
                    max(bounds[1], p_bounds[1]),
                    min(bounds[2], p_bounds[2]),
                    min(bounds[3], p_bounds[3]),
                )
            else:
                bounds = p_bounds
            proximity = (lat, lng, rad)
        return bounds, proximity

    def _build_report_filter_sql(
        self,
        category_id: str | None = None,
        status: str | None = None,
        region: str | None = None,
        q: str | None = None,
        include_demo: bool = True,
        public_only: bool = True,
        require_coords: bool = False,
        user_id: str | None = None,
        bounds: tuple[float, float, float, float] | None = None,
    ) -> tuple[str, list]:
        clauses = []
        params: list = []
        if public_only:
            clauses.append("r.visibility != 'RESTRICTED'")
        if require_coords or bounds is not None:
            clauses.append("r.latitude IS NOT NULL AND r.longitude IS NOT NULL")
        if bounds is not None:
            clauses.append("r.latitude BETWEEN ? AND ? AND r.longitude BETWEEN ? AND ?")
            params.extend([bounds[0], bounds[2], bounds[1], bounds[3]])
        if not include_demo:
            clauses.append("r.is_demo = 0")
        if user_id:
            clauses.append("r.user_id = ?")
            params.append(user_id)
        if category_id:
            clauses.append("(r.category_id = ? OR c.slug = ?)")
            params.extend([category_id, category_id])
        if status:
            clauses.append("r.status = ?")
            params.append(status)
        if region:
            clauses.append("r.region = ?")
            params.append(region)
        if q:
            like = f"%{q.strip()}%"
            clauses.append("(r.title LIKE ? OR r.report_code LIKE ? OR r.public_location_label LIKE ?)")
            params.extend([like, like, like])
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        return where, params

    def list_reports(self, **kwargs) -> dict:
        cache_key = None
        if (
            self.cache is not None
            and kwargs.get("public_only", False)
            and not kwargs.get("include_private", False)
            and not kwargs.get("user_id")
        ):
            digest = hashlib.sha1(json.dumps(kwargs, sort_keys=True, default=str).encode("utf-8")).hexdigest()[:16]
            cache_key = f"lokara:reports:v{self._reports_cache_version()}:{digest}"
            cached = self.cache.get_json(cache_key)
            if isinstance(cached, dict):
                return cached

        limit = min(100, max(1, int(kwargs.pop("limit", 20))))
        offset = max(0, int(kwargs.pop("offset", 0)))
        include_private = bool(kwargs.pop("include_private", False))
        bounds, proximity = self._parse_geo_bounds(
            kwargs.pop("bbox", None),
            kwargs.pop("near_lat", None),
            kwargs.pop("near_lng", None),
            kwargs.pop("radius_m", None),
        )
        where, params = self._build_report_filter_sql(bounds=bounds, **kwargs)

        extra_cols = ", u.name AS reporter_name, u.email AS reporter_email" if include_private else ""
        extra_join = "JOIN users u ON u.id = r.user_id" if include_private else ""
        img_filter = "" if include_private else "AND ri.moderation_status = 'APPROVED'"
        fu_filter = "" if include_private else "AND fu.is_public = 1"
        summary_subqueries = f"""
            , (
                SELECT ri.storage_key FROM report_images ri
                WHERE ri.report_id = r.id {img_filter}
                ORDER BY CASE WHEN ri.image_type = 'INITIAL' THEN 0 ELSE 1 END, ri.created_at ASC
                LIMIT 1
            ) AS thumbnail_key
            , (SELECT COUNT(*) FROM report_status_history h WHERE h.report_id = r.id) AS history_count
            , (
                SELECT fu.responsible_party FROM follow_ups fu
                WHERE fu.report_id = r.id {fu_filter}
                ORDER BY fu.created_at DESC
                LIMIT 1
            ) AS responsible_party
        """

        if proximity is not None:
            # Exact Haversine refinement after SQL bounding-box prefilter (respecting generalized coords)
            rows = self.conn.execute(
                f"""
                SELECT r.*, c.name AS category_name {summary_subqueries} {extra_cols}
                FROM reports r
                JOIN categories c ON c.id = r.category_id
                {extra_join}
                {where}
                ORDER BY r.created_at DESC
                """,
                params,
            ).fetchall()
            lat0, lng0, rad = proximity
            matched = []
            for r in rows:
                item = self._serialize_report_summary(r, include_private=include_private)
                dist = haversine_meters(lat0, lng0, item["latitude"], item["longitude"])
                if dist <= rad:
                    item["distance_meters"] = round(dist, 1)
                    matched.append(item)
            matched.sort(key=lambda x: x["distance_meters"])
            result = {
                "total": len(matched),
                "limit": limit,
                "offset": offset,
                "items": matched[offset : offset + limit],
            }
            if cache_key is not None:
                self.cache.set_json(cache_key, result, ttl_seconds=30)
            return result

        total = self.conn.execute(
            f"SELECT COUNT(*) AS cnt FROM reports r JOIN categories c ON c.id = r.category_id {where}",
            params,
        ).fetchone()["cnt"]

        rows = self.conn.execute(
            f"""
            SELECT r.*, c.name AS category_name {summary_subqueries} {extra_cols}
            FROM reports r
            JOIN categories c ON c.id = r.category_id
            {extra_join}
            {where}
            ORDER BY r.created_at DESC
            LIMIT ? OFFSET ?
            """,
            (*params, limit, offset),
        ).fetchall()

        result = {
            "total": total,
            "limit": limit,
            "offset": offset,
            "items": [self._serialize_report_summary(r, include_private=include_private) for r in rows],
        }
        if cache_key is not None:
            self.cache.set_json(cache_key, result, ttl_seconds=30)
        return result

    def _load_report_detail(self, id_or_code: str, include_private: bool = False) -> dict:
        row = self.conn.execute(
            """
            SELECT r.*, c.name AS category_name, u.name AS reporter_name, u.email AS reporter_email
            FROM reports r
            JOIN categories c ON c.id = r.category_id
            JOIN users u ON u.id = r.user_id
            WHERE r.id = ? OR r.report_code = ?
            """,
            (id_or_code, id_or_code),
        ).fetchone()
        if not row:
            raise NotFoundError("Report not found")
        if not include_private and row["visibility"] == "RESTRICTED":
            raise NotFoundError("Report not found")

        detail = self._serialize_report_summary(row, include_private=include_private)
        detail["description"] = row["description"]
        detail["duplicate_of_report_id"] = row["duplicate_of_report_id"]

        img_sql = "SELECT * FROM report_images WHERE report_id = ?"
        if not include_private:
            img_sql += " AND moderation_status = 'APPROVED'"
        img_sql += " ORDER BY created_at ASC"
        imgs = self.conn.execute(img_sql, (row["id"],)).fetchall()
        detail["images"] = [
            {
                "id": img["id"],
                "storage_key": img["storage_key"],
                "url": f"/api/files/{img['storage_key']}",
                "image_type": img["image_type"],
                "moderation_status": img["moderation_status"],
                "mime_type": img["mime_type"],
                "size_bytes": img["size_bytes"],
                "created_at": img["created_at"],
            }
            for img in imgs
        ]

        hist = self.conn.execute(
            """
            SELECT h.*, u.role AS actor_role
            FROM report_status_history h
            JOIN users u ON u.id = h.actor_user_id
            WHERE h.report_id = ?
            ORDER BY h.created_at ASC
            """,
            (row["id"],),
        ).fetchall()
        detail["status_history"] = [
            {
                "id": h["id"],
                "old_status": h["old_status"],
                "new_status": h["new_status"],
                "note": h["note"],
                "actor_role": h["actor_role"],
                "created_at": h["created_at"],
            }
            for h in hist
        ]

        fu_sql = "SELECT * FROM follow_ups WHERE report_id = ?"
        if not include_private:
            fu_sql += " AND is_public = 1"
        fu_sql += " ORDER BY created_at ASC"
        followups = self.conn.execute(fu_sql, (row["id"],)).fetchall()
        detail["follow_ups"] = [
            {
                "id": f["id"],
                "responsible_party": f["responsible_party"],
                "coordination_status": f["coordination_status"],
                "description": f["description"],
                "evidence_reference": f["evidence_reference"],
                "confirmation_source": f["confirmation_source"],
                "is_public": bool(f["is_public"]),
                "created_at": f["created_at"],
            }
            for f in followups
        ]

        if include_private:
            ai = self.conn.execute(
                "SELECT * FROM ai_analyses WHERE report_id = ? ORDER BY created_at DESC LIMIT 1",
                (row["id"],),
            ).fetchone()
            detail["ai_analysis"] = (
                {
                    "suggested_category": ai["suggested_category"],
                    "confidence": ai["confidence"],
                    "image_quality_result": json.loads(ai["image_quality_result"]),
                    "duplicate_candidates": json.loads(ai["duplicate_candidate"] or "[]"),
                    "model_version": ai["model_version"],
                    "status": ai["status"],
                    "created_at": ai["created_at"],
                }
                if ai
                else None
            )

        return detail

    def get_public_report(self, id_or_code: str) -> dict:
        return self._load_report_detail(id_or_code, include_private=False)

    def get_my_report(self, user_id: str, id_or_code: str) -> dict:
        detail = self._load_report_detail(id_or_code, include_private=True)
        if detail["user_id"] != user_id:
            raise ForbiddenError("You can only view your own private report details")
        return detail

    # --- Admin Report Management (FR-07, FR-08, FR-09, FR-10) ---

    def get_admin_report(self, report_id: str) -> dict:
        return self._load_report_detail(report_id, include_private=True)

    def update_report_metadata(
        self,
        report_id: str,
        category_id: str | None = None,
        priority: str | None = None,
        visibility: str | None = None,
        public_location_label: str | None = None,
    ) -> dict:
        existing = self.conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
        if not existing:
            raise NotFoundError("Report not found")

        updates = {}
        if category_id is not None:
            cat = self.conn.execute("SELECT id FROM categories WHERE id = ? OR slug = ?", (category_id, category_id)).fetchone()
            if not cat:
                raise ValidationError("Category not found")
            updates["category_id"] = cat["id"]
        if priority is not None:
            if priority not in PRIORITIES:
                raise ValidationError(f"Priority must be one of: {', '.join(PRIORITIES)}")
            updates["priority"] = priority
        if visibility is not None:
            if visibility not in VISIBILITIES:
                raise ValidationError(f"Visibility must be one of: {', '.join(VISIBILITIES)}")
            updates["visibility"] = visibility
        if public_location_label is not None:
            lbl = public_location_label.strip()
            if len(lbl) < 3 or len(lbl) > 200:
                raise ValidationError("public_location_label must be between 3 and 200 characters")
            updates["public_location_label"] = lbl

        if updates:
            updates["updated_at"] = utc_now_iso()
            clause = ", ".join(f"{k} = ?" for k in updates)
            self.conn.execute(f"UPDATE reports SET {clause} WHERE id = ?", (*updates.values(), report_id))
            self.conn.commit()
            self._bump_reports_cache()
        return self.get_admin_report(report_id)

    def change_report_status(
        self,
        admin_user_id: str,
        report_id: str,
        new_status: str,
        note: str,
        duplicate_of_report_id: str | None = None,
    ) -> dict:
        if new_status not in REPORT_STATUSES:
            raise ValidationError(f"Invalid status; allowed: {', '.join(REPORT_STATUSES)}")
        note = (note or "").strip()
        row = self.conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
        if not row:
            raise NotFoundError("Report not found")

        if new_status in ("DITOLAK", "DUPLIKAT", "DALAM_PENANGANAN", "SELESAI") and len(note) < 5:
            raise ValidationError(f"Status {new_status} requires a descriptive note")

        if new_status == "DUPLIKAT":
            if not duplicate_of_report_id:
                raise ValidationError("DUPLIKAT requires a valid duplicate_of_report_id")
            dup_target = self.conn.execute(
                "SELECT id FROM reports WHERE id = ? OR report_code = ?",
                (duplicate_of_report_id, duplicate_of_report_id),
            ).fetchone()
            if not dup_target or dup_target["id"] == report_id:
                raise ValidationError("duplicate_of_report_id does not exist")
            duplicate_of_report_id = dup_target["id"]

        if new_status == "SELESAI":
            # FR-09 & FR-10: completion requires verified evidence (approved completion photo or confirmed follow-up)
            has_comp_img = self.conn.execute(
                """
                SELECT 1 FROM report_images
                WHERE report_id = ? AND image_type = 'COMPLETION' AND moderation_status = 'APPROVED'
                """,
                (report_id,),
            ).fetchone()
            has_confirmed_fu = self.conn.execute(
                """
                SELECT 1 FROM follow_ups
                WHERE report_id = ? AND (evidence_reference IS NOT NULL OR confirmation_source IS NOT NULL)
                """,
                (report_id,),
            ).fetchone()
            if not has_comp_img and not has_confirmed_fu:
                raise ValidationError(
                    "Cannot mark SELESAI without verified completion evidence or confirmed follow-up"
                )

        now = utc_now_iso()
        old_status = row["status"]
        self.conn.execute(
            "UPDATE reports SET status = ?, duplicate_of_report_id = ?, updated_at = ? WHERE id = ?",
            (new_status, duplicate_of_report_id if new_status == "DUPLIKAT" else row["duplicate_of_report_id"], now, report_id),
        )
        self.conn.execute(
            """
            INSERT INTO report_status_history (id, report_id, actor_user_id, old_status, new_status, note, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (str(uuid.uuid4()), report_id, admin_user_id, old_status, new_status, note or f"Status diubah ke {new_status}", now),
        )
        self._create_notification(
            row["user_id"],
            report_id,
            "STATUS_CHANGED",
            f"Status laporan {row['report_code']} diperbarui",
            f"Status berubah dari {old_status} menjadi {new_status}. Catatan: {note}",
        )
        self.conn.commit()
        self._bump_reports_cache()
        return self.get_admin_report(report_id)

    def add_follow_up(
        self,
        admin_user_id: str,
        report_id: str,
        responsible_party: str,
        coordination_status: str,
        description: str,
        evidence_reference: str | None = None,
        confirmation_source: str | None = None,
        is_public: bool = True,
    ) -> dict:
        row = self.conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
        if not row:
            raise NotFoundError("Report not found")
        responsible_party = (responsible_party or "").strip()
        coordination_status = (coordination_status or "").strip()
        description = (description or "").strip()
        if not responsible_party or not coordination_status or not description:
            raise ValidationError("responsible_party, coordination_status, and description are required")

        fu_id = str(uuid.uuid4())
        now = utc_now_iso()
        self.conn.execute(
            """
            INSERT INTO follow_ups (
                id, report_id, responsible_party, coordination_status, description,
                evidence_reference, confirmation_source, is_public, created_by, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                fu_id,
                report_id,
                responsible_party,
                coordination_status,
                description,
                evidence_reference.strip() if evidence_reference else None,
                confirmation_source.strip() if confirmation_source else None,
                1 if is_public else 0,
                admin_user_id,
                now,
            ),
        )
        self.conn.execute("UPDATE reports SET updated_at = ? WHERE id = ?", (now, report_id))
        if is_public:
            self._create_notification(
                row["user_id"],
                report_id,
                "ADMIN_NOTE",
                f"Tindak lanjut baru untuk {row['report_code']}",
                f"{responsible_party} ({coordination_status}): {description}",
            )
        self.conn.commit()
        self._bump_reports_cache()
        return self.get_admin_report(report_id)

    def upload_report_image(
        self,
        report_id: str,
        image_bytes: bytes,
        image_type: str = "PROGRESS",
        moderation_status: str = "PENDING",
    ) -> dict:
        if image_type not in IMAGE_TYPES:
            raise ValidationError(f"Invalid image_type; allowed: {', '.join(IMAGE_TYPES)}")
        if moderation_status not in MODERATION_STATUSES:
            raise ValidationError(f"Invalid moderation_status; allowed: {', '.join(MODERATION_STATUSES)}")
        report = self.conn.execute("SELECT id FROM reports WHERE id = ?", (report_id,)).fetchone()
        if not report:
            raise NotFoundError("Report not found")
        try:
            stored = validate_and_store_image(
                image_bytes,
                self.settings.upload_dir,
                self.settings.max_upload_bytes,
                storage=self.storage,
            )
        except ValueError as exc:
            raise ValidationError(str(exc)) from exc

        img_id = str(uuid.uuid4())
        now = utc_now_iso()
        self.conn.execute(
            """
            INSERT INTO report_images (
                id, report_id, storage_key, image_type, moderation_status,
                mime_type, size_bytes, sha256, phash, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                img_id,
                report_id,
                stored.storage_key,
                image_type,
                moderation_status,
                stored.mime_type,
                stored.size_bytes,
                stored.sha256,
                stored.phash,
                now,
            ),
        )
        self.conn.commit()
        self._bump_reports_cache()
        return {
            "id": img_id,
            "storage_key": stored.storage_key,
            "url": f"/api/files/{stored.storage_key}",
            "image_type": image_type,
            "moderation_status": moderation_status,
        }

    def moderate_image(self, image_id: str, moderation_status: str) -> dict:
        if moderation_status not in ("APPROVED", "REJECTED", "PENDING"):
            raise ValidationError("Invalid moderation_status")
        row = self.conn.execute("SELECT * FROM report_images WHERE id = ?", (image_id,)).fetchone()
        if not row:
            raise NotFoundError("Image not found")
        self.conn.execute(
            "UPDATE report_images SET moderation_status = ? WHERE id = ?",
            (moderation_status, image_id),
        )
        self.conn.commit()
        self._bump_reports_cache()
        return {"id": image_id, "moderation_status": moderation_status}

    def authorize_file_access(self, storage_key: str, user: dict | None) -> str:
        row = self.conn.execute(
            """
            SELECT ri.mime_type, ri.moderation_status, r.user_id, r.visibility
            FROM report_images ri
            JOIN reports r ON r.id = ri.report_id
            WHERE ri.storage_key = ?
            """,
            (storage_key,),
        ).fetchone()
        if not row:
            raise NotFoundError("File not found")
        is_owner_or_admin = user is not None and (user["role"] == "ADMIN" or user["id"] == row["user_id"])
        if not is_owner_or_admin:
            if row["visibility"] == "RESTRICTED" or row["moderation_status"] != "APPROVED":
                raise ForbiddenError("Access to this file is restricted")
        return row["mime_type"]

    def read_authorized_file(self, storage_key: str, user: dict | None) -> tuple[bytes, str]:
        mime = self.authorize_file_access(storage_key, user)
        try:
            data = self.storage.get_bytes(storage_key)
        except (FileNotFoundError, ValueError) as exc:
            raise NotFoundError("File not found") from exc
        return data, mime

    # --- Statistics & Dashboard (FR-07, FR-11) ---

    def _compute_stats(self, include_demo: bool) -> dict:
        demo_filter = "" if include_demo else "WHERE r.is_demo = 0"
        by_status = {s: 0 for s in REPORT_STATUSES}
        for row in self.conn.execute(f"SELECT status, COUNT(*) AS cnt FROM reports r {demo_filter} GROUP BY status"):
            by_status[row["status"]] = row["cnt"]

        total = sum(by_status.values())
        verified_count = (
            by_status["TERVERIFIKASI"]
            + by_status["DALAM_KOORDINASI"]
            + by_status["DALAM_PENANGANAN"]
            + by_status["SELESAI"]
        )

        by_category = [
            {"category": r["name"], "count": r["cnt"]}
            for r in self.conn.execute(
                f"""
                SELECT c.name, COUNT(r.id) AS cnt
                FROM categories c
                LEFT JOIN reports r ON r.category_id = c.id {'' if include_demo else 'AND r.is_demo = 0'}
                GROUP BY c.id, c.name
                ORDER BY cnt DESC, c.name ASC
                """
            )
        ]

        by_region_map = {reg: 0 for reg in PALU_REGIONS}
        for r in self.conn.execute(f"SELECT region, COUNT(*) AS cnt FROM reports r {demo_filter} GROUP BY region"):
            by_region_map[r["region"]] = r["cnt"]

        trend = [
            {"date": r["day"], "count": r["cnt"]}
            for r in self.conn.execute(
                f"""
                SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS cnt
                FROM reports r {demo_filter}
                GROUP BY day
                ORDER BY day ASC
                LIMIT 30
                """
            )
        ]

        return {
            "total_received": total,
            "total_verified": verified_count,
            "total_completed": by_status["SELESAI"],
            "total_rejected_or_duplicate": by_status["DITOLAK"] + by_status["DUPLIKAT"],
            "by_status": by_status,
            "by_category": by_category,
            "by_region": [{"region": k, "count": v} for k, v in by_region_map.items()],
            "trend": trend,
        }

    def get_public_statistics(self, include_demo: bool = False) -> dict:
        cache_key = None
        if self.cache is not None:
            cache_key = f"lokara:stats:v{self._reports_cache_version()}:{int(include_demo)}"
            cached = self.cache.get_json(cache_key)
            if isinstance(cached, dict):
                return cached

        real_stats = self._compute_stats(include_demo=False)
        demo_count = self.conn.execute("SELECT COUNT(*) AS cnt FROM reports WHERE is_demo = 1").fetchone()["cnt"]
        result = {
            "data_scope": "real_plus_labeled_demo" if include_demo else "real_only",
            "real_reports": real_stats,
            "demo_reports_summary": {
                "is_demo": True,
                "label": "Data Simulasi / Demo",
                "total_demo_reports": demo_count,
            },
        }
        if include_demo:
            result["combined_with_demo"] = self._compute_stats(include_demo=True)
        if cache_key is not None:
            self.cache.set_json(cache_key, result, ttl_seconds=60)
        return result

    def get_admin_dashboard(self) -> dict:
        stats = self._compute_stats(include_demo=True)
        real_total = self.conn.execute("SELECT COUNT(*) AS cnt FROM reports WHERE is_demo = 0").fetchone()["cnt"]
        demo_total = self.conn.execute("SELECT COUNT(*) AS cnt FROM reports WHERE is_demo = 1").fetchone()["cnt"]
        recent = self.list_reports(limit=10, offset=0, public_only=False, include_private=True)["items"]
        return {
            "summary": {
                "total": stats["total_received"],
                "real_total": real_total,
                "demo_total": demo_total,
                "menunggu_verifikasi": stats["by_status"]["MENUNGGU_VERIFIKASI"],
                "terverifikasi": stats["by_status"]["TERVERIFIKASI"],
                "dalam_koordinasi": stats["by_status"]["DALAM_KOORDINASI"],
                "dalam_penanganan": stats["by_status"]["DALAM_PENANGANAN"],
                "selesai": stats["by_status"]["SELESAI"],
                "ditolak_atau_duplikat": stats["total_rejected_or_duplicate"],
            },
            "trend": stats["trend"],
            "by_category": stats["by_category"],
            "by_region": stats["by_region"],
            "recent_reports": recent,
        }

    # --- Notifications (FR-12) ---

    def list_notifications(self, user_id: str) -> dict:
        rows = self.conn.execute(
            "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
            (user_id,),
        ).fetchall()
        unread = sum(1 for r in rows if not r["is_read"])
        return {
            "unread_count": unread,
            "items": [
                {
                    "id": r["id"],
                    "report_id": r["report_id"],
                    "type": r["type"],
                    "title": r["title"],
                    "message": r["message"],
                    "is_read": bool(r["is_read"]),
                    "created_at": r["created_at"],
                }
                for r in rows
            ],
        }

    def mark_notification_read(self, user_id: str, notification_id: str) -> dict:
        row = self.conn.execute("SELECT user_id FROM notifications WHERE id = ?", (notification_id,)).fetchone()
        if not row:
            raise NotFoundError("Notification not found")
        if row["user_id"] != user_id:
            raise ForbiddenError("Cannot modify another user's notification")
        self.conn.execute("UPDATE notifications SET is_read = 1 WHERE id = ?", (notification_id,))
        self.conn.commit()
        return {"id": notification_id, "is_read": True}

    def mark_all_notifications_read(self, user_id: str) -> dict:
        self.conn.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (user_id,))
        self.conn.commit()
        self._invalidate_user_cache(row["id"])
        return {"ok": True}

    # --- Settings ---

    def _get_setting(self, key: str, default: str = "") -> str:
        row = self.conn.execute("SELECT value FROM app_settings WHERE key = ?", (key,)).fetchone()
        return row["value"] if row else default

    def get_settings(self) -> dict:
        rows = self.conn.execute("SELECT key, value, updated_at FROM app_settings ORDER BY key ASC").fetchall()
        return {r["key"]: r["value"] for r in rows}

    def update_settings(self, updates: dict) -> dict:
        now = utc_now_iso()
        allowed = {"pilot_regions", "ai_enabled", "auto_approve_initial_images", "retention_days"}
        for k, v in updates.items():
            if k not in allowed:
                raise ValidationError(f"Unsupported setting key: {k}")
            self.conn.execute(
                "INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) "
                "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                (k, str(v), now),
            )
        self.conn.commit()
        return self.get_settings()

    # --- Retention & Deletion (NFR 12.3) ---

    def _delete_report_and_files(self, report_id: str) -> int:
        keys = [
            r["storage_key"]
            for r in self.conn.execute("SELECT storage_key FROM report_images WHERE report_id = ?", (report_id,))
        ]
        self.conn.execute("UPDATE reports SET duplicate_of_report_id = NULL WHERE duplicate_of_report_id = ?", (report_id,))
        self.conn.execute("DELETE FROM reports WHERE id = ?", (report_id,))
        deleted_files = 0
        for key in keys:
            if self.storage.delete(key):
                deleted_files += 1
        return deleted_files

    def delete_my_report(self, user_id: str, report_id: str) -> dict:
        row = self.conn.execute("SELECT id, user_id, status FROM reports WHERE id = ? OR report_code = ?", (report_id, report_id)).fetchone()
        if not row:
            raise NotFoundError("Report not found")
        if row["user_id"] != user_id:
            raise ForbiddenError("You can only delete your own report")
        if row["status"] not in ("MENUNGGU_VERIFIKASI", "DITOLAK"):
            raise ConflictError("Only unverified or rejected reports can be deleted")
        deleted_files = self._delete_report_and_files(row["id"])
        self.conn.commit()
        self._bump_reports_cache()
        return {"deleted": True, "id": row["id"], "deleted_files": deleted_files}

    def run_retention_cleanup(self, retention_days: int | None = None) -> dict:
        days = retention_days if retention_days is not None else int(self._get_setting("retention_days", "365"))
        if days < 1:
            raise ValidationError("retention_days must be at least 1")
        cutoff_iso = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
        expired_ids = [
            r["id"]
            for r in self.conn.execute("SELECT id FROM reports WHERE created_at < ?", (cutoff_iso,)).fetchall()
        ]
        deleted_files = 0
        for rid in expired_ids:
            deleted_files += self._delete_report_and_files(rid)

        cur = self.conn.execute("DELETE FROM revoked_tokens WHERE expires_at < ?", (int(time.time()),))
        rl_cur = self.conn.execute("DELETE FROM rate_limits WHERE window_start < ?", (int(time.time()) - 3600,))
        self.conn.commit()
        if expired_ids:
            self._bump_reports_cache()
        return {
            "retention_days": days,
            "cutoff": cutoff_iso,
            "deleted_reports": len(expired_ids),
            "deleted_files": deleted_files,
            "purged_tokens": cur.rowcount,
            "purged_rate_limits": rl_cur.rowcount,
        }
