# Lokara

Platform pelaporan dan pemantauan kerusakan fasilitas publik Kota Palu (Frontend React/Vite, Backend REST API Python, dan AI Computer Vision service) yang mengimplementasikan `docs/PRD_Civic_Issue_Reporting_Monitoring_v2.md`.

## Dokumentasi per Layanan

- **Frontend:** [`src/README.md`](src/README.md) — React, TypeScript, Vite, MapLibre GL, Three.js / R3F, dan routing publik/warga/admin.
- **Backend:** [`lokara/README.md`](lokara/README.md) — REST API, SQLite/PostgreSQL + PostGIS, autentikasi JWT, RBAC, dan blur privasi foto.
- **AI Service:** [`ai_service/README.md`](ai_service/README.md) — Cek kualitas foto, klasifikasi ONNX / heuristik, deteksi duplikat, evaluasi, dan training offline.

## Menjalankan Proyek (Lokal)

Jalankan AI service, backend, dan frontend pada tiga terminal terpisah:

```bash
# 1. Instal dependensi Python & Node
pip install -r requirements.txt
npm install

# 2. Jalankan AI service (port 8001)
python3 -m ai_service.server

# 3. Jalankan Backend API (port 8000)
python3 -m lokara.server

# 4. Jalankan Frontend dev server (proxy /api -> http://127.0.0.1:8000)
npm run dev
```

Opsi tambahan:

```bash
# Isi data demo Kota Palu berlabel (is_demo=True)
LOKARA_SEED_ADMIN_PASSWORD=... LOKARA_SEED_CITIZEN_PASSWORD=... python3 -m lokara.seed

# Jalankan PostgreSQL + AI service + Backend via Docker Compose
docker compose up --build
```

## Verifikasi & Evaluasi

```bash
# Unit & end-to-end HTTP test backend + AI (24 tes)
NO_PROXY=127.0.0.1 python3 -m unittest discover -s tests -v

# Type-check dan build produksi frontend
npm run build

# Evaluasi model AI (sintetis default atau folder dataset nyata)
python3 -m ai_service.evaluate
python3 -m ai_service.evaluate --dataset-dir path/to/labeled_photos

# Training offline 1 model ONNX (membutuhkan torch & torchvision)
python3 -m ai_service.train_onnx --dataset-dir path/to/train_dataset --output models/lokara_classifier.onnx
```
