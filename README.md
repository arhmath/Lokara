# LOKARA — Platform Pelaporan & Pemantauan Fasilitas Publik Kota Palu

**LOKARA** adalah aplikasi web pelaporan dan pemantauan kerusakan fasilitas publik Kota Palu yang dibangun dalam arsitektur **monorepo** (Frontend React/Vite, Backend REST API Python, dan layanan AI Computer Vision ONNX).

Proyek ini disusun untuk **Web Application Competition TECHCOMFEST 2027** (_"Champions of the Deep: Pioneer of Ultimate Tech Core"_ — _"Dive into the Ultimate Tech Core of Digital Innovation"_).

---

## Kesesuaian Tema & Dampak (Sub-Tema 1)

- **Sub-Tema:** **Smart Governance & Public Service** (_Web Innovation for Efficient and Transparent Public Services_)
- **SDG Terkait:** **SDG 16 — Peace, Justice, and Strong Institutions**
- **Masalah yang Diselesaikan:** Laporan kerusakan infrastruktur publik sering tersebar di media sosial tanpa pelacakan status yang jelas, berisiko ganda, dan tidak transparan bagi warga.
- **Solusi yang Ditawarkan:**
  - Warga melaporkan kerusakan 7 kategori fasilitas publik beserta foto bukti dan titik lokasi peta (dengan fallback lokasi manual).
  - Admin melakukan verifikasi, moderasi foto publik, penetapan prioritas, pendeteksian duplikat, dan pembaruan status kronologis hingga bukti penyelesaian.
  - Publik dapat memantau laporan terverifikasi, peta sebaran, dan statistik agregat secara transparan tanpa mengekspos identitas pelapor.

---

## Arsitektur Monorepo & Teknologi

Seluruh komponen dikelola dalam satu repositori (`monorepo`):

| Layanan              | Lokasi        | Ringkasan Teknologi                                                                              | Dokumentasi                                    |
| :------------------- | :------------ | :----------------------------------------------------------------------------------------------- | :--------------------------------------------- |
| **Frontend**         | `src/`        | React 19, TypeScript, Vite, Tailwind CSS, MapLibre GL, Three.js / R3F                            | [`src/README.md`](src/README.md)               |
| **Backend API**      | `lokara/`     | Python REST API, PostgreSQL + PostGIS / SQLite, JWT + Redis (Upstash), Object Storage (Supabase) | [`lokara/README.md`](lokara/README.md)         |
| **AI Service**       | `ai_service/` | ONNX Runtime (`MobileNetV3`), cek kualitas foto, saran kategori awal, deteksi kandidat duplikat  | [`ai_service/README.md`](ai_service/README.md) |
| **Serverless Entry** | `api/`        | Handler deployment Vercel untuk REST API                                                         | [`api/index.py`](api/index.py)                 |

### Catatan Ketentuan Karya (Rulebook TECHCOMFEST 2027)

- **Orisinalitas & Teknologi:** Dibangun custom tanpa website builder atau template jadi, menggunakan React, TypeScript, Tailwind CSS, dan Python REST API.
- **Keamanan & Privasi Data Pengguna:**
  - Kata sandi di-hash, autentikasi memakai JWT dengan _token revocation_ & _rate limiting_ via Upstash Redis (fallback aman ke database).
  - Metadata EXIF foto dihapus otomatis saat unggah, foto awal wajib lolos moderasi admin sebelum tampil ke publik, dan koordinat dapat disamarkan sesuai pilihan visibilitas (`PUBLIC` / `GENERALIZED` / `RESTRICTED`).
- **Peran AI:** Layanan AI (`ai_service`) hanya memberikan saran kategori awal dan pemeriksaan kualitas/duplikat foto; keputusan validitas dan status laporan tetap berada di tangan admin.

---

## Fitur Utama & Pengalaman Pengguna (UI/UX)

- **Publik:** Beranda interaktif 3D Kota Palu, peta sebaran laporan (`/map`), daftar laporan publik (`/reports`), statistik agregat (`/statistics`), dan dokumentasi API interaktif (`/docs`).
- **Warga (`/dashboard`):** Ringkasan aktivitas, buat laporan dengan saran AI awal & progres unggah foto (`/dashboard/reports/create`), pelacakan status 5 tahap, notifikasi pembaruan, pengaturan privasi/tema, profil & ganti kata sandi, serta pemulihan akses (`/forget`).
- **Admin (`/admin`):** Pusat kendali antrean, meja verifikasi & moderasi foto (`/admin/reports`), analitik daerah/kategori (`/admin/statistics`), pengelolaan kategori AI (`/admin/categories`), serta pengaturan konsol & retensi data (`/admin/settings`).
- **Desain Adaptif:** Mendukung **Light & Dark Mode**, tata letak responsif desktop/mobile, _skeleton loader_, _popup toast notification_, dan dukungan `prefers-reduced-motion`.

---

## Akses Cepat Demo Penjurian

Pada halaman `/login`, tersedia panel **Akses Cepat Demo Lomba** untuk mencoba kedua peran secara langsung (atau login manual):

| Peran          | Email                 | Kata Sandi        | Ruang Kerja  |
| :------------- | :-------------------- | :---------------- | :----------- |
| **Warga Demo** | `juri@lokara.id`      | `LokaraDemo2026!` | `/dashboard` |
| **Admin Demo** | `adminjuri@lokara.id` | `LokaraDemo2026!` | `/admin`     |

---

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

---

## Verifikasi & Evaluasi

```bash
# Unit & end-to-end HTTP test backend, Redis cache, keamanan, dan AI (29 tes)
NO_PROXY=127.0.0.1 python3 -m unittest discover -s tests -v

# Type-check dan build produksi frontend
npm run build

# Evaluasi model AI (sintetis default atau folder dataset nyata)
python3 -m ai_service.evaluate
python3 -m ai_service.evaluate --dataset-dir path/to/labeled_photos

# Training offline model ONNX (membutuhkan torch & torchvision)
python3 -m ai_service.train_onnx --dataset-dir path/to/train_dataset --output models/lokara_classifier.onnx
```

---

## Tim & Kontributor

| Nama / Username                 | Profil GitHub                                        | Peran                                                                                                       |
| :------------------------------ | :--------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- |
| **Arham Athillah** (`@arhmath`) | [github.com/arhmath](https://github.com/arhmath)     | Project Manager & 3D Frontend Lead (UI/UX, React/Three.js/R3F)                                              |
| **zaaammmmm** (`@zaaammmmm`)    | [github.com/zaaammmmm](https://github.com/zaaammmmm) | AI Service, Backend, Routing & Core Database Engineer (ONNX Computer Vision, Redis Caching & Auth/UX Flows) |
