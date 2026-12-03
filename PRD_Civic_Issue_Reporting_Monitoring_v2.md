# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# Civic Issue Reporting & Monitoring Platform
**Versi:** 2.0  
**Tanggal:** 2 Desember 2026  
**Status:** Draft untuk pengembangan kompetisi TECHCOMFEST 2027  
**Wilayah awal:** Daerah Istimewa Yogyakarta (DIY)  
**Konsep visual:** 3D Isometric Miniature City  
**Tagline kerja:** *A better city starts with a report.*

---

## 1. Ringkasan Produk

Civic Issue Reporting & Monitoring Platform adalah aplikasi web yang memungkinkan masyarakat melaporkan kerusakan fasilitas publik dan memantau perkembangan penanganannya. Admin menggunakan platform untuk memverifikasi laporan, menentukan prioritas, mengoordinasikan tindak lanjut dengan pihak atau tim terkait, serta memperbarui status secara transparan.

Produk berfokus pada masalah sehari-hari yang ditemukan di lingkungan perkotaan maupun wilayah permukiman, seperti jalan berlubang, trotoar rusak, lampu jalan mati, saluran drainase tersumbat, rambu rusak, dan penumpukan sampah di ruang publik.

Platform tidak berhenti pada pengumpulan aduan. Tujuan utamanya adalah membuat setiap laporan memiliki status, riwayat penanganan, dan informasi tindak lanjut yang dapat dipantau.

### 1.1 Pernyataan nilai

**Dari laporan warga menjadi tindak lanjut yang dapat dipantau.**

### 1.2 Konsep teknologi

- **AI Computer Vision:** membantu mengenali kategori kerusakan dari foto, memeriksa kualitas gambar, dan memberi rekomendasi kemungkinan laporan duplikat.
- **3D Isometric Miniature City:** menjadi identitas visual dan pengalaman interaktif pada landing page serta elemen ilustrasi.
- **Peta 2D interaktif:** digunakan untuk melihat lokasi laporan secara akurat dan praktis.
- **Dashboard operasional:** membantu admin memverifikasi, memprioritaskan, dan memantau penanganan laporan.

> Catatan: Istilah Web3/blockchain tidak menjadi bagian dari rancangan produk ini. Kebutuhan visual 3D dipenuhi melalui teknologi grafis 3D web. Data utama tetap disimpan pada basis data aplikasi.

---

## 2. Latar Belakang Masalah

Kerusakan fasilitas publik sering kali ditemukan langsung oleh masyarakat, tetapi proses pelaporan dan pemantauannya dapat tersebar melalui berbagai kanal, misalnya pesan pribadi, media sosial, atau aduan informal. Kondisi ini dapat menimbulkan beberapa masalah:

1. Informasi kerusakan tidak terkumpul dalam satu sistem yang terstruktur.
2. Lokasi dan bukti kerusakan terkadang tidak disampaikan secara lengkap.
3. Warga kesulitan mengetahui apakah laporan sudah diterima, diverifikasi, atau ditindaklanjuti.
4. Admin atau pengelola kesulitan memetakan laporan berdasarkan kategori, lokasi, dan tingkat prioritas.
5. Informasi penyelesaian laporan belum tentu terdokumentasi dengan baik.

Platform ini dirancang sebagai sarana pencatatan dan pemantauan laporan yang terstruktur. Platform tidak mengklaim dapat menggantikan kanal pengaduan resmi pemerintah atau menjamin perbaikan oleh instansi tertentu tanpa kerja sama yang benar-benar tersedia.

---

## 3. Tujuan Produk

### 3.1 Tujuan utama

1. Memudahkan warga menyampaikan laporan kerusakan fasilitas publik.
2. Membantu admin mengelola dan memverifikasi laporan secara terstruktur.
3. Memberikan informasi status dan riwayat penanganan kepada pelapor.
4. Menyediakan peta sebaran masalah fasilitas publik.
5. Memanfaatkan AI untuk membantu proses klasifikasi awal laporan berbasis foto.
6. Meningkatkan keterlacakan proses melalui riwayat perubahan status dan bukti tindak lanjut.

### 3.2 Bukan tujuan MVP

- Menggantikan sistem pengaduan resmi pemerintah.
- Menjamin setiap laporan akan diperbaiki.
- Mengirim petugas lapangan secara otomatis.
- Menentukan tingkat bahaya atau keselamatan infrastruktur secara otomatis menggunakan AI.
- Menyediakan sistem pembayaran, token, NFT, atau blockchain.
- Menangani seluruh jenis persoalan sosial, kriminal, atau keadaan darurat.

---

## 4. Target Pengguna

### 4.1 Warga (pelapor)

Masyarakat yang menemukan kerusakan fasilitas publik dan ingin melaporkannya serta memantau perkembangan laporan.

Kebutuhan:
- Membuat laporan dengan cepat.
- Mengunggah foto dan menentukan lokasi.
- Mengetahui status laporan.
- Melihat laporan lain di sekitar wilayahnya.
- Mendapatkan informasi jika ada perubahan status.

### 4.2 Admin (pengelola platform)

Petugas atau operator yang bertanggung jawab mengelola laporan di dalam platform.

Kebutuhan:
- Melihat laporan masuk.
- Memeriksa kelengkapan dan validitas awal laporan.
- Mengelola kategori, prioritas, dan status.
- Mencatat pihak/tim yang menerima tindak lanjut.
- Memperbarui laporan dengan catatan dan bukti.
- Melihat ringkasan dan sebaran laporan.

### 4.3 Tim pelaksana / pihak terkait (aktor operasional eksternal)

Pihak yang benar-benar melakukan pemeriksaan atau perbaikan di lapangan. Pada MVP, aktor ini **tidak wajib memiliki akun atau dashboard tersendiri**.

Alur MVP:
1. Admin menentukan laporan yang perlu ditindaklanjuti.
2. Admin berkoordinasi dengan pihak/tim terkait melalui proses di luar aplikasi.
3. Admin mencatat penugasan atau informasi tindak lanjut.
4. Tim/pihak terkait mengirimkan perkembangan dan bukti kepada admin.
5. Admin memeriksa bukti dan memperbarui status laporan.

Pengembangan berikutnya dapat menyediakan akun khusus Tim Pelaksana agar mereka dapat menerima tugas, mengunggah foto sebelum/sesudah, dan memperbarui progres langsung.

---

## 5. Cakupan Wilayah

Wilayah awal produk adalah **Daerah Istimewa Yogyakarta (DIY)**:
- Kota Yogyakarta
- Kabupaten Sleman
- Kabupaten Bantul
- Kabupaten Kulon Progo
- Kabupaten Gunungkidul

Untuk implementasi awal, pengujian dapat dibatasi pada satu atau beberapa wilayah pilot. Perluasan cakupan dilakukan setelah proses operasional dan kualitas data memadai.

---

## 6. Ruang Lingkup Produk

### 6.1 Termasuk dalam MVP

- Landing page publik.
- Registrasi dan login warga.
- Pengiriman laporan kerusakan fasilitas publik.
- Unggah foto bukti.
- Penentuan lokasi pada peta.
- Rekomendasi kategori awal menggunakan AI untuk kategori yang didukung.
- Daftar dan detail laporan.
- Peta laporan publik.
- Pelacakan status laporan.
- Dashboard admin.
- Verifikasi dan pengelolaan laporan.
- Pencatatan tindak lanjut dan bukti penyelesaian.
- Statistik dasar.
- Riwayat perubahan status.

### 6.2 Di luar MVP

- Integrasi langsung dengan API instansi pemerintah, kecuali kerja sama dan akses resmi telah tersedia.
- Penugasan otomatis kepada dinas atau petugas.
- Aplikasi mobile native.
- Chat real-time antara warga dan petugas.
- Pembayaran atau donasi.
- Sistem reputasi/leaderboard warga.
- AI yang memutuskan laporan benar atau salah secara otomatis.
- Model 3D seluruh wilayah DIY.
- Navigasi 3D sebagai pengganti peta operasional.

---

## 7. Kategori Laporan

Kategori awal yang dapat dipilih warga:

1. Jalan berlubang.
2. Retakan atau kerusakan permukaan jalan.
3. Trotoar atau jalur pedestrian rusak.
4. Lampu penerangan jalan tidak berfungsi.
5. Drainase tersumbat atau rusak.
6. Rambu atau fasilitas lalu lintas rusak.
7. Penumpukan sampah di area publik.
8. Kerusakan fasilitas umum lainnya.

Kategori dapat dikembangkan berdasarkan kebutuhan dan kemampuan verifikasi.

### 7.1 Prioritas laporan

Prioritas ditentukan oleh admin berdasarkan informasi yang tersedia, bukan hanya prediksi AI.

- Rendah: kerusakan ringan dan tidak terlihat mendesak.
- Sedang: mengganggu kenyamanan atau akses.
- Tinggi: berpotensi menimbulkan gangguan atau risiko lebih besar dan perlu ditinjau lebih cepat.

Prioritas bukan penilaian keselamatan resmi. Jika terdapat kondisi darurat atau ancaman langsung, pengguna harus diarahkan menghubungi layanan darurat/otoritas yang berwenang, bukan mengandalkan aplikasi ini.

---

## 8. Kebutuhan Fungsional

### FR-01 — Autentikasi dan akun warga

Sistem harus:
- Menyediakan registrasi akun.
- Menyediakan login dan logout.
- Menyimpan profil dasar warga.
- Menyediakan pengaturan profil sederhana.
- Membatasi akses dashboard admin berdasarkan role.

Data profil minimum:
- Nama tampilan.
- Email.
- Password yang di-hash oleh sistem autentikasi.
- Tanggal pembuatan akun.

Nomor telepon dapat menjadi opsional jika benar-benar diperlukan untuk tindak lanjut. Jangan meminta data pribadi yang tidak dibutuhkan.

### FR-02 — Membuat laporan

Warga dapat membuat laporan dengan data:
- Judul laporan.
- Kategori.
- Deskripsi.
- Foto bukti.
- Lokasi pada peta atau koordinat yang dipilih.
- Waktu laporan yang tercatat sistem.

Validasi:
- Foto harus memiliki format dan ukuran yang diizinkan.
- Deskripsi memiliki batas panjang yang wajar.
- Lokasi wajib tersedia untuk laporan yang ditampilkan di peta.
- Sistem menampilkan pratinjau sebelum laporan dikirim.

### FR-03 — AI Computer Vision

AI berfungsi sebagai asisten klasifikasi awal, bukan pengambil keputusan final.

Fitur yang direncanakan:
1. Mengidentifikasi kemungkinan kategori kerusakan dari foto.
2. Memberikan rekomendasi kategori kepada warga atau admin.
3. Memeriksa kualitas dasar foto, seperti terlalu gelap, buram, atau tidak relevan.
4. Membantu mendeteksi kemungkinan laporan duplikat menggunakan kombinasi lokasi, kategori, waktu, deskripsi, dan kemiripan foto.

Prioritas kategori untuk model awal:
- Jalan berlubang.
- Retakan jalan.
- Trotoar rusak.

Kategori lain tetap dapat dilaporkan secara manual.

Ketentuan:
- Hasil AI ditampilkan sebagai rekomendasi beserta tingkat keyakinan jika tersedia.
- Warga dapat mengubah kategori yang disarankan.
- Admin tetap melakukan verifikasi.
- Confidence score bukan bukti bahwa laporan benar.
- Jangan menyatakan akurasi model sebelum diuji dengan dataset evaluasi yang relevan.
- Foto warga harus diproses dan disimpan dengan memperhatikan privasi.

### FR-04 — Peta laporan publik

Sistem menyediakan peta 2D interaktif yang menampilkan laporan yang boleh dipublikasikan.

Fitur:
- Marker berdasarkan lokasi laporan.
- Warna atau ikon berdasarkan kategori/status.
- Filter kategori.
- Filter status.
- Pencarian area atau lokasi.
- Popup ringkas ketika marker dipilih.
- Tautan menuju detail laporan.

Privasi lokasi:
- Jangan menampilkan alamat rumah atau lokasi sensitif secara presisi.
- Untuk laporan di area privat atau sensitif, admin dapat membatasi visibilitas atau menggeneralisasi posisi marker.
- Peta harus memiliki alternatif tampilan daftar agar tetap dapat digunakan oleh semua pengguna.

### FR-05 — Daftar laporan warga

Warga dapat:
- Melihat laporan miliknya.
- Mencari laporan berdasarkan judul atau kode.
- Memfilter berdasarkan status.
- Membuka detail laporan.
- Melihat catatan dan riwayat status yang dipublikasikan.

### FR-06 — Detail dan pelacakan laporan

Detail laporan menampilkan:
- Kode laporan.
- Judul dan kategori.
- Foto yang telah disetujui untuk ditampilkan.
- Deskripsi.
- Area/lokasi yang aman untuk dipublikasikan.
- Waktu laporan.
- Status terkini.
- Riwayat perubahan status.
- Catatan tindak lanjut publik.
- Bukti penyelesaian jika tersedia dan telah diverifikasi admin.

### FR-07 — Dashboard admin

Dashboard menampilkan:
- Total laporan.
- Laporan baru/menunggu verifikasi.
- Laporan terverifikasi.
- Laporan dalam penanganan.
- Laporan selesai.
- Laporan ditolak atau ditandai duplikat.
- Grafik tren laporan.
- Distribusi laporan berdasarkan kategori dan wilayah.
- Daftar laporan terbaru.

### FR-08 — Pengelolaan laporan oleh admin

Admin dapat:
- Membuka detail laporan.
- Memverifikasi atau menolak laporan.
- Meminta informasi tambahan melalui catatan jika mekanisme komunikasi tersedia.
- Mengubah kategori.
- Menetapkan prioritas.
- Menandai laporan sebagai duplikat.
- Mencatat unit/tim/pihak yang dihubungi.
- Memperbarui status.
- Menambahkan catatan tindak lanjut.
- Mengunggah bukti perkembangan atau penyelesaian.
- Melihat riwayat perubahan.

Setiap perubahan status harus mencatat aktor, waktu, status sebelumnya, status baru, dan catatan yang relevan.

### FR-09 — Status laporan

Status awal yang disarankan:

1. **Menunggu Verifikasi** — laporan baru diterima.
2. **Terverifikasi** — admin menyatakan informasi awal cukup untuk diproses.
3. **Dalam Koordinasi** — admin sedang menghubungi pihak/tim terkait.
4. **Dalam Penanganan** — tindak lanjut/perbaikan telah dimulai dan memiliki dasar informasi.
5. **Selesai** — penyelesaian telah diperiksa dan bukti yang memadai tersedia.
6. **Ditolak** — laporan tidak dapat diproses, disertai alasan.
7. **Duplikat** — laporan merujuk pada masalah yang sudah tercatat.

Status harus mencerminkan keadaan sebenarnya. Jangan mengubah laporan menjadi “Dalam Penanganan” hanya karena admin baru meneruskan pesan tanpa konfirmasi bahwa pihak terkait telah menerima atau memulai tindak lanjut.

### FR-10 — Bukti tindak lanjut

Admin dapat mencatat:
- Foto sebelum/sesudah jika tersedia.
- Tanggal pembaruan.
- Catatan tindakan.
- Nama unit/tim atau pihak yang memberi informasi, jika boleh dipublikasikan.
- Keterangan sumber konfirmasi.

Bukti yang diunggah harus diperiksa sebelum ditampilkan kepada publik. Jangan mengklaim sebuah fasilitas telah diperbaiki jika belum ada konfirmasi yang memadai.

### FR-11 — Statistik publik

Halaman statistik publik dapat menampilkan:
- Jumlah laporan yang masuk.
- Jumlah laporan berdasarkan kategori.
- Jumlah laporan berdasarkan status.
- Tren laporan per periode.
- Distribusi wilayah.

Statistik harus membedakan laporan yang diterima, diverifikasi, dan selesai. Jangan mencampurkan data simulasi dengan data nyata. Data demo harus diberi label yang jelas.

### FR-12 — Notifikasi

MVP dapat menyediakan notifikasi di dalam aplikasi ketika:
- Laporan berhasil dikirim.
- Status laporan berubah.
- Admin menambahkan catatan penting.

Email atau push notification dapat menjadi pengembangan berikutnya.

---

## 9. Alur Pengguna

### 9.1 Alur warga

1. Warga membuka landing page.
2. Warga memilih masuk atau mendaftar.
3. Warga membuka menu Buat Laporan.
4. Warga memilih kategori atau mengunggah foto untuk mendapatkan rekomendasi AI.
5. Warga memeriksa dan memperbaiki kategori jika diperlukan.
6. Warga mengisi deskripsi.
7. Warga menentukan lokasi pada peta.
8. Warga meninjau ringkasan laporan.
9. Warga mengirim laporan.
10. Sistem membuat kode laporan dan menampilkan konfirmasi.
11. Warga memantau perkembangan melalui halaman laporan saya.

### 9.2 Alur admin

1. Admin login.
2. Admin melihat ringkasan laporan masuk.
3. Admin membuka laporan baru.
4. Admin memeriksa foto, kategori, deskripsi, lokasi, dan kemungkinan duplikasi.
5. Admin memverifikasi atau menolak laporan dengan alasan.
6. Admin menetapkan prioritas.
7. Admin berkoordinasi dengan pihak/tim terkait.
8. Admin mencatat perkembangan dan memperbarui status.
9. Admin memeriksa bukti tindak lanjut.
10. Admin menetapkan status selesai jika bukti memadai.
11. Riwayat perubahan dapat dilihat oleh warga sesuai tingkat visibilitasnya.

### 9.3 Alur tim pelaksana pada MVP

Tim pelaksana beroperasi di luar sistem:
1. Menerima koordinasi dari admin melalui kanal yang disepakati.
2. Memeriksa atau memperbaiki fasilitas.
3. Mengirimkan informasi perkembangan dan bukti kepada admin.
4. Admin mencatat dan memverifikasi informasi tersebut di platform.

---

## 10. Konsep UI/UX dan Visual Design

### 10.1 Arah visual

**Nama konsep:** 3D Isometric Miniature City

Website memiliki identitas visual berupa miniatur kota 3D yang menampilkan gedung, rumah, jalan, pepohonan, lampu jalan, trotoar, dan fasilitas publik. Visual ini menjadi ciri khas produk dan membantu pengguna memahami konteks masalah perkotaan.

Arah desain:
- Modern dan profesional.
- Ramah dan mudah didekati.
- Clean layout dengan whitespace yang cukup.
- Ilustrasi 3D isometrik sebagai visual utama.
- Komponen UI 2D untuk fungsi operasional.
- Animasi halus dan terukur.

### 10.2 Prinsip penggunaan 3D

3D digunakan untuk:
- Hero section landing page.
- Ilustrasi miniatur kota.
- Ilustrasi kategori kerusakan.
- Empty state.
- Success state atau feedback tertentu.
- Elemen dekoratif pada halaman publik.

3D tidak digunakan sebagai pengganti:
- Peta laporan operasional.
- Form pelaporan.
- Tabel admin.
- Timeline pelacakan.
- Grafik dan data utama.

**Prinsip:** 3D memperkuat identitas dan pengalaman, sedangkan 2D menjaga kejelasan dan efisiensi penggunaan.

### 10.3 Rekomendasi palet warna

Palet awal yang direkomendasikan:

| Token | Hex | Penggunaan |
|---|---|---|
| Urban Navy | `#172B4D` | Teks utama, navigasi, identitas |
| Civic Blue | `#2563EB` | Tombol utama, tautan, interaksi |
| Progress Green | `#35B779` | Status selesai dan keberhasilan |
| Cloud | `#F4F7FB` | Latar halaman |
| White | `#FFFFFF` | Kartu dan permukaan |
| Slate | `#64748B` | Teks sekunder dan metadata |
| Border | `#E2E8F0` | Garis pemisah dan border |

Warna status:
- Menunggu Verifikasi: amber.
- Terverifikasi: biru.
- Dalam Koordinasi/Dalam Penanganan: biru atau ungu yang konsisten.
- Selesai: hijau.
- Ditolak: merah.
- Duplikat: abu-abu.

Warna akhir dapat disesuaikan setelah eksplorasi logo dan identitas produk.

### 10.4 Tipografi

Gunakan keluarga sans-serif modern yang mudah dibaca, misalnya:
- Inter.
- Plus Jakarta Sans.
- Manrope.

Gunakan maksimal dua keluarga font agar sistem visual tetap konsisten.

### 10.5 Layout dan komponen

- Grid responsif.
- Sidebar untuk dashboard admin.
- Navigasi sederhana untuk warga.
- Kartu dengan radius moderat.
- Shadow lembut dan border tipis.
- Tombol dengan state hover, focus, disabled, dan loading.
- Form dengan label jelas dan pesan validasi.
- Status menggunakan badge yang konsisten.

### 10.6 Motion design

Animasi yang direkomendasikan:
1. **3D reveal:** miniatur kota muncul dengan fade dan scale.
2. **Gentle camera/parallax:** pergerakan kamera atau layer 3D yang kecil mengikuti pointer.
3. **Scroll reveal:** konten muncul bertahap saat masuk viewport.
4. **Marker interaction:** marker peta memiliki transisi saat dipilih.
5. **Card microinteraction:** kartu dan tombol memberi feedback ringan.
6. **Upload feedback:** progress dan preview foto.
7. **Status transition:** perpindahan status menggunakan transisi sederhana.
8. **Success feedback:** animasi konfirmasi setelah laporan terkirim.

Hindari animasi berlebihan, gerakan yang menghambat interaksi, atau efek yang menyebabkan pengguna menunggu. Hormati preferensi `prefers-reduced-motion`.

### 10.7 Responsivitas

- Desktop: pengalaman penuh, termasuk visual 3D.
- Tablet: layout disederhanakan, visual 3D dapat diperkecil.
- Mobile: prioritas pada pelaporan dan tracking; 3D boleh diganti gambar statis atau kualitas lebih rendah.

---

## 11. Struktur Halaman / Sitemap

### Publik
- `/` — Landing page
- `/map` — Peta laporan
- `/reports` — Daftar laporan publik
- `/reports/[id]` — Detail laporan publik
- `/statistics` — Statistik publik
- `/login` — Login
- `/register` — Registrasi

### Area warga
- `/dashboard` — Ringkasan warga
- `/dashboard/reports` — Laporan saya
- `/dashboard/reports/create` — Buat laporan
- `/dashboard/reports/[id]` — Detail dan tracking
- `/dashboard/profile` — Profil

### Area admin
- `/admin` — Dashboard admin
- `/admin/reports` — Manajemen laporan
- `/admin/reports/[id]` — Detail dan verifikasi laporan
- `/admin/categories` — Pengelolaan kategori
- `/admin/statistics` — Statistik
- `/admin/settings` — Pengaturan dasar

---

## 12. Kebutuhan Non-Fungsional

### 12.1 Performa
- Halaman utama harus tetap cepat dimuat.
- Aset 3D harus dioptimalkan dan dimuat secara lazy/on-demand bila memungkinkan.
- Gunakan fallback statis ketika WebGL tidak tersedia.
- Hindari memuat scene 3D besar pada halaman form dan dashboard.
- Kompres foto sebelum atau saat proses unggah sesuai kebutuhan.
- Peta dan daftar laporan harus tetap responsif pada perangkat menengah.

### 12.2 Keamanan
- Password harus di-hash oleh penyedia autentikasi atau algoritma yang sesuai.
- Otorisasi berbasis role.
- Validasi input di sisi server.
- Validasi tipe dan ukuran file.
- Batasi akses file dan data privat.
- Terapkan rate limiting pada endpoint pelaporan dan autentikasi.
- Lindungi data pribadi dan lokasi sensitif.
- Jangan menyimpan secret key di frontend.

### 12.3 Privasi
- Kumpulkan data minimum yang diperlukan.
- Berikan informasi tentang penggunaan foto dan lokasi.
- Hindari menampilkan identitas pelapor kepada publik.
- Sediakan moderasi foto dan deskripsi.
- Jangan memublikasikan koordinat sensitif secara presisi.
- Tetapkan masa retensi data dan prosedur penghapusan sesuai kebijakan produk.

### 12.4 Aksesibilitas
- Kontras teks memadai.
- Navigasi keyboard.
- Label form yang jelas.
- Alt text untuk gambar penting.
- Jangan mengandalkan warna saja untuk menunjukkan status.
- Sediakan pengurangan animasi.
- Peta memiliki alternatif berupa daftar laporan.

### 12.5 Reliabilitas
- Kegagalan layanan AI tidak boleh menggagalkan pengiriman laporan.
- Jika AI tidak tersedia, warga tetap dapat memilih kategori manual.
- Jika peta gagal dimuat, sediakan cara alternatif untuk memasukkan lokasi.
- Tampilkan pesan error yang dapat dipahami.
- Simpan riwayat perubahan penting.

---

## 13. Rekomendasi Arsitektur dan Teknologi

Teknologi berikut adalah rekomendasi awal dan dapat disesuaikan dengan kemampuan tim.

### 13.1 Frontend
- Next.js dengan React.
- TypeScript.
- Tailwind CSS.
- Framer Motion untuk animasi UI.
- GSAP untuk animasi scroll/scene.
- React Three Fiber dan Three.js untuk miniatur kota 3D.
- Leaflet + OpenStreetMap untuk peta 2D.

### 13.2 Backend
- Next.js Route Handlers atau backend Node.js terpisah.
- REST API untuk laporan, autentikasi, admin, dan statistik.
- Role-based access control.

### 13.3 Database dan storage
- PostgreSQL.
- Prisma atau ORM sejenis.
- Supabase Storage, Cloudinary, atau object storage lain untuk foto.
- Indeks geospasial/PostGIS dapat dipertimbangkan untuk pencarian lokasi yang lebih kompleks.

### 13.4 AI
- Python dengan FastAPI untuk service inferensi jika model dipisahkan dari backend utama.
- PyTorch atau model computer vision yang sesuai.
- Model klasifikasi/deteksi yang dilatih atau disesuaikan menggunakan dataset relevan.
- Evaluasi dengan precision, recall, F1-score, confusion matrix, dan pengujian pada foto lapangan.

### 13.5 3D asset pipeline
- Blender untuk membuat atau mengolah model 3D.
- GLB/GLTF sebagai format aset web yang disarankan.
- React Three Fiber untuk menampilkan scene di Next.js.
- Spline dapat digunakan untuk prototipe atau scene sederhana.
- Optimalkan polygon, texture, ukuran file, pencahayaan, dan jumlah objek.

### 13.6 Deployment
- Frontend dapat dideploy pada Vercel atau platform setara.
- Backend dan AI service dapat dideploy pada layanan yang mendukung runtime terkait.
- Database dan object storage dikelola secara terpisah.
- Gunakan environment variable untuk konfigurasi dan secret.

---

## 14. Rancangan Data Utama

Entitas inti yang disarankan:

### User
- `id`
- `name`
- `email`
- `password_hash` atau referensi penyedia autentikasi
- `role` (`CITIZEN`, `ADMIN`)
- `created_at`
- `updated_at`

### Report
- `id`
- `report_code`
- `user_id`
- `title`
- `description`
- `category_id`
- `status`
- `priority`
- `latitude`
- `longitude`
- `public_location_label`
- `visibility`
- `created_at`
- `updated_at`

### ReportImage
- `id`
- `report_id`
- `storage_key`
- `image_type` (`INITIAL`, `PROGRESS`, `COMPLETION`)
- `moderation_status`
- `created_at`

### Category
- `id`
- `name`
- `description`
- `is_ai_supported`
- `created_at`

### ReportStatusHistory
- `id`
- `report_id`
- `actor_user_id`
- `old_status`
- `new_status`
- `note`
- `created_at`

### FollowUp
- `id`
- `report_id`
- `responsible_party`
- `coordination_status`
- `description`
- `evidence_reference`
- `created_by`
- `created_at`

### AIAnalysis
- `id`
- `report_id`
- `suggested_category`
- `confidence`
- `image_quality_result`
- `duplicate_candidate`
- `model_version`
- `created_at`

Skema akhir perlu disesuaikan dengan kebutuhan autentikasi, penyimpanan foto, dan kebijakan privasi. Hindari menyimpan salinan data pribadi yang tidak diperlukan.

---

## 15. MVP Prioritization

### Must Have
- Autentikasi warga dan admin.
- Form pelaporan.
- Upload foto.
- Input lokasi.
- Daftar dan detail laporan.
- Status dan riwayat status.
- Dashboard admin.
- Verifikasi dan pembaruan laporan.
- Peta 2D.
- Landing page dengan identitas visual 3D.
- Data demo yang diberi label dengan jelas.

### Should Have
- AI rekomendasi kategori untuk beberapa kelas kerusakan.
- Pemeriksaan kualitas foto.
- Deteksi kandidat duplikat sederhana.
- Statistik publik.
- Notifikasi dalam aplikasi.
- Bukti sebelum/sesudah.

### Could Have
- Scene miniatur kota yang lebih interaktif.
- Animasi kamera saat scroll.
- Akun Tim Pelaksana.
- Notifikasi email.
- Analisis sebaran laporan yang lebih lengkap.

### Won't Have in MVP
- Peta operasional 3D penuh.
- Digital twin seluruh DIY.
- AI yang memutuskan validitas laporan secara otomatis.
- Integrasi resmi instansi tanpa izin/kerja sama.
- Blockchain, token, atau NFT.

---

## 16. Indikator Keberhasilan

Target awal berikut merupakan sasaran pengujian produk, bukan klaim performa yang sudah tercapai.

| Indikator | Target awal |
|---|---|
| Keberhasilan pengiriman laporan | Minimal 95% pada pengujian terkontrol |
| Kelengkapan data laporan | Minimal 90% laporan uji memiliki kategori, deskripsi, foto, dan lokasi |
| Keberhasilan akses tracking | Pengguna uji dapat menemukan status laporannya |
| Keberhasilan alur admin | Admin uji dapat memverifikasi dan memperbarui status tanpa bantuan |
| AI | Dievaluasi dengan dataset terpisah; hasil dan keterbatasan didokumentasikan |
| Performa | Halaman inti tetap usable pada perangkat dan jaringan menengah |
| 3D | Scene memiliki fallback dan tidak menghalangi akses ke fungsi utama |

---

## 17. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Laporan palsu atau tidak relevan | Beban moderasi | Verifikasi admin, rate limit, pelaporan penyalahgunaan |
| Laporan duplikat | Data berulang | Saran duplikat berbasis lokasi, waktu, kategori, dan foto |
| AI salah klasifikasi | Rekomendasi keliru | AI hanya memberi saran; kategori dapat diubah dan diverifikasi |
| Tidak ada pihak yang menindaklanjuti | Laporan berhenti di platform | Status koordinasi transparan; jangan klaim perbaikan tanpa konfirmasi |
| Foto mengandung data pribadi | Risiko privasi | Moderasi, pembatasan akses, panduan foto, dan kebijakan retensi |
| Aset 3D terlalu berat | Website lambat | Optimasi GLB, lazy loading, fallback gambar, scene terbatas |
| Peta tidak tersedia | Lokasi sulit dipilih | Input lokasi alternatif dan daftar laporan |
| Data demo disangka data nyata | Hilangnya kepercayaan | Label data simulasi secara eksplisit |

---

## 18. Roadmap Pengembangan

### Fase 1 — Fondasi
- Finalisasi kebutuhan dan user flow.
- Setup repository dan arsitektur.
- Setup database dan autentikasi.
- Design system dan komponen UI.

### Fase 2 — Fitur inti warga
- Landing page.
- Registrasi/login.
- Form pelaporan.
- Upload foto dan lokasi.
- Daftar serta detail laporan.

### Fase 3 — Fitur admin
- Dashboard admin.
- Verifikasi laporan.
- Pengelolaan kategori dan prioritas.
- Pembaruan status dan riwayat.
- Pencatatan tindak lanjut.

### Fase 4 — Peta dan AI
- Peta 2D dan filter.
- Integrasi AI untuk kategori yang didukung.
- Evaluasi model dan fallback manual.

### Fase 5 — Visual, pengujian, dan deployment
- Integrasi miniatur kota 3D.
- Optimasi aset dan animasi.
- Pengujian responsivitas, aksesibilitas, keamanan, dan performa.
- Deployment dan persiapan demo.

Untuk jadwal kompetisi yang ketat, prioritaskan alur laporan end-to-end terlebih dahulu. Scene 3D yang kompleks dan model AI yang luas dapat disederhanakan jika mengancam stabilitas MVP.

---

## 19. Prinsip Produk

1. **Action over appearance:** visual menarik tidak boleh mengalahkan fungsi.
2. **Transparency over promises:** tampilkan status yang benar, bukan janji penyelesaian.
3. **AI as assistant:** AI membantu, manusia tetap memverifikasi.
4. **Privacy by design:** data warga dan lokasi dilindungi sejak awal.
5. **Accessible by default:** fungsi inti dapat digunakan tanpa 3D atau animasi.
6. **Progressive enhancement:** pengalaman 3D menjadi peningkatan, bukan prasyarat.
7. **Honest representation:** data demo, kerja sama, dan bukti perbaikan harus dinyatakan secara jujur.

---

## 20. Dampak yang Diharapkan

### Bagi warga
- Proses pelaporan lebih terstruktur.
- Warga dapat memantau perkembangan laporan.
- Informasi masalah fasilitas publik lebih mudah ditemukan.

### Bagi admin/pengelola
- Laporan terkumpul dalam satu sistem.
- Prioritas dan distribusi laporan lebih mudah dipantau.
- Riwayat tindak lanjut terdokumentasi.

### Bagi lingkungan
- Masalah fasilitas publik dapat terpetakan.
- Informasi kerusakan lebih mudah disampaikan kepada pihak terkait.
- Tercipta dasar data untuk memahami pola masalah di suatu wilayah.

Dampak nyata terhadap perbaikan fasilitas publik tetap bergantung pada tindak lanjut pihak yang memiliki kewenangan dan kapasitas operasional.

---

## 21. Definisi Selesai (Definition of Done) MVP

MVP dapat dianggap siap didemokan apabila:

- Warga dapat mendaftar dan login.
- Warga dapat membuat laporan dengan foto dan lokasi.
- Sistem menghasilkan kode laporan.
- Laporan tampil pada daftar dan peta sesuai aturan visibilitas.
- Warga dapat melihat status dan riwayat laporannya.
- Admin dapat memverifikasi, menolak, dan memperbarui status.
- Admin dapat mencatat tindak lanjut dan bukti.
- AI, jika belum tersedia, tidak menghalangi alur manual.
- Landing page menampilkan identitas miniatur kota 3D atau fallback statis yang konsisten.
- Halaman inti dapat digunakan pada desktop dan mobile.
- Data simulasi ditandai secara jelas.
- Tidak ada klaim integrasi atau penyelesaian lapangan yang tidak benar-benar terjadi.

---

**Akhir dokumen PRD — Versi 2.0**
