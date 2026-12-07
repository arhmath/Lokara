"""Tests for FR-02, FR-04, FR-05, FR-06, FR-12: reporting, privacy, map, moderation, notifications."""

import io
import tempfile
import unittest

from PIL import Image

from lokara.ai_client import AIClient
from lokara.config import Settings
from lokara.db import create_connection, init_db
from lokara.seed import ensure_user
from lokara.services import LokaraService, NotFoundError, ValidationError


def _sample_png() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (300, 300), color=(90, 95, 100)).save(buf, format="PNG")
    return buf.getvalue()


class TestReportsAndPrivacy(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.settings = Settings(db_path=":memory:", upload_dir=self.tmp.name)
        self.conn = create_connection(":memory:")
        init_db(self.conn)
        self.service = LokaraService(self.conn, self.settings, AIClient(self.settings.ai_service_url, enabled=False))
        self.citizen = self.service.register("Rina", "rina@example.com", "Password123")["user"]
        self.admin_id = ensure_user(self.conn, "Admin", "admin@example.com", "AdminPass123", "ADMIN")

    def tearDown(self) -> None:
        self.conn.close()
        self.tmp.cleanup()

    def test_privacy_anonymity_and_location_generalization(self) -> None:
        rep_gen = self.service.create_report(
            self.citizen["id"],
            "Saluran air tersumbat di gang",
            "Air meluap ke jalan saat hujan deras.",
            "drainase-tersumbat",
            "Palu Selatan",
            "Area Petobo, Palu Selatan",
            latitude=-0.914567,
            longitude=119.875678,
            visibility="GENERALIZED",
            image_bytes=_sample_png(),
        )
        rep_res = self.service.create_report(
            self.citizen["id"],
            "Masalah di area sensitif",
            "Kerusakan pagar fasilitas dekat area privat.",
            "fasilitas-umum-lainnya",
            "Palu Selatan",
            "Palu Selatan",
            latitude=-0.918,
            longitude=119.872,
            visibility="RESTRICTED",
        )

        # Public detail must hide reporter PII, generalize coordinates, and hide PENDING image
        pub = self.service.get_public_report(rep_gen["report_code"])
        self.assertNotIn("user_id", pub)
        self.assertNotIn("reporter", pub)
        self.assertTrue(pub["location_generalized"])
        self.assertEqual(pub["latitude"], -0.91)
        self.assertEqual(pub["longitude"], 119.88)
        self.assertEqual(len(pub["images"]), 0)

        # After admin approves image, public sees it
        self.service.moderate_image(rep_gen["images"][0]["id"], "APPROVED")
        pub_after = self.service.get_public_report(rep_gen["id"])
        self.assertEqual(len(pub_after["images"]), 1)

        # Restricted report is hidden from public list/detail/map
        with self.assertRaises(NotFoundError):
            self.service.get_public_report(rep_res["id"])
        map_items = self.service.list_reports(public_only=True, require_coords=True)["items"]
        self.assertEqual([i["id"] for i in map_items], [rep_gen["id"]])

    def test_manual_location_fallback_excluded_from_map(self) -> None:
        # NFR 12.5: report without map coordinates allowed, excluded from map markers
        rep = self.service.create_report(
            self.citizen["id"],
            "Lampu jalan padam di Tawaeli",
            "Lampu di perempatan pasar padam total.",
            "lampu-jalan-mati",
            "Tawaeli",
            "Perempatan Pasar Tawaeli",
        )
        self.assertIsNone(rep["latitude"])
        self.assertIsNone(rep["priority"])
        self.assertEqual(rep["status"], "MENUNGGU_VERIFIKASI")

        map_res = self.service.list_reports(public_only=True, require_coords=True)
        self.assertEqual(map_res["total"], 0)
        list_res = self.service.list_reports(public_only=True)
        self.assertEqual(list_res["total"], 1)

    def test_palu_region_validation_and_notifications(self) -> None:
        with self.assertRaises(ValidationError):
            self.service.create_report(
                self.citizen["id"],
                "Laporan luar wilayah",
                "Deskripsi laporan luar Kota Palu.",
                "jalan-berlubang",
                "Kota Bandung",
                "Jalan Asia Afrika",
            )

        self.service.create_report(
            self.citizen["id"],
            "Sampah menumpuk di pinggir jalan",
            "Tumpukan sampah belum diangkut selama tiga hari.",
            "penumpukan-sampah",
            "Ulujadi",
            "Sekitar Silae",
            latitude=-0.8725,
            longitude=119.8355,
        )
        notifs = self.service.list_notifications(self.citizen["id"])
        self.assertEqual(notifs["unread_count"], 1)
        self.assertEqual(notifs["items"][0]["type"], "REPORT_SUBMITTED")
        self.service.mark_notification_read(self.citizen["id"], notifs["items"][0]["id"])
        self.assertEqual(self.service.list_notifications(self.citizen["id"])["unread_count"], 0)

    def test_citizen_delete_and_retention_cleanup(self) -> None:
        from pathlib import Path

        rep_keep = self.service.create_report(
            self.citizen["id"],
            "Laporan masih baru",
            "Deskripsi laporan yang masih baru.",
            "jalan-berlubang",
            "Palu Timur",
            "Area Besusu",
            image_bytes=_sample_png(),
        )
        rep_del = self.service.create_report(
            self.citizen["id"],
            "Laporan salah kirim",
            "Warga ingin menghapus laporan sebelum diverifikasi.",
            "jalan-berlubang",
            "Palu Barat",
            "Area Lere",
            image_bytes=_sample_png(),
        )
        del_key = rep_del["images"][0]["storage_key"]
        self.assertTrue((Path(self.tmp.name) / del_key).is_file())

        res = self.service.delete_my_report(self.citizen["id"], rep_del["id"])
        self.assertTrue(res["deleted"])
        self.assertEqual(res["deleted_files"], 1)
        self.assertFalse((Path(self.tmp.name) / del_key).exists())

        # Backdate remaining report & add expired revoked token for retention purge
        self.conn.execute("UPDATE reports SET created_at = '2020-01-01T00:00:00+00:00' WHERE id = ?", (rep_keep["id"],))
        self.conn.execute("INSERT INTO revoked_tokens (jti, expires_at) VALUES ('old-jti', 100)")
        self.conn.commit()

        keep_key = rep_keep["images"][0]["storage_key"]
        purge = self.service.run_retention_cleanup(retention_days=365)
        self.assertEqual(purge["deleted_reports"], 1)
        self.assertEqual(purge["deleted_files"], 1)
        self.assertEqual(purge["purged_tokens"], 1)
        self.assertFalse((Path(self.tmp.name) / keep_key).exists())

    def test_geospatial_bbox_and_radius_filtering(self) -> None:
        r_near = self.service.create_report(
            self.citizen["id"],
            "Lubang dekat Jl. Sam Ratulangi",
            "Dekat titik pencarian Palu Timur.",
            "jalan-berlubang",
            "Palu Timur",
            "Sekitar Jl. Sam Ratulangi",
            latitude=-0.8965,
            longitude=119.8765,
        )
        self.service.create_report(
            self.citizen["id"],
            "Lampu mati di Palu Utara",
            "Jauh di luar radius Palu Timur.",
            "lampu-jalan-mati",
            "Palu Utara",
            "Jl. Trans Sulawesi",
            latitude=-0.7850,
            longitude=119.8650,
        )

        # Bounding box around Palu Timur
        bbox_res = self.service.list_reports(public_only=True, bbox="-0.92,119.86,-0.87,119.90")
        self.assertEqual(bbox_res["total"], 1)
        self.assertEqual(bbox_res["items"][0]["id"], r_near["id"])

        # Radius search within 1km of Jl. Sam Ratulangi
        near_res = self.service.list_reports(public_only=True, near_lat=-0.8966, near_lng=119.8766, radius_m=1000)
        self.assertEqual(near_res["total"], 1)
        self.assertEqual(near_res["items"][0]["id"], r_near["id"])
        self.assertLess(near_res["items"][0]["distance_meters"], 50.0)


if __name__ == "__main__":
    unittest.main()
