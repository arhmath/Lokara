"""End-to-end HTTP integration test spinning up real backend + AI servers."""

import base64
import io
import json
import os
import tempfile
import threading
import unittest
from unittest.mock import patch
import urllib.error
import urllib.request

from PIL import Image, ImageDraw

from ai_service.server import create_ai_server
from lokara.config import Settings
from lokara.seed import ensure_user
from lokara.server import create_app_server


def _http_json(method: str, url: str, body: dict | None = None, token: str | None = None) -> tuple[int, dict]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read().decode("utf-8"))


def _sample_pothole_b64() -> str:
    img = Image.new("RGB", (300, 300), (140, 140, 140))
    draw = ImageDraw.Draw(img)
    draw.ellipse((90, 90, 210, 210), fill=(25, 25, 25))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


class TestApiEndToEnd(unittest.TestCase):
    def setUp(self) -> None:
        env_patch = patch.dict(os.environ, {"LOKARA_AI_MODEL_PATH": "/nonexistent/model.onnx"})
        env_patch.start()
        self.addCleanup(env_patch.stop)
        self.tmp = tempfile.TemporaryDirectory()
        self.ai_server = create_ai_server("127.0.0.1", 0)
        ai_port = self.ai_server.server_address[1]
        self.ai_thread = threading.Thread(target=self.ai_server.serve_forever, daemon=True)
        self.ai_thread.start()

        cfg = Settings(
            db_path=f"{self.tmp.name}/test.db",
            upload_dir=f"{self.tmp.name}/uploads",
            host="127.0.0.1",
            port=0,
            ai_service_url=f"http://127.0.0.1:{ai_port}",
        )
        self.app_server, self.service, self.conn = create_app_server(cfg)
        app_port = self.app_server.server_address[1]
        self.base_url = f"http://127.0.0.1:{app_port}"
        self.app_thread = threading.Thread(target=self.app_server.serve_forever, daemon=True)
        self.app_thread.start()

        ensure_user(self.conn, "Admin Utama", "admin@lokara.id", "AdminLokara#2026", "ADMIN")

    def tearDown(self) -> None:
        self.app_server.shutdown()
        self.app_server.server_close()
        self.ai_server.shutdown()
        self.ai_server.server_close()
        self.conn.close()
        self.tmp.cleanup()

    def test_full_citizen_ai_admin_public_flow(self) -> None:
        # 1. Citizen registers & analyzes photo via AI endpoint
        status, reg = _http_json(
            "POST",
            f"{self.base_url}/api/auth/register",
            {"name": "Nadia", "email": "nadia@example.com", "password": "Password123"},
        )
        self.assertEqual(status, 201)
        citizen_token = reg["token"]

        b64_img = _sample_pothole_b64()
        status, ai_preview = _http_json("POST", f"{self.base_url}/api/ai/analyze", {"image_base64": b64_img}, citizen_token)
        self.assertEqual(status, 200)
        self.assertTrue(ai_preview["available"])
        self.assertEqual(ai_preview["suggested_category"], "Jalan rusak")

        # 2. Citizen submits report
        status, created = _http_json(
            "POST",
            f"{self.base_url}/api/reports",
            {
                "title": "Jalan berlubang di Jl. Sam Ratulangi",
                "description": "Lubang cukup dalam di sebelah timur jalan.",
                "category_id": "jalan-berlubang",
                "region": "Palu Timur",
                "public_location_label": "Jl. Sam Ratulangi, Palu Timur",
                "latitude": -0.8965,
                "longitude": 119.8765,
                "image_base64": b64_img,
            },
            citizen_token,
        )
        self.assertEqual(status, 201)
        report_id = created["id"]
        self.assertEqual(created["ai_analysis"]["status"], "OK")

        # 3. Citizen cannot access admin endpoints (RBAC)
        status, _ = _http_json("GET", f"{self.base_url}/api/admin/dashboard", token=citizen_token)
        self.assertEqual(status, 403)

        # 4. Admin logs in, moderates image, sets priority, logs follow-up, completes report
        status, admin_login = _http_json(
            "POST",
            f"{self.base_url}/api/auth/login",
            {"email": "admin@lokara.id", "password": "AdminLokara#2026"},
        )
        self.assertEqual(status, 200)
        admin_token = admin_login["token"]

        img_id = created["images"][0]["id"]
        status, _ = _http_json("PATCH", f"{self.base_url}/api/admin/images/{img_id}", {"moderation_status": "APPROVED"}, admin_token)
        self.assertEqual(status, 200)

        status, _ = _http_json("PATCH", f"{self.base_url}/api/admin/reports/{report_id}", {"priority": "MEDIUM"}, admin_token)
        self.assertEqual(status, 200)

        status, _ = _http_json(
            "POST",
            f"{self.base_url}/api/admin/reports/{report_id}/follow-ups",
            {
                "responsible_party": "Tim Reaksi Cepat Jalan Palu Timur",
                "coordination_status": "SELESAI_DITAMBAL",
                "description": "Lubang telah ditambal aspal dingin.",
                "evidence_reference": "DOK-SLM-88",
                "confirmation_source": "Foto lapangan tim teknis",
            },
            admin_token,
        )
        self.assertEqual(status, 201)

        status, _ = _http_json(
            "PATCH",
            f"{self.base_url}/api/admin/reports/{report_id}/status",
            {"status": "SELESAI", "note": "Perbaikan telah dikonfirmasi dengan bukti."},
            admin_token,
        )
        self.assertEqual(status, 200)

        # 5. Public map, geospatial radius query, detail, and statistics reflect verified completion without PII
        status, pub_map = _http_json("GET", f"{self.base_url}/api/map/reports")
        self.assertEqual(status, 200)
        self.assertEqual(pub_map["total"], 1)

        status, near_map = _http_json("GET", f"{self.base_url}/api/map/reports?near_lat=-0.8966&near_lng=119.8766&radius_m=500")
        self.assertEqual(status, 200)
        self.assertEqual(near_map["total"], 1)
        self.assertIn("distance_meters", near_map["items"][0])

        status, pub_detail = _http_json("GET", f"{self.base_url}/api/reports/{created['report_code']}")
        self.assertEqual(status, 200)
        self.assertEqual(pub_detail["status"], "SELESAI")
        self.assertNotIn("reporter", pub_detail)

        status, stats = _http_json("GET", f"{self.base_url}/api/statistics")
        self.assertEqual(status, 200)
        self.assertEqual(stats["real_reports"]["total_completed"], 1)

        # 6. Approved image file is publicly downloadable over HTTP
        img_url = f"{self.base_url}{created['images'][0]['url']}"
        with urllib.request.urlopen(img_url, timeout=5) as resp:
            self.assertEqual(resp.status, 200)
            self.assertEqual(resp.headers["Content-Type"], "image/jpeg")

        # 7. CORS preflight + multipart/form-data report upload + DELETE + retention endpoint
        opt_req = urllib.request.Request(f"{self.base_url}/api/reports", method="OPTIONS")
        with urllib.request.urlopen(opt_req, timeout=5) as resp:
            self.assertEqual(resp.status, 204)
            self.assertEqual(resp.headers.get("Access-Control-Allow-Origin"), "*")
            self.assertIn("DELETE", resp.headers.get("Access-Control-Allow-Methods", ""))

        boundary = "----LokaraBoundary123"
        raw_jpg = base64.b64decode(b64_img)
        parts = [
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"title\"\r\n\r\nUpload multipart trotoar\r\n".encode(),
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"description\"\r\n\r\nDikirim lewat multipart form data untuk frontend.\r\n".encode(),
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"category_id\"\r\n\r\ntrotoar-rusak\r\n".encode(),
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"region\"\r\n\r\nMantikulore\r\n".encode(),
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"public_location_label\"\r\n\r\nTaman Vatulemo, Mantikulore\r\n".encode(),
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"latitude\"\r\n\r\n-0.8992\r\n".encode(),
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"longitude\"\r\n\r\n119.8835\r\n".encode(),
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"foto.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n".encode() + raw_jpg + b"\r\n",
            f"--{boundary}--\r\n".encode(),
        ]
        mp_body = b"".join(parts)
        mp_req = urllib.request.Request(
            f"{self.base_url}/api/reports",
            data=mp_body,
            headers={
                "Authorization": f"Bearer {citizen_token}",
                "Content-Type": f"multipart/form-data; boundary={boundary}",
            },
            method="POST",
        )
        with urllib.request.urlopen(mp_req, timeout=5) as resp:
            self.assertEqual(resp.status, 201)
            mp_created = json.loads(resp.read().decode("utf-8"))
            self.assertEqual(len(mp_created["images"]), 1)

        status, del_res = _http_json("DELETE", f"{self.base_url}/api/my/reports/{mp_created['id']}", token=citizen_token)
        self.assertEqual(status, 200)
        self.assertTrue(del_res["deleted"])

        status, ret_res = _http_json("POST", f"{self.base_url}/api/admin/maintenance/retention", {"retention_days": 365}, admin_token)
        self.assertEqual(status, 200)
        self.assertEqual(ret_res["retention_days"], 365)

        status, demo_admin_login = _http_json(
            "POST",
            f"{self.base_url}/api/auth/login",
            {"email": "adminjuri@lokara.id", "password": os.getenv("LOKARA_DEMO_PASSWORD", "LokaraDemo2026!")},
        )
        self.assertEqual(status, 200)
        self.assertEqual(demo_admin_login["user"]["role"], "ADMIN")


if __name__ == "__main__":
    unittest.main()
