# Lokara Frontend (`src/`)

Antarmuka web aplikasi pelaporan dan pemantauan kerusakan fasilitas publik Kota Palu berbasis React, TypeScript, Vite, Tailwind CSS v4, MapLibre GL, dan Three.js / React Three Fiber.

## Prasyarat & Menjalankan

Pastikan backend (`python3 -m lokara.server` di port `8000`) sudah berjalan agar proxy `/api` aktif.

```bash
npm install
npm run dev      # Menjalankan dev server Vite (proxy /api -> http://127.0.0.1:8000)
npm run build    # Type-check TypeScript (tsc --noEmit) dan build produksi ke dist/
npm run preview  # Pratinjau hasil build produksi
```

Konfigurasi proxy berada pada [`vite.config.ts`](../vite.config.ts).

## Struktur Direktori

- `pages/` — Halaman publik, area warga, dan konsol admin:
  - `Landing.tsx` — Halaman utama dengan diorama 3D kota isometrik (plus fallback non-WebGL).
  - `Browse.tsx` — Daftar laporan publik (`/reports`) dan peta 2D (`/map`) beserta alternatif daftar aksesibel.
  - `Statistics.tsx` — Halaman statistik publik (`/statistics`) yang memisahkan laporan nyata dan data simulasi.
  - `Auth.tsx` — Halaman masuk (`/login`) dan registrasi warga (`/register`).
  - `Dashboard.tsx`, `CitizenPages.tsx`, `Create.tsx` — Ringkasan warga, daftar laporan pribadi, peta sekitar, notifikasi, profil, dan form pelaporan dengan analisis AI.
  - `Detail.tsx` — Detail laporan, riwayat status, tindak lanjut, bukti foto, dan hapus laporan milik sendiri.
  - `AdminDashboard.tsx`, `AdminPages.tsx` — Dashboard admin, verifikasi laporan, manajemen kategori & AI, analitik, serta pengaturan & retensi server.
- `components/` — Komponen UI bersama (`ui.tsx`), peta 2D (`ReportMap.tsx`, `ui/map.tsx`), scene 3D (`CityScene.tsx`, `CityJourney.tsx`, `CategoryShelf.tsx`, `twin3d/`), dan komponen dashboard (`dashboard/`).
- `lib/` — Client HTTP dan token JWT (`api.ts`), konteks autentikasi (`auth.tsx`), state/API store laporan & notifikasi (`store.ts`), dan tema terang/gelap (`theme.tsx`).
- `data.ts` — Konstanta domain Kota Palu (8 kecamatan, 8 kategori, status, prioritas, palet badge).

## Routing Utama

- **Publik:** `/`, `/map`, `/reports`, `/reports/:id`, `/statistics`, `/login`, `/register`
- **Warga (`CITIZEN`):** `/dashboard`, `/dashboard/reports`, `/dashboard/reports/create`, `/dashboard/reports/:id`, `/dashboard/map`, `/dashboard/notifications`, `/dashboard/profile`
- **Admin (`ADMIN`):** `/admin`, `/admin/reports`, `/admin/reports/:id`, `/admin/categories`, `/admin/statistics`, `/admin/settings`

## Catatan Teknis

- Token JWT disimpan di `localStorage` (`lokara.token.v1`) dan dikirim lewat header `Authorization: Bearer <token>`.
- Foto yang diunggah diproses ulang di browser (resize + strip EXIF) sebelum dikirim ke `POST /api/ai/analyze` dan `POST /api/reports`.
- Komponen `<AuthImg>` di `components/ui.tsx` mengambil gambar terproteksi (`/api/files/{key}`) dengan header otorisasi untuk pemilik laporan dan admin saat foto masih berstatus `PENDING` atau laporan `RESTRICTED`.
- Animasi transisi zona dan scene 3D menghormati preferensi `prefers-reduced-motion`.
