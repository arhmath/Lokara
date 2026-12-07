"""Tests for FR-07, FR-08, FR-09, FR-10, FR-11: admin workflow, evidence rules, and statistics."""

import io
import tempfile
import unittest

from PIL import Image

from lokara.ai_client import AIClient
from lokara.config import Settings
from lokara.db import create_connection, init_db
from lokara.seed import ensure_user, seed_demo_data
from lokara.services import LokaraService, ValidationError


def _make_img() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (260, 260), color=(140, 140, 140)).save(buf, format="JPEG")
    return buf.getvalue()


class TestAdminWorkflowAndStats(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.settings = Settings(db_path=":memory:", upload_dir=self.tmp.name)
        self.conn = create_connection(":memory:")
        init_db(self.conn)
        self.service = LokaraService(self.conn, self.settings, AIClient(self.settings.ai_service_url, enabled=False))
        self.citizen = self.service.register("Dina", "dina@example.com", "Password123")["user"]
        self.admin_id = ensure_user(self.conn, "Admin", "admin@example.com", "AdminPass123", "ADMIN")

    def tearDown(self) -> None:
        self.conn.close()
        self.tmp.cleanup()

    def test_status_invariants_and_completion_evidence(self) -> None:
        rep = self.service.create_report(
            self.citizen["id"],
            "Jalan berlubang di Jl. Soekarno-Hatta",
            "Lubang cukup dalam membahayakan pengendara motor.",
            "jalan-berlubang",
            "Mantikulore",
            "Jl. Soekarno-Hatta, Mantikulore",
            latitude=-0.8810,
            longitude=119.8920,
        )

        # Verify & set priority
        self.service.update_report_metadata(rep["id"], priority="HIGH")
        self.service.change_report_status(self.admin_id, rep["id"], "TERVERIFIKASI", "Foto dan lokasi valid.")

        # Cannot mark SELESAI without completion photo or confirmed follow-up (FR-09/FR-10)
        with self.assertRaises(ValidationError):
            self.service.change_report_status(self.admin_id, rep["id"], "SELESAI", "Diklaim selesai tanpa bukti.")

        # Add follow-up + approved completion photo
        self.service.add_follow_up(
            self.admin_id,
            rep["id"],
            responsible_party="Dinas PUPR Kota Palu (Bina Marga)",
            coordination_status="DITINDAKLANJUTI",
            description="Tim lapangan menambal lubang jalan.",
            evidence_reference="BA-2026-001",
            confirmation_source="Konfirmasi koordinator lapangan",
            is_public=True,
        )
        self.service.upload_report_image(rep["id"], _make_img(), image_type="COMPLETION", moderation_status="APPROVED")
        done = self.service.change_report_status(self.admin_id, rep["id"], "SELESAI", "Perbaikan diverifikasi melalui foto selesai.")

        self.assertEqual(done["status"], "SELESAI")
        self.assertEqual(done["priority"], "HIGH")
        self.assertEqual(len(done["status_history"]), 3)
        self.assertEqual(len(done["follow_ups"]), 1)

        # Citizen received notifications for submit, verify, follow-up, and completion
        notifs = self.service.list_notifications(self.citizen["id"])
        self.assertGreaterEqual(len(notifs["items"]), 4)

    def test_duplicate_and_reject_validation(self) -> None:
        r1 = self.service.create_report(
            self.citizen["id"],
            "Rambu lalu lintas roboh",
            "Rambu larangan parkir miring di simpang empat.",
            "rambu-rusak",
            "Palu Timur",
            "Simpang Jl. Sam Ratulangi",
            latitude=-0.8965,
            longitude=119.8765,
        )
        r2 = self.service.create_report(
            self.citizen["id"],
            "Rambu miring di simpang Jl. Sam Ratulangi",
            "Rambu sama dilaporkan ulang.",
            "rambu-rusak",
            "Palu Timur",
            "Simpang Jl. Sam Ratulangi",
            latitude=-0.8966,
            longitude=119.8766,
        )
        with self.assertRaises(ValidationError):
            self.service.change_report_status(self.admin_id, r2["id"], "DUPLIKAT", "Duplikat", duplicate_of_report_id=None)

        dup = self.service.change_report_status(
            self.admin_id,
            r2["id"],
            "DUPLIKAT",
            "Merujuk laporan yang sudah tercatat.",
            duplicate_of_report_id=r1["id"],
        )
        self.assertEqual(dup["duplicate_of_report_id"], r1["id"])

    def test_statistics_separate_real_and_demo(self) -> None:
        self.service.create_report(
            self.citizen["id"],
            "Laporan warga nyata",
            "Trotoar pecah di depan terminal.",
            "trotoar-rusak",
            "Palu Barat",
            "Area Jl. Diponegoro",
            latitude=-0.8895,
            longitude=119.8580,
        )
        seed_info = seed_demo_data(self.service)
        self.assertTrue(seed_info["seeded"])

        pub_stats = self.service.get_public_statistics(include_demo=False)
        self.assertEqual(pub_stats["real_reports"]["total_received"], 1)
        self.assertTrue(pub_stats["demo_reports_summary"]["is_demo"])
        self.assertEqual(pub_stats["demo_reports_summary"]["total_demo_reports"], 5)

        dash = self.service.get_admin_dashboard()
        self.assertEqual(dash["summary"]["real_total"], 1)
        self.assertEqual(dash["summary"]["demo_total"], 5)
        self.assertEqual(dash["summary"]["total"], 6)


if __name__ == "__main__":
    unittest.main()
