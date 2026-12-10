/**
 * Data tata ruang & bangunan miniatur Kota Palu (seluruh lembah & pesisir Teluk Palu).
 * Setiap bangunan memakai variasi bentuk arsitektur (gable/pelana, limas/hip, silinder, ruko, menara)
 * agar maket terasa hidup dan tidak sekadar balok seragam.
 */

export type LatLng = readonly [number, number]

export type RoadPolyline = {
  name: string
  width: number
  coords: readonly LatLng[]
}

/** Koridor jalan utama Kota Palu */
export const PALU_MAJOR_ROADS: readonly RoadPolyline[] = [
  // Lingkar Pesisir Teluk Palu (Ulujadi - Silae - Rajamoili - Talise - Tondo)
  {
    name: 'Lingkar Pesisir Teluk Palu',
    width: 0.2,
    coords: [
      [-0.868, 119.832],
      [-0.880, 119.846],
      [-0.886, 119.858],
      [-0.886, 119.866],
      [-0.883, 119.876],
      [-0.874, 119.885],
      [-0.852, 119.893],
    ],
  },
  // Poros Timur: Jl. Sam Ratulangi - Jl. Moh. Hatta - Jl. Soekarno-Hatta
  {
    name: 'Jl. Sam Ratulangi & Soekarno-Hatta',
    width: 0.22,
    coords: [
      [-0.934, 119.875],
      [-0.916, 119.8755],
      [-0.902, 119.876],
      [-0.893, 119.877],
      [-0.886, 119.884],
      [-0.876, 119.892],
      [-0.855, 119.895],
    ],
  },
  // Poros Barat: Jl. Diponegoro - Jl. Imam Bonjol - Jl. Sis Aljufri - Tatanga
  {
    name: 'Jl. Diponegoro & Imam Bonjol',
    width: 0.2,
    coords: [
      [-0.878, 119.841],
      [-0.888, 119.852],
      [-0.896, 119.856],
      [-0.908, 119.855],
      [-0.924, 119.853],
      [-0.935, 119.854],
    ],
  },
  // Penghubung Tengah: Jl. Gajah Mada - Jembatan Palu II - Jl. Jenderal Sudirman - Vatulemo
  {
    name: 'Jl. Jenderal Sudirman',
    width: 0.2,
    coords: [
      [-0.896, 119.850],
      [-0.896, 119.864],
      [-0.898, 119.876],
      [-0.899, 119.887],
      [-0.898, 119.896],
    ],
  },
  // Penghubung Selatan: Tatanga - Jembatan Lalove - Jl. Basuki Rahmat - Jl. Towua
  {
    name: 'Jl. Basuki Rahmat & Towua',
    width: 0.19,
    coords: [
      [-0.914, 119.851],
      [-0.913, 119.864],
      [-0.914, 119.876],
      [-0.915, 119.890],
    ],
  },
]

export type BuildingKind = 'gable' | 'hip' | 'shophouse' | 'stepped' | 'cylinder'

export type PlayfulBuildingSpec = {
  kind: BuildingKind
  lat: number
  lng: number
  w: number
  h: number
  d: number
  rot?: number
  wall: string
  roof: string
  accent: string
}

/** Permukiman, ruko, dan gedung perkantoran bervariasi di 8 kecamatan Kota Palu */
export const PALU_BUILDINGS: readonly PlayfulBuildingSpec[] = [
  // Palu Timur & sekitar Vatulemo
  { kind: 'stepped', lat: -0.8945, lng: 119.8795, w: 0.46, h: 0.78, d: 0.42, rot: 0.08, wall: '#ffffff', roof: '#2563eb', accent: '#93c5fd' },
  { kind: 'shophouse', lat: -0.8910, lng: 119.8745, w: 0.54, h: 0.42, d: 0.34, rot: 0.04, wall: '#fef3c7', roof: '#ea580c', accent: '#fb923c' },
  { kind: 'hip', lat: -0.8955, lng: 119.8720, w: 0.44, h: 0.46, d: 0.38, rot: -0.1, wall: '#f8fafc', roof: '#0284c7', accent: '#7dd3fc' },
  { kind: 'cylinder', lat: -0.8865, lng: 119.8730, w: 0.38, h: 0.72, d: 0.38, wall: '#eff6ff', roof: '#2563eb', accent: '#60a5fa' },
  { kind: 'gable', lat: -0.9030, lng: 119.8815, w: 0.42, h: 0.36, d: 0.34, rot: 0.2, wall: '#ffffff', roof: '#e11d48', accent: '#fda4af' },
  { kind: 'gable', lat: -0.9015, lng: 119.8715, w: 0.40, h: 0.34, d: 0.32, rot: -0.12, wall: '#f1f5f9', roof: '#ea580c', accent: '#fdba74' },

  // Mantikulore & Tondo (Timur - Utara)
  { kind: 'hip', lat: -0.8895, lng: 119.8885, w: 0.48, h: 0.44, d: 0.38, rot: 0.15, wall: '#ffffff', roof: '#0d9488', accent: '#5eead4' },
  { kind: 'shophouse', lat: -0.8840, lng: 119.8820, w: 0.52, h: 0.38, d: 0.32, rot: -0.25, wall: '#fffbeb', roof: '#d97706', accent: '#fcd34d' },
  { kind: 'gable', lat: -0.8710, lng: 119.8885, w: 0.40, h: 0.34, d: 0.32, rot: 0.1, wall: '#ffffff', roof: '#ea580c', accent: '#fed7aa' },
  { kind: 'hip', lat: -0.8610, lng: 119.8915, w: 0.44, h: 0.38, d: 0.36, rot: -0.08, wall: '#f8fafc', roof: '#2563eb', accent: '#93c5fd' },
  { kind: 'gable', lat: -0.8480, lng: 119.8930, w: 0.38, h: 0.32, d: 0.30, rot: 0.18, wall: '#fefce8', roof: '#059669', accent: '#6ee7b7' },

  // Palu Selatan (Masomba, Birobuli, Petobo)
  { kind: 'shophouse', lat: -0.9085, lng: 119.8775, w: 0.58, h: 0.40, d: 0.36, rot: 0.02, wall: '#ffffff', roof: '#ea580c', accent: '#fdba74' },
  { kind: 'stepped', lat: -0.9125, lng: 119.8725, w: 0.44, h: 0.64, d: 0.40, wall: '#f8fafc', roof: '#0284c7', accent: '#bae6fd' },
  { kind: 'gable', lat: -0.9185, lng: 119.8785, w: 0.42, h: 0.35, d: 0.34, rot: -0.14, wall: '#fff7ed', roof: '#dc2626', accent: '#fca5a5' },
  { kind: 'hip', lat: -0.9195, lng: 119.8865, w: 0.44, h: 0.38, d: 0.36, rot: 0.1, wall: '#ffffff', roof: '#10b981', accent: '#a7f3d0' },
  { kind: 'gable', lat: -0.9265, lng: 119.8720, w: 0.40, h: 0.32, d: 0.32, rot: 0.06, wall: '#f8fafc', roof: '#d97706', accent: '#fde68a' },
  { kind: 'hip', lat: -0.9285, lng: 119.8810, w: 0.42, h: 0.36, d: 0.34, wall: '#ffffff', roof: '#2563eb', accent: '#bfdbfe' },

  // Palu Barat (Lere, Kamonji, Baru, Siranindi)
  { kind: 'shophouse', lat: -0.8925, lng: 119.8565, w: 0.54, h: 0.42, d: 0.34, rot: -0.05, wall: '#ffffff', roof: '#2563eb', accent: '#93c5fd' },
  { kind: 'stepped', lat: -0.8985, lng: 119.8575, w: 0.44, h: 0.62, d: 0.40, wall: '#f1f5f9', roof: '#0f766e', accent: '#5eead4' },
  { kind: 'gable', lat: -0.8880, lng: 119.8490, w: 0.40, h: 0.34, d: 0.32, rot: 0.22, wall: '#fef3c7', roof: '#ea580c', accent: '#fdba74' },
  { kind: 'hip', lat: -0.9015, lng: 119.8495, w: 0.42, h: 0.38, d: 0.36, rot: -0.15, wall: '#ffffff', roof: '#0284c7', accent: '#7dd3fc' },

  // Tatanga (Barat Daya - Selatan)
  { kind: 'gable', lat: -0.9110, lng: 119.8540, w: 0.42, h: 0.35, d: 0.34, rot: 0.12, wall: '#ffffff', roof: '#e11d48', accent: '#fecdd3' },
  { kind: 'hip', lat: -0.9175, lng: 119.8505, w: 0.44, h: 0.38, d: 0.36, rot: -0.08, wall: '#f8fafc', roof: '#059669', accent: '#6ee7b7' },
  { kind: 'shophouse', lat: -0.9235, lng: 119.8555, w: 0.50, h: 0.36, d: 0.32, wall: '#fffbeb', roof: '#d97706', accent: '#fde68a' },
  { kind: 'gable', lat: -0.9300, lng: 119.8515, w: 0.38, h: 0.32, d: 0.30, rot: 0.18, wall: '#ffffff', roof: '#2563eb', accent: '#bfdbfe' },

  // Ulujadi (Pesisir Barat Laut)
  { kind: 'gable', lat: -0.8765, lng: 119.8395, w: 0.40, h: 0.34, d: 0.32, rot: 0.3, wall: '#ffffff', roof: '#ea580c', accent: '#fdba74' },
  { kind: 'hip', lat: -0.8715, lng: 119.8340, w: 0.42, h: 0.36, d: 0.34, rot: 0.25, wall: '#f8fafc', roof: '#0284c7', accent: '#93c5fd' },
]

/** Pepohonan taman kota, bantaran Sungai Palu, dan lereng bukit (lat, lng, skala, jenis) */
export const PALU_TREES: readonly [number, number, number, 'round' | 'pine'][] = [
  // Taman Vatulemo
  [-0.8980, 119.8830, 0.9, 'round'],
  [-0.9005, 119.8835, 0.85, 'round'],
  [-0.8988, 119.8872, 0.8, 'round'],
  // Pesisir Talise
  [-0.8835, 119.8780, 0.85, 'round'],
  [-0.8795, 119.8825, 0.82, 'round'],
  [-0.8845, 119.8515, 0.8, 'round'],
  // Bantaran Sungai Palu
  [-0.8920, 119.8620, 0.85, 'round'],
  [-0.9010, 119.8615, 0.88, 'round'],
  [-0.9090, 119.8655, 0.82, 'round'],
  [-0.9195, 119.8625, 0.85, 'round'],
  [-0.9275, 119.8665, 0.8, 'round'],
  // Lereng Bukit Barat (Gawalise) & Timur (Mantikulore)
  [-0.8840, 119.8360, 1.0, 'pine'],
  [-0.8980, 119.8380, 1.05, 'pine'],
  [-0.9140, 119.8390, 0.95, 'pine'],
  [-0.9260, 119.8410, 1.0, 'pine'],
  [-0.8720, 119.8990, 1.0, 'pine'],
  [-0.8880, 119.9010, 1.08, 'pine'],
  [-0.9060, 119.8990, 0.96, 'pine'],
  [-0.9220, 119.8980, 1.02, 'pine'],
]
