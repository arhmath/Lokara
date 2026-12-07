# Lokara Backend (`lokara/`)

REST API HTTP server, lapisan database portabel (SQLite / PostgreSQL + PostGIS), kontrol akses berbasis role (RBAC), rate limiting, penyimpanan bukti foto dengan blur privasi otomatis, serta klien AI untuk platform Lokara Kota Palu.

## Prasyarat & Menjalankan

```bash
pip install -r requirements.txt

# Jalankan server backend (default http://127.0.0.1:8000)
python3 -m lokara.server

# Opsional: isi data demo berlabel untuk Kota Palu
LOKARA_SEED_ADMIN_PASSWORD=... LOKARA_SEED_CITIZEN_PASSWORD=... python3 -m lokara.seed

# Jalankan seluruh unit & integration test (24 tes)
NO_PROXY=127.0.0.1 python3 -m unittest discover -s tests -v
```

Untuk menjalankan bersama PostgreSQL dan `ai_service` menggunakan Docker:

```bash
docker compose up --build
```

## Konfigurasi Environment

Variabel lingkungan dibaca dari [`config.py`](config.py) (lihat [`.env.example`](../.env.example)):

- `LOKARA_HOST`, `LOKARA_PORT` — Host dan port server HTTP (default `127.0.0.1:8000`).
- `LOKARA_DATABASE_URL` — DSN PostgreSQL/Supabase (`postgresql://...`). Jika kosong, memakai SQLite pada `LOKARA_DB_PATH` (`data/lokara.db`).
- `LOKARA_ENABLE_POSTGIS` — Aktifkan ekstensi dan indeks GIST PostGIS saat memakai PostgreSQL (`true`).
- `LOKARA_UPLOAD_DIR`, `LOKARA_MAX_UPLOAD_BYTES` — Direktori upload lokal (`data/uploads`) dan batas ukuran file (`5242880` byte / 5 MB).
- `LOKARA_SUPABASE_URL`, `LOKARA_SUPABASE_SERVICE_KEY`, `LOKARA_SUPABASE_BUCKET` — Opsional untuk menyimpan bukti foto ke Supabase Storage bucket privat (jalankan [`supabase/rls.sql`](../supabase/rls.sql) di Supabase SQL Editor).
- `LOKARA_JWT_SECRET`, `LOKARA_JWT_EXP_SECONDS` — Kunci HS256 JWT dan masa berlaku token (`86400` detik).
- `LOKARA_AI_URL`, `LOKARA_AI_TIMEOUT` — Alamat layanan `ai_service` (`http://127.0.0.1:8001`) dan timeout (`2.0` detik).
- `LOKARA_AUTH_RATE_LIMIT`, `LOKARA_REPORT_RATE_LIMIT`, `LOKARA_RATE_WINDOW_SECONDS` — Batas rate limiter persisten di database.
- `LOKARA_CORS_ORIGINS` — Daftar origin CORS yang diizinkan.

## Struktur Modul

- `server.py` — HTTP handler (`ThreadingHTTPServer`), parsing JSON & `multipart/form-data`, CORS, RBAC, dan routing `/api/*`.
- `services.py` — Logika bisnis inti (autentikasi, pelaporan, filter geospasial `bbox`/radius Haversine, moderasi, tindak lanjut, statistik, notifikasi, dan retensi data).
- `db.py` — Skema SQL, adapter SQLite & `psycopg` (auto-reconnect + terjemahan placeholder `?` ke `%s`), dan inisialisasi kategori/pengaturan awal.
- `security.py` — Hashing password `scrypt`, pembuatan/verifikasi JWT, dan `PersistentRateLimiter` berbasis database.
- `storage.py` — Validasi magic-byte (JPEG/PNG/WebP), strip EXIF, kompresi, blur privasi wajah & pelat nomor berbasis OpenCV Haar cascades (`blur_sensitive_regions`), dHash, serta `LocalObjectStorage` / `SupabaseObjectStorage`.
- `ai_client.py` — Klien HTTP menuju `ai_service` dengan fallback non-blocking saat layanan AI tidak tersedia.
- `constants.py` — 8 kecamatan Kota Palu (`PALU_REGIONS`), 8 kategori awal, 7 status laporan, prioritas, dan visibilitas.
- `seed.py` — Pengisian akun dan 5 laporan demo berlabel `is_demo=True` di Kota Palu.

## Ringkasan Endpoint API

- **Meta & Kategori:** `GET /api/health`, `GET /api/meta`, `GET /api/categories`
- **Autentikasi & Profil:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me`
- **Publik & File:** `GET /api/reports`, `GET /api/map/reports`, `GET /api/reports/{id}`, `GET /api/statistics`, `GET /api/files/{key}`
- **Warga (`CITIZEN`):** `POST /api/ai/analyze`, `POST /api/reports`, `GET /api/my/reports`, `GET /api/my/reports/{id}`, `DELETE /api/my/reports/{id}`, `GET /api/notifications`, `POST /api/notifications/{id}/read`, `POST /api/notifications/read-all`
- **Admin (`ADMIN`):** `GET /api/admin/dashboard`, `GET /api/admin/statistics`, `GET /api/admin/reports`, `GET /api/admin/reports/{id}`, `PATCH /api/admin/reports/{id}`, `PATCH /api/admin/reports/{id}/status`, `POST /api/admin/reports/{id}/follow-ups`, `POST /api/admin/reports/{id}/images`, `PATCH /api/admin/images/{id}`, `GET /api/admin/categories`, `POST /api/admin/categories`, `PATCH /api/admin/categories/{id}`, `GET /api/admin/settings`, `PATCH /api/admin/settings`, `POST /api/admin/maintenance/retention`

## Aturan Domain & Keamanan

- Endpoint publik menyembunyikan identitas pelapor, laporan berstatus `RESTRICTED`, foto yang belum `APPROVED`, serta membulatkan koordinat laporan `GENERALIZED`.
- Status `SELESAI` ditolak oleh server apabila belum ada foto `COMPLETION` yang disetujui (`APPROVED`) atau catatan `follow_ups` yang memiliki bukti/sumber konfirmasi.
- Status `DUPLIKAT` wajib menyertakan `duplicate_of_report_id` yang valid; `DITOLAK`, `DALAM_PENANGANAN`, dan `SELESAI` wajib menyertakan catatan deskriptif.
