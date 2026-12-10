# Lokara AI Service (`ai_service/`)

Layanan inferensi Computer Vision dan deteksi kandidat duplikat yang berjalan terpisah dari backend utama. Sesuai PRD FR-03, AI hanya bertindak sebagai asisten rekomendasi awal dan tidak memutus validitas laporan maupun tingkat bahaya secara otomatis.

## Kemampuan Saat Ini

1. **Pemeriksaan Kualitas Foto (`check_image_quality` di [`analyzer.py`](analyzer.py)):**
   - Mendeteksi masalah dasar foto: `LOW_RESOLUTION` (<200 px), `TOO_DARK`, `OVEREXPOSED`, `BLANK_OR_IRRELEVANT`, dan `BLURRY` (varians Laplacian).
2. **Rekomendasi Kategori Awal (`classify_damage` di [`analyzer.py`](analyzer.py)):**
   - Mendukung **1 model ONNX** lewat `cv2.dnn.readNetFromONNX` (diatur melalui `LOKARA_AI_MODEL_PATH`, default `models/lokara_classifier.onnx`) untuk 3 kelas berdata kuat (`Jalan rusak`, `Trotoar atau jalur pedestrian rusak`, `Penumpukan sampah di area publik` atau daftar pada `.labels.json`).
   - Jika file `.onnx` belum tersedia, otomatis melakukan fallback ke klasifier heuristik piksel 3 kelas (`lokara-cv-heuristic-v1`).
3. **Skor Kandidat Duplikat (`find_duplicate_candidates` di [`analyzer.py`](analyzer.py)):**
   - Menggabungkan kesamaan kategori, jarak koordinat Haversine (`<= 200 m`), selisih waktu (`<= 14 hari`), kemiripan teks judul+deskripsi (`rapidfuzz`), dan kemiripan perceptual dHash foto (`<= 12` bit).

## Menjalankan Server AI

```bash
pip install -r requirements.txt
python3 -m ai_service.server
```

Variabel lingkungan:
- `LOKARA_AI_HOST` — Default `127.0.0.1`
- `LOKARA_AI_PORT` — Default `8001`
- `LOKARA_AI_MODEL_PATH` — Path opsional file `.onnx` (default `models/lokara_classifier.onnx`)
- `LOKARA_AI_LABELS_PATH` — Path opsional file JSON daftar label kelas

## Endpoint HTTP

- `GET /health` — Status layanan dan `model_version` aktif.
- `POST /analyze` — Body JSON `{"image_base64": "<base64>"}`; mengembalikan `suggested_category`, `confidence`, `model_version`, `disclaimer`, `image_quality_result`, dan `phash`.
- `POST /duplicates` — Body JSON `{"target": {...}, "existing_reports": [...]}`; mengembalikan daftar `candidates` terurut berdasarkan skor.

## Evaluasi & Training Model ONNX (Offline)

Siapkan dataset berformat `ImageFolder` dengan subfolder yang dikenali:
- `jalan-rusak/` (atau `jalan-berlubang/`, `retakan-jalan/` — ketiganya dipetakan ke kelas `Jalan rusak`)
- `trotoar-rusak/`
- `penumpukan-sampah/`

Ekstensi gambar yang didukung oleh [`evaluate.py`](evaluate.py) adalah `.jpg`, `.jpeg`, `.png`, dan `.webp`.

```bash
# Evaluasi baseline sintetis (hanya untuk verifikasi struktur, bukan akurasi lapangan)
python3 -m ai_service.evaluate

# Evaluasi pada dataset foto lapangan berlabel (precision, recall, F1, confusion matrix)
python3 -m ai_service.evaluate --dataset-dir path/to/val_dataset

# Training transfer-learning MobileNetV3-Small -> ekspor ONNX (membutuhkan torch & torchvision)
python3 -m ai_service.train_onnx --dataset-dir path/to/train_dataset --output models/lokara_classifier.onnx --epochs 8
```

Setelah `models/lokara_classifier.onnx` dan `models/lokara_classifier.labels.json` dihasilkan, restart `ai_service.server` agar model ONNX aktif secara otomatis.
