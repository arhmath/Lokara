"""Explicitly labeled demo seed data for DIY pilot regions (PRD Section 5, 15, 21)."""

import sqlite3
import uuid

from lokara.db import create_connection, init_db, utc_now_iso
from lokara.security import hash_password
from lokara.services import LokaraService
from lokara.config import Settings


def ensure_user(conn: sqlite3.Connection, name: str, email: str, password: str, role: str) -> str:
    row = conn.execute("SELECT id FROM users WHERE email = ?", (email.lower(),)).fetchone()
    if row:
        return row["id"]
    uid = str(uuid.uuid4())
    now = utc_now_iso()
    conn.execute(
        """
        INSERT INTO users (id, name, email, password_hash, role, phone, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, NULL, ?, ?)
        """,
        (uid, name, email.lower(), hash_password(password), role, now, now),
    )
    conn.commit()
    return uid


def seed_demo_data(service: LokaraService) -> dict:
    """Seed sample DIY reports across all 5 regions with is_demo=True clearly marked."""
    admin_id = ensure_user(service.conn, "Admin Lokara (Demo)", "admin.demo@lokara.local", "DemoAdmin#2026", "ADMIN")
    citizen_id = ensure_user(service.conn, "Warga Demo", "warga.demo@lokara.local", "DemoWarga#2026", "CITIZEN")

    existing_demo = service.conn.execute("SELECT COUNT(*) FROM reports WHERE is_demo = 1").fetchone()[0]
    if existing_demo > 0:
        return {"seeded": False, "existing_demo_reports": existing_demo, "admin_id": admin_id, "citizen_id": citizen_id}

    samples = [
        ("Jalan berlubang di Jalan Kaliurang KM 7", "Lubang cukup lebar di lajur kiri arah utara, tergenang saat hujan.", "jalan-berlubang", "Kabupaten Sleman", "Jalan Kaliurang KM 7, Sleman", -7.7392, 110.3886),
        ("Retakan memanjang Jalan Malioboro selatan", "Permukaan aspal retak dan mulai terkelupas di dekat area penyeberangan.", "retakan-jalan", "Kota Yogyakarta", "Koridor Malioboro Selatan, Kota Yogyakarta", -7.7956, 110.3656),
        ("Trotoar rusak di Jalan Parangtritis", "Conblock trotoar ambles dan tidak rata untuk pejalan kaki.", "trotoar-rusak", "Kabupaten Bantul", "Jalan Parangtritis KM 5, Bantul", -7.8481, 110.3612),
        ("Lampu penerangan jalan mati di Wates", "Dua lampu penerangan jalan umum padam sejak tiga malam terakhir.", "lampu-jalan-mati", "Kabupaten Kulon Progo", "Jalan Brigjen Katamso, Wates, Kulon Progo", -7.8576, 110.1583),
        ("Drainase tersumbat di Wonosari", "Saluran air di tepi jalan tertutup sedimen dan menyebabkan genangan.", "drainase-tersumbat", "Kabupaten Gunungkidul", "Jalan Baron, Wonosari, Gunungkidul", -7.9667, 110.6025),
    ]

    created_codes = []
    for title, desc, cat_slug, region, loc_label, lat, lon in samples:
        rep = service.create_report(
            user_id=citizen_id,
            title=title,
            description=desc,
            category_id=cat_slug,
            region=region,
            public_location_label=loc_label,
            latitude=lat,
            longitude=lon,
            visibility="PUBLIC",
            image_bytes=None,
            is_demo=True,
        )
        created_codes.append(rep["report_code"])

    return {"seeded": True, "created_codes": created_codes, "admin_id": admin_id, "citizen_id": citizen_id}


if __name__ == "__main__":
    cfg = Settings()
    cfg.ensure_dirs()
    conn = create_connection(cfg.db_path)
    init_db(conn)
    svc = LokaraService(conn, cfg)
    print(seed_demo_data(svc))
