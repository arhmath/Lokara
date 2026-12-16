"""Tests for FR-01 auth, RBAC, token revocation, rate limiting, and file security (NFR 12.2)."""

import io
import json
import tempfile
import unittest

from PIL import Image

from lokara.ai_client import AIClient
from lokara.config import Settings
from lokara.db import create_connection, init_db, translate_qmark_to_pyformat
from lokara.security import PersistentRateLimiter, RateLimiter
from lokara.seed import ensure_user
from lokara.services import ForbiddenError, LokaraService, UnauthorizedError, ValidationError
from lokara.storage import SupabaseObjectStorage


def _make_jpeg_bytes(color=(120, 120, 120), size=(320, 240)) -> bytes:
    img = Image.new("RGB", size, color=color)
    # Add minimal EXIF bytes to confirm EXIF stripping on save
    buf = io.BytesIO()
    exif = img.getexif()
    exif[0x010E] = "Sensitive Camera Owner EXIF"
    img.save(buf, format="JPEG", exif=exif.tobytes())
    return buf.getvalue()


class TestAuthAndSecurity(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.settings = Settings(db_path=":memory:", upload_dir=self.tmp.name, ai_service_url="http://127.0.0.1:59999")
        self.conn = create_connection(":memory:")
        init_db(self.conn)
        self.service = LokaraService(self.conn, self.settings, AIClient(self.settings.ai_service_url, enabled=False))

    def tearDown(self) -> None:
        self.conn.close()
        self.tmp.cleanup()

    def test_register_login_logout_and_profile(self) -> None:
        reg = self.service.register("Budi Santoso", "Budi@Example.com", "Rahasia123", phone="08123456789")
        self.assertEqual(reg["user"]["role"], "CITIZEN")
        self.assertEqual(reg["user"]["email"], "budi@example.com")
        self.assertNotIn("password_hash", reg["user"])

        auth_user = self.service.authenticate(reg["token"])
        self.assertEqual(auth_user["id"], reg["user"]["id"])

        updated = self.service.update_profile(reg["user"]["id"], name="Budi Palu", new_password="BaruPassword123", current_password="Rahasia123")
        self.assertEqual(updated["name"], "Budi Palu")

        login_res = self.service.login("budi@example.com", "BaruPassword123")
        self.assertIn("token", login_res)

        self.service.logout(login_res["token"])
        with self.assertRaises(UnauthorizedError):
            self.service.authenticate(login_res["token"])

        with self.assertRaises(UnauthorizedError):
            self.service.reset_password("budi@example.com", "Nama Salah", "ResetPass123", "ResetPass123", "08123456789", True)
        self.service.reset_password("budi@example.com", "Budi Palu", "ResetPass123", "ResetPass123", "08123456789", True)
        self.assertIn("token", self.service.login("budi@example.com", "ResetPass123"))

    def test_image_validation_and_exif_stripping(self) -> None:
        citizen = self.service.register("Siti", "siti@example.com", "Password123")["user"]
        with self.assertRaises(ValidationError):
            self.service.create_report(
                citizen["id"],
                "Laporan invalid file",
                "Deskripsi cukup panjang untuk validasi",
                "jalan-berlubang",
                "Palu Timur",
                "Jalan Sudirman",
                image_bytes=b"not-an-image-payload",
            )

        jpeg_with_exif = _make_jpeg_bytes()
        rep = self.service.create_report(
            citizen["id"],
            "Jalan berlubang dekat Tugu",
            "Ada lubang berdiameter 50cm di lajur kiri jalan.",
            "jalan-berlubang",
            "Palu Timur",
            "Sekitar Jl. Sam Ratulangi",
            latitude=-0.8965,
            longitude=119.8765,
            image_bytes=jpeg_with_exif,
        )
        key = rep["images"][0]["storage_key"]
        with open(f"{self.tmp.name}/{key}", "rb") as fh:
            saved = Image.open(fh)
            self.assertEqual(len(saved.getexif()), 0)

    def test_file_access_control_for_pending_and_restricted(self) -> None:
        owner = self.service.register("Adi", "adi@example.com", "Password123")["user"]
        other = self.service.register("Eka", "eka@example.com", "Password123")["user"]
        admin_id = ensure_user(self.conn, "Admin", "admin@example.com", "AdminPass123", "ADMIN")
        admin = {"id": admin_id, "role": "ADMIN"}

        rep = self.service.create_report(
            owner["id"],
            "Trotoar rusak depan sekolah",
            "Paving blok lepas membahayakan pejalan kaki.",
            "trotoar-rusak",
            "Mantikulore",
            "Depan SD Negeri Mantikulore",
            latitude=-0.8855,
            longitude=119.8895,
            visibility="RESTRICTED",
            image_bytes=_make_jpeg_bytes(),
        )
        img = rep["images"][0]
        # Owner and Admin can access pending/restricted image; anonymous & other citizen cannot
        self.assertEqual(self.service.authorize_file_access(img["storage_key"], owner), "image/jpeg")
        self.assertEqual(self.service.authorize_file_access(img["storage_key"], admin), "image/jpeg")
        with self.assertRaises(ForbiddenError):
            self.service.authorize_file_access(img["storage_key"], None)
        with self.assertRaises(ForbiddenError):
            self.service.authorize_file_access(img["storage_key"], other)

    def test_rate_limiter(self) -> None:
        limiter = RateLimiter()
        self.assertTrue(limiter.allow("ip1", 2, 60)[0])
        self.assertTrue(limiter.allow("ip1", 2, 60)[0])
        allowed, retry_after = limiter.allow("ip1", 2, 60)
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 1)

    def test_persistent_rate_limiter_across_connections(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            db_file = f"{d}/rl.db"
            conn1 = create_connection(db_file)
            init_db(conn1)
            conn2 = create_connection(db_file)
            try:
                l1 = PersistentRateLimiter(conn1)
                l2 = PersistentRateLimiter(conn2)
                self.assertTrue(l1.allow("auth:1.2.3.4", 2, 60)[0])
                self.assertTrue(l2.allow("auth:1.2.3.4", 2, 60)[0])
                allowed, retry_after = l1.allow("auth:1.2.3.4", 2, 60)
                self.assertFalse(allowed)
                self.assertGreaterEqual(retry_after, 1)
            finally:
                conn1.close()
                conn2.close()

    def test_postgres_adapter_translation_and_init(self) -> None:
        sql = "SELECT * FROM reports WHERE id = ? AND note != 'why?' AND status = ?"
        self.assertEqual(
            translate_qmark_to_pyformat(sql),
            "SELECT * FROM reports WHERE id = %s AND note != 'why?' AND status = %s",
        )

        executed = []

        class _FakeCursor:
            rowcount = 1

            def fetchone(self):
                return {"id": "1", "cnt": 3}

            def fetchall(self):
                return [{"id": "1", "cnt": 3}]

        class _FakePgConn:
            def execute(self, q, params=()):
                executed.append((q, params))
                return _FakeCursor()

            def commit(self):
                pass

            def rollback(self):
                pass

            def close(self):
                pass

        pg = create_connection("postgresql://user:pass@localhost:5432/lokara", pg_connect=lambda dsn: _FakePgConn())
        self.assertEqual(pg.dialect, "postgres")
        init_db(pg)
        self.assertTrue(any("INSERT INTO categories" in q and "%s" in q for q, _ in executed))
        self.assertTrue(any("CREATE EXTENSION IF NOT EXISTS postgis" in q for q, _ in executed))
        self.assertTrue(any("idx_reports_geog" in q for q, _ in executed))
        row = pg.execute("SELECT COUNT(*) AS cnt FROM reports WHERE is_demo = ?", (0,)).fetchone()
        self.assertEqual(row["cnt"], 3)
        self.assertEqual(row[1], 3)

    def test_postgres_auto_reconnect_on_dropped_connection(self) -> None:
        class _OperationalError(Exception):
            pass

        attempts = {"count": 0}

        class _FlakyConn:
            def __init__(self, fail_first: bool) -> None:
                self.fail_first = fail_first

            def execute(self, q, params=()):
                if self.fail_first:
                    self.fail_first = False
                    raise _OperationalError("SSL connection has been closed unexpectedly")

                class _Cur:
                    rowcount = 1

                    def fetchone(self):
                        return {"ok": 1}

                    def fetchall(self):
                        return [{"ok": 1}]

                return _Cur()

            def close(self):
                pass

        def _connect(_dsn):
            attempts["count"] += 1
            return _FlakyConn(fail_first=(attempts["count"] == 1))

        pg = create_connection("postgresql://user:pass@pooler.supabase.com:6543/postgres", pg_connect=_connect)
        res = pg.execute("SELECT 1 AS ok").fetchone()
        self.assertEqual(res["ok"], 1)
        self.assertEqual(attempts["count"], 2)

    def test_supabase_object_storage_put_get_delete(self) -> None:
        import urllib.error

        objects: dict[str, bytes] = {}

        class _FakeResp:
            def __init__(self, payload: bytes = b"") -> None:
                self._payload = payload

            def read(self) -> bytes:
                return self._payload

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        def _fake_urlopen(req, timeout=10.0):  # noqa: ARG001
            key = req.full_url.rsplit("/", 1)[-1]
            self.assertEqual(req.headers.get("Apikey"), "srv-key")
            if req.get_method() == "POST":
                objects[key] = req.data
                return _FakeResp(b'{"Key":"ok"}')
            if req.get_method() == "GET":
                if key not in objects:
                    raise urllib.error.HTTPError(req.full_url, 404, "Not Found", {}, None)
                return _FakeResp(objects[key])
            if req.get_method() == "DELETE":
                if key not in objects:
                    raise urllib.error.HTTPError(req.full_url, 404, "Not Found", {}, None)
                del objects[key]
                return _FakeResp(b"{}")
            raise AssertionError("Unexpected method")

        storage = SupabaseObjectStorage(
            "https://demo.supabase.co",
            "srv-key",
            bucket="lokara-evidence",
            opener=_fake_urlopen,
        )
        self.assertEqual(storage._headers()["Authorization"], "Bearer srv-key")
        secret_storage = SupabaseObjectStorage("https://demo.supabase.co", "sb_secret_demo")
        self.assertEqual(secret_storage._headers(), {"apikey": "sb_secret_demo"})
        svc = LokaraService(self.conn, self.settings, AIClient(self.settings.ai_service_url, enabled=False), storage=storage)
        citizen = svc.register("Warga Cloud", "cloud@example.com", "Password123")["user"]
        rep = svc.create_report(
            citizen["id"],
            "Jalan rusak tersimpan di Supabase",
            "Foto diupload lewat SupabaseObjectStorage.",
            "jalan-berlubang",
            "Palu Timur",
            "Area Taman Vatulemo",
            image_bytes=_make_jpeg_bytes(),
        )
        key = rep["images"][0]["storage_key"]
        self.assertIn(key, objects)
        data, mime = svc.read_authorized_file(key, citizen)
        self.assertEqual(mime, "image/jpeg")
        self.assertEqual(data, objects[key])

        svc.delete_my_report(citizen["id"], rep["id"])
        self.assertNotIn(key, objects)
        with self.assertRaises(FileNotFoundError):
            storage.get_bytes(key)

    def test_privacy_blur_redacts_region_and_preserves_rest(self) -> None:
        import numpy as np
        from lokara.storage import blur_boxes, blur_sensitive_regions

        arr = np.full((120, 120, 3), 200, dtype=np.uint8)
        arr[20:60, 20:60] = 0
        arr[30:50, 30:50] = 255
        img = Image.fromarray(arr, mode="RGB")

        blurred = blur_boxes(img, [(20, 20, 40, 40)])
        out = np.asarray(blurred)
        # Sharp high-contrast box inside ROI is smoothed; outside region stays untouched
        self.assertLess(int(out[40, 40, 0]), 255)
        self.assertEqual(int(out[5, 5, 0]), 200)

        # RGBA image also passes blur_sensitive_regions cleanly
        rgba_out, count = blur_sensitive_regions(img.convert("RGBA"))
        self.assertEqual(rgba_out.mode, "RGBA")
        self.assertIsInstance(count, int)


if __name__ == "__main__":
    unittest.main()
