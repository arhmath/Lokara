"""Tests for FR-01 auth, RBAC, token revocation, rate limiting, and file security (NFR 12.2)."""

import io
import json
import tempfile
import unittest

from PIL import Image

from lokara.ai_client import AIClient
from lokara.config import Settings
from lokara.db import create_connection, init_db
from lokara.security import RateLimiter
from lokara.seed import ensure_user
from lokara.services import ForbiddenError, LokaraService, UnauthorizedError, ValidationError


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

        updated = self.service.update_profile(reg["user"]["id"], name="Budi DIY", new_password="BaruPassword123", current_password="Rahasia123")
        self.assertEqual(updated["name"], "Budi DIY")

        login_res = self.service.login("budi@example.com", "BaruPassword123")
        self.assertIn("token", login_res)

        self.service.logout(login_res["token"])
        with self.assertRaises(UnauthorizedError):
            self.service.authenticate(login_res["token"])

    def test_image_validation_and_exif_stripping(self) -> None:
        citizen = self.service.register("Siti", "siti@example.com", "Password123")["user"]
        with self.assertRaises(ValidationError):
            self.service.create_report(
                citizen["id"],
                "Laporan invalid file",
                "Deskripsi cukup panjang untuk validasi",
                "jalan-berlubang",
                "Kota Yogyakarta",
                "Jalan Sudirman",
                image_bytes=b"not-an-image-payload",
            )

        jpeg_with_exif = _make_jpeg_bytes()
        rep = self.service.create_report(
            citizen["id"],
            "Jalan berlubang dekat Tugu",
            "Ada lubang berdiameter 50cm di lajur kiri jalan.",
            "jalan-berlubang",
            "Kota Yogyakarta",
            "Sekitar Tugu Yogyakarta",
            latitude=-7.7829,
            longitude=110.3670,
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
            "Kabupaten Sleman",
            "Depan SD Negeri Depok",
            latitude=-7.76,
            longitude=110.39,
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


if __name__ == "__main__":
    unittest.main()
