"""Tests for FR-03 AI Computer Vision, evaluation metrics, duplicate detection, and fallback."""

import io
import os
import tempfile
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image, ImageDraw

from ai_service.analyzer import analyze_image, check_image_quality, find_duplicate_candidates
from ai_service.evaluate import evaluate_model
from lokara.ai_client import AIClient
from lokara.config import Settings
from lokara.db import create_connection, init_db
from lokara.services import LokaraService


def _img_bytes(arr: np.ndarray) -> bytes:
    buf = io.BytesIO()
    Image.fromarray(arr.astype(np.uint8)).save(buf, format="JPEG")
    return buf.getvalue()


class TestAIAndFallback(unittest.TestCase):
    def test_image_quality_checks(self) -> None:
        dark = _img_bytes(np.full((256, 256, 3), 10, dtype=np.uint8))
        q_dark = check_image_quality(dark)
        self.assertEqual(q_dark["status"], "WARN")
        self.assertIn("TOO_DARK", q_dark["issues"])

        bright = _img_bytes(np.full((256, 256, 3), 250, dtype=np.uint8))
        q_bright = check_image_quality(bright)
        self.assertIn("OVEREXPOSED", q_bright["issues"])

        small = _img_bytes(np.random.default_rng(1).integers(40, 200, (100, 100, 3)))
        q_small = check_image_quality(small)
        self.assertIn("LOW_RESOLUTION", q_small["issues"])

        # Sharp patterned road image passes quality check
        img = Image.new("RGB", (320, 320), (130, 130, 130))
        draw = ImageDraw.Draw(img)
        draw.ellipse((100, 100, 210, 210), fill=(30, 30, 30))
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        with patch.dict(os.environ, {"LOKARA_AI_MODEL_PATH": "/nonexistent/model.onnx"}):
            res = analyze_image(buf.getvalue())
        self.assertEqual(res["image_quality_result"]["status"], "OK")
        self.assertEqual(res["suggested_category"], "Jalan rusak")

    def test_evaluation_metrics_shape(self) -> None:
        with patch.dict(os.environ, {"LOKARA_AI_MODEL_PATH": "/nonexistent/model.onnx"}):
            report = evaluate_model()
        self.assertEqual(report["dataset_type"], "synthetic_benchmark_only")
        self.assertEqual(len(report["confusion_matrix"]), 3)
        for cat in report["labels"]:
            self.assertIn("f1_score", report["per_class"][cat])
            self.assertGreater(report["per_class"][cat]["f1_score"], 0.5)

    def test_custom_dataset_dir_evaluation(self) -> None:
        from pathlib import Path

        with tempfile.TemporaryDirectory() as d:
            pothole_dir = Path(d) / "jalan-berlubang"
            pothole_dir.mkdir(parents=True)
            img = Image.new("RGB", (256, 256), (135, 135, 135))
            ImageDraw.Draw(img).ellipse((85, 85, 170, 170), fill=(25, 25, 25))
            img.save(pothole_dir / "sample1.jpg", format="JPEG")

            with patch.dict(os.environ, {"LOKARA_AI_MODEL_PATH": "/nonexistent/model.onnx"}):
                res = evaluate_model(dataset_dir=d)
            self.assertEqual(res["dataset_type"], "custom_directory")
            self.assertEqual(res["sample_count"], 1)
            self.assertEqual(res["per_class"]["Jalan rusak"]["recall"], 1.0)

    def test_duplicate_candidate_ranking(self) -> None:
        target = {
            "id": "new",
            "title": "Jalan berlubang besar depan kampus",
            "description": "Lubang di jalan utama depan kampus sangat berbahaya.",
            "category_id": "cat-1",
            "latitude": -7.7700,
            "longitude": 110.3770,
            "created_at": "2026-12-03T10:00:00+00:00",
            "phash": "ffff0000ffff0000",
        }
        existing = [
            {
                "id": "old-1",
                "report_code": "LKR-20261202-AAAAAA",
                "title": "Jalan berlubang di depan kampus",
                "description": "Ada lubang besar di jalan utama depan kampus.",
                "category_id": "cat-1",
                "status": "TERVERIFIKASI",
                "latitude": -7.7702,
                "longitude": 110.3771,
                "created_at": "2026-12-02T10:00:00+00:00",
                "phash": "ffff0000ffff0001",
            },
            {
                "id": "far-1",
                "report_code": "LKR-20261202-BBBBBB",
                "title": "Lampu mati jauh",
                "description": "Berbeda lokasi dan kategori.",
                "category_id": "cat-4",
                "status": "TERVERIFIKASI",
                "latitude": -7.9600,
                "longitude": 110.6000,
                "created_at": "2026-12-02T10:00:00+00:00",
                "phash": "0000ffff0000ffff",
            },
        ]
        cands = find_duplicate_candidates(target, existing)
        self.assertEqual(len(cands), 1)
        self.assertEqual(cands[0]["report_id"], "old-1")

    def test_report_succeeds_when_ai_service_unreachable(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        try:
            settings = Settings(db_path=":memory:", upload_dir=tmp.name, ai_service_url="http://127.0.0.1:59998", ai_timeout_seconds=0.2)
            conn = create_connection(":memory:")
            init_db(conn)
            svc = LokaraService(conn, settings, AIClient(settings.ai_service_url, timeout=0.2, enabled=True))
            user = svc.register("Tono", "tono@example.com", "Password123")["user"]
            img = Image.new("RGB", (256, 256), (120, 120, 120))
            buf = io.BytesIO()
            img.save(buf, format="JPEG")
            rep = svc.create_report(
                user["id"],
                "Lubang jalan tetap terkirim",
                "Walaupun layanan AI mati, laporan manual harus berhasil.",
                "jalan-berlubang",
                "Palu Timur",
                "Jalan Sam Ratulangi",
                latitude=-0.8965,
                longitude=119.8765,
                image_bytes=buf.getvalue(),
            )
            self.assertEqual(rep["ai_analysis"]["status"], "UNAVAILABLE")
            self.assertEqual(rep["status"], "MENUNGGU_VERIFIKASI")
            conn.close()
        finally:
            tmp.cleanup()

    def test_onnx_classifier_and_heuristic_fallback(self) -> None:
        import os
        from unittest.mock import patch
        from ai_service.analyzer import DATA_BACKED_CATEGORIES, MODEL_VERSION, classify_damage, get_active_model_version

        img = Image.new("RGB", (256, 256), (130, 130, 130))
        ImageDraw.Draw(img).ellipse((90, 90, 170, 170), fill=(25, 25, 25))
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        raw = buf.getvalue()

        # Non-existent ONNX path falls back transparently to pixel heuristic
        with patch.dict(os.environ, {"LOKARA_AI_MODEL_PATH": "/nonexistent/model.onnx"}):
            fb = classify_damage(raw)
            self.assertEqual(get_active_model_version(), MODEL_VERSION)
        self.assertEqual(fb["model_version"], MODEL_VERSION)
        self.assertEqual(fb["suggested_category"], "Jalan rusak")

        class _FakeNet:
            def setInput(self, blob):
                self.shape = blob.shape

            def forward(self):
                return np.array([[0.1, 0.2, 4.0]], dtype=np.float32)

        fake_net = _FakeNet()
        with patch("ai_service.analyzer._load_onnx_classifier", return_value=(fake_net, DATA_BACKED_CATEGORIES, "lokara_classifier.onnx")):
            pred = classify_damage(raw)
            self.assertEqual(get_active_model_version(), "onnx:lokara_classifier.onnx")
        self.assertEqual(fake_net.shape, (1, 3, 224, 224))
        self.assertEqual(pred["model_version"], "onnx:lokara_classifier.onnx")
        self.assertEqual(pred["suggested_category"], "Penumpukan sampah di area publik")
        self.assertGreater(pred["confidence"], 0.9)

        # Low-confidence ONNX output must abstain instead of forcing a wrong category
        class _LowConfNet:
            def setInput(self, blob):
                self.shape = blob.shape

            def forward(self):
                return np.array([[0.1, 0.2, 0.15]], dtype=np.float32)

        with patch("ai_service.analyzer._load_onnx_classifier", return_value=(_LowConfNet(), DATA_BACKED_CATEGORIES, "lokara_classifier.onnx")):
            abstain = classify_damage(raw)
        self.assertIsNone(abstain["suggested_category"])
        self.assertFalse(abstain["is_supported"])

        # Blank/dark images must be gated before classification in analyze_image
        blank = _img_bytes(np.full((256, 256, 3), 128, dtype=np.uint8))
        with patch("ai_service.analyzer._load_onnx_classifier", return_value=(fake_net, DATA_BACKED_CATEGORIES, "lokara_classifier.onnx")):
            gated = analyze_image(blank)
        self.assertIn("BLANK_OR_IRRELEVANT", gated["image_quality_result"]["issues"])
        self.assertIsNone(gated["suggested_category"])
        self.assertFalse(gated["is_supported"])

    def test_ai_server_api_key_protection(self) -> None:
        import threading
        import urllib.error
        import urllib.request
        from ai_service.server import create_ai_server

        server = create_ai_server("127.0.0.1", 0)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            url = f"http://127.0.0.1:{port}"
            raw = _img_bytes(np.full((256, 256, 3), 120, dtype=np.uint8))
            with patch.dict(os.environ, {"LOKARA_AI_API_KEY": "secret-test-key"}):
                # /health remains public
                with urllib.request.urlopen(f"{url}/health", timeout=2) as resp:
                    self.assertEqual(resp.status, 200)
                # /analyze without key -> 401
                req = urllib.request.Request(f"{url}/analyze", data=b"{}", headers={"Content-Type": "application/json"}, method="POST")
                with self.assertRaises(urllib.error.HTTPError) as ctx:
                    urllib.request.urlopen(req, timeout=2)
                self.assertEqual(ctx.exception.code, 401)
                # AIClient with matching key -> OK
                res = AIClient(url, timeout=2.0, api_key="secret-test-key").analyze_photo(raw)
                self.assertEqual(res["status"], "OK")
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
