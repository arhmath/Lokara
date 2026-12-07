# Lokara

Backend REST API, database, security/privacy layer, and AI Computer Vision service implementing `PRD_Civic_Issue_Reporting_Monitoring_v2.md` (excluding frontend).

## Run & Verify

```bash
# Run all unit and end-to-end HTTP tests
python3 -m unittest discover -s tests -v

# Run AI heuristic evaluation on synthetic benchmark or real labeled folder
python3 -m ai_service.evaluate
python3 -m ai_service.evaluate --dataset-dir path/to/labeled_photos

# Start AI service (port 8001) and Backend API (port 8000)
python3 -m ai_service.server
python3 -m lokara.server

# Or run with Docker Compose
docker compose up --build

# Optional: seed explicitly labeled demo data for Kota Palu regions
python3 -m lokara.seed
```

## Implementasi PRD (Non-Frontend)

- [x] **Section 5 & 7 — Wilayah Kota Palu & Kategori Awal:** Validasi 8 kecamatan Kota Palu (`Palu Timur`, `Palu Barat`, `Palu Selatan`, `Palu Utara`, `Mantikulore`, `Tatanga`, `Ulujadi`, `Tawaeli`) dan seeding 8 kategori awal (`Category` table).
- [x] **Section 7.1 — Prioritas Laporan:** Prioritas (`LOW`, `MEDIUM`, `HIGH`) default `null` saat laporan dibuat dan hanya dapat ditetapkan oleh admin.
- [x] **FR-01 — Autentikasi, Profil & RBAC:** Register (`CITIZEN` only), login JWT, logout dengan token revocation, update profil/password, dan proteksi endpoint `/api/admin/*`.
- [x] **FR-02 — Pembuatan Laporan & Validasi:** Validasi judul/deskripsi/kategori/lokasi, kode laporan unik `LKR-YYYYMMDD-XXXXXX`, validasi magic-byte foto (JPEG/PNG/WebP), batas ukuran, stripping EXIF, dan kompresi gambar.
- [x] **FR-03 — AI Computer Vision Service:** Service inferensi terpisah (`/analyze`, `/duplicates`) untuk pemeriksaan kualitas foto (`TOO_DARK`, `OVEREXPOSED`, `BLURRY`, `LOW_RESOLUTION`, `BLANK_OR_IRRELEVANT`), rekomendasi kategori awal (3 kelas prioritas), deteksi kandidat duplikat (jarak Haversine + kategori + waktu + kemiripan teks + dHash foto), serta harness evaluasi precision/recall/F1.
- [x] **FR-04 & 12.3 — Peta Publik & Privasi Lokasi:** Endpoint `/api/map/reports` dan `/api/reports`, penghapusan PII pelapor di endpoint publik, visibilitas `PUBLIC`/`GENERALIZED`/`RESTRICTED`, generalisasi koordinat, serta alternatif daftar tanpa koordinat.
- [x] **FR-05 & FR-06 — Daftar Warga & Detail Pelacakan:** Endpoint `/api/my/reports` dengan pencarian/filter status, detail pelacakan publik yang hanya menampilkan gambar `APPROVED` dan catatan publik.
- [x] **FR-07, FR-08, FR-09, FR-10 — Dashboard, Pengelolaan Admin, Status & Bukti Tindak Lanjut:** Dashboard ringkasan/distribusi/tren, audit log `ReportStatusHistory`, penegakan bukti terverifikasi sebelum status `SELESAI`, alasan wajib untuk `DITOLAK`/`DUPLIKAT`/`DALAM_PENANGANAN`, moderasi foto, manajemen kategori, dan pencatatan `FollowUp`.
- [x] **FR-11 & Section 15/21 — Statistik Publik & Data Demo Terlabel:** Endpoint `/api/statistics` membedakan diterima/diverifikasi/selesai dan memisahkan data nyata dengan data demo (`is_demo: true`).
- [x] **FR-12 — Notifikasi Dalam Aplikasi:** Notifikasi otomatis saat laporan dikirim, status berubah, atau ada catatan tindak lanjut publik (`/api/notifications`).
- [x] **NFR 12.2, 12.3 & 12.5 — Keamanan, Retensi & Reliabilitas:** Scrypt password hashing, `PersistentRateLimiter` berbasis database untuk auth/pelaporan (`429`), kontrol akses file terproteksi (`/api/files/{key}`), pembersihan retensi data + hapus laporan belum terverifikasi (`DELETE /api/my/reports/{id}`, `POST /api/admin/maintenance/retention`), CORS + `multipart/form-data` upload, dan fallback non-blocking saat layanan AI tidak tersedia.
- [x] **Database, Object Storage & Geospasial (PRD 13.3):** Adapter database portabel SQLite + PostgreSQL/Supabase (`LOKARA_DATABASE_URL`, `prepare_threshold=None`, auto-reconnect), indeks geospasial PostGIS (`idx_reports_geog`) + query `bbox` dan `near_lat`/`near_lng`/`radius_m`, `SupabaseObjectStorage` + `LocalObjectStorage` (`LOKARA_SUPABASE_URL`, `LOKARA_SUPABASE_SERVICE_KEY`, `LOKARA_SUPABASE_BUCKET`), `supabase/rls.sql`, `.env.example`, `requirements.txt`, `Dockerfile`, dan `docker-compose.yml`. Data access tetap menggunakan layer repository SQL terparameterisasi yang ringan tanpa ORM berat tambahan.
- [ ] **Frontend (Dikecualikan sesuai instruksi):** Landing page, UI peta 2D, form UI, dashboard UI, dan aset 3D isometric city.
