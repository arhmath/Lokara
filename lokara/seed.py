"""Explicitly labeled demo seed data for Kota Palu pilot regions (PRD Section 5, 15, 21)."""

import os
import secrets
import uuid

from lokara.db import create_connection, init_db, utc_now_iso
from lokara.security import hash_password
from lokara.services import LokaraService
from lokara.config import Settings


def ensure_user(conn, name: str, email: str, password: str, role: str) -> str:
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


def seed_demo_data(
    service: LokaraService,
    admin_password: str | None = None,
    citizen_password: str | None = None,
) -> dict:
    """Seed sample Kota Palu reports across pilot districts with is_demo=True clearly marked."""
    admin_pw = admin_password or os.getenv("LOKARA_SEED_ADMIN_PASSWORD") or secrets.token_urlsafe(12)
    citizen_pw = citizen_password or os.getenv("LOKARA_SEED_CITIZEN_PASSWORD") or secrets.token_urlsafe(12)
    judge_pw = os.getenv("LOKARA_DEMO_PASSWORD", "LokaraDemo2026!")
    admin_id = ensure_user(service.conn, "Admin Lokara (Demo)", "admin@lokara.id", admin_pw, "ADMIN")
    citizen_id = ensure_user(service.conn, "Warga Demo", "warga@lokara.id", citizen_pw, "CITIZEN")
    ensure_user(service.conn, "Juri Lomba (Demo)", "juri@lokara.id", judge_pw, "CITIZEN")
    ensure_user(service.conn, "Admin Juri (Demo)", "adminjuri@lokara.id", judge_pw, "ADMIN")

    existing_demo = service.conn.execute("SELECT COUNT(*) AS cnt FROM reports WHERE is_demo = 1").fetchone()["cnt"]
    if existing_demo > 0:
        return {"seeded": False, "existing_demo_reports": existing_demo, "admin_id": admin_id, "citizen_id": citizen_id}

    samples = [
        ("Jalan berlubang di Jl. Sam Ratulangi", "Lubang cukup lebar di lajur kiri dekat simpang lampu merah, tergenang saat hujan.", "jalan-berlubang", "Palu Timur", "Jl. Sam Ratulangi, Palu Timur", -0.8965, 119.8765),
        ("Retakan aspal Jl. Soekarno-Hatta", "Permukaan aspal retak memanjang dan mulai terkelupas di dekat area kampus.", "jalan-berlubang", "Mantikulore", "Jl. Soekarno-Hatta, Mantikulore", -0.8810, 119.8920),
        ("Trotoar rusak area Taman Vatulemo", "Conblock trotoar dan guiding block terangkat akibat akar pohon.", "trotoar-rusak", "Mantikulore", "Area Taman Vatulemo, Mantikulore", -0.8992, 119.8835),
        ("Lampu penerangan jalan mati di Jl. Moh. Hatta", "Empat titik lampu penerangan jalan padam sejak dua malam terakhir.", "lampu-jalan-mati", "Palu Timur", "Jl. Moh. Hatta, Palu Timur", -0.8925, 119.8780),
        ("Drainase tersumbat di Jl. Diponegoro", "Saluran air di tepi jalan tertutup sedimen dan menyebabkan genangan saat hujan.", "drainase-tersumbat", "Palu Barat", "Jl. Diponegoro, Palu Barat", -0.8895, 119.8580),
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
    conn = create_connection(cfg.effective_dsn())
    init_db(conn)
    svc = LokaraService(conn, cfg)
    print(seed_demo_data(svc))
