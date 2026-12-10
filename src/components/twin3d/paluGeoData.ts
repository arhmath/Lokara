/**
 * Koordinat geografis Kota Palu (berdasarkan OpenStreetMap) untuk menyinkronkan
 * Sungai Palu, garis pantai Teluk Palu, koridor jalan utama, dan landmark 3D.
 */

export type LatLng = readonly [number, number]

/** Aliran Sungai Palu dari selatan menuju muara Teluk Palu */
export const PALU_RIVER_COORDS: readonly LatLng[] = [
  [-0.946, 119.8675],
  [-0.931, 119.8645],
  [-0.918, 119.8632],
  [-0.905, 119.8622],
  [-0.894, 119.8628],
  [-0.885, 119.8615],
  [-0.878, 119.8595],
]

/** Garis pantai selatan Teluk Palu (Ulujadi - Silae - Besusu - Talise - Tondo) */
export const PALU_BAY_COAST_COORDS: readonly LatLng[] = [
  [-0.868, 119.825],
  [-0.876, 119.840],
  [-0.881, 119.854],
  [-0.878, 119.860],
  [-0.881, 119.872],
  [-0.876, 119.881],
  [-0.861, 119.887],
  [-0.842, 119.895],
]

export type RoadPolyline = {
  name: string
  width: number
  coords: readonly LatLng[]
}

/** Koridor jalan utama Kota Palu */
export const PALU_MAJOR_ROADS: readonly RoadPolyline[] = [
  // Jalan pesisir Teluk Palu (Cumi-cumi - Rajamoili - Komodo - Talise)
  {
    name: 'Koridor Pesisir Talise',
    width: 0.14,
    coords: [
      [-0.878, 119.835],
      [-0.883, 119.853],
      [-0.881, 119.862],
      [-0.883, 119.874],
      [-0.877, 119.882],
      [-0.858, 119.889],
    ],
  },
  // Jl. Sam Ratulangi - Jl. Moh. Hatta - Jl. Soekarno-Hatta (poros timur)
  {
    name: 'Jl. Sam Ratulangi & Soekarno-Hatta',
    width: 0.15,
    coords: [
      [-0.916, 119.877],
      [-0.904, 119.876],
      [-0.896, 119.8765],
      [-0.892, 119.878],
      [-0.884, 119.885],
      [-0.878, 119.893],
      [-0.862, 119.896],
    ],
  },
  // Jl. Jenderal Sudirman - Jl. Ahmad Yani (pusat kota)
  {
    name: 'Jl. Jenderal Sudirman',
    width: 0.14,
    coords: [
      [-0.895, 119.863],
      [-0.897, 119.873],
      [-0.899, 119.883],
      [-0.898, 119.895],
    ],
  },
  // Jl. Diponegoro - Jl. Imam Bonjol (Palu Barat)
  {
    name: 'Jl. Diponegoro & Imam Bonjol',
    width: 0.13,
    coords: [
      [-0.886, 119.845],
      [-0.890, 119.856],
      [-0.894, 119.863],
      [-0.903, 119.858],
      [-0.915, 119.854],
    ],
  },
  // Jl. Basuki Rahmat - Jl. Towua (Palu Selatan)
  {
    name: 'Jl. Basuki Rahmat & Towua',
    width: 0.13,
    coords: [
      [-0.911, 119.863],
      [-0.913, 119.875],
      [-0.914, 119.888],
    ],
  },
]

export type OsmBuildingSpec = {
  lat: number
  lng: number
  w: number
  h: number
  d: number
  rot?: number
  body: string
  glass: string
  roof: string
  landmark?: boolean
}

/** Bangunan & landmark Kota Palu pada koordinat riil */
export const PALU_BUILDINGS: readonly OsmBuildingSpec[] = [
  // Palu Timur & Mantikulore
  { lat: -0.8992, lng: 119.8855, w: 0.72, h: 0.95, d: 0.56, body: '#f8fafc', glass: '#93c5fd', roof: '#2563eb', landmark: true }, // Kawasan Wali Kota / Vatulemo
  { lat: -0.8955, lng: 119.8780, w: 0.55, h: 1.15, d: 0.48, body: '#e2e8f0', glass: '#bfdbfe', roof: '#ea580c' }, // Koridor Sam Ratulangi
  { lat: -0.8915, lng: 119.8755, w: 0.52, h: 0.85, d: 0.46, body: '#ffffff', glass: '#93c5fd', roof: '#10b981' },
  { lat: -0.8870, lng: 119.8815, w: 0.58, h: 0.72, d: 0.50, body: '#f1f5f9', glass: '#bfdbfe', roof: '#172b4d' },
  { lat: -0.8805, lng: 119.8935, w: 0.68, h: 0.88, d: 0.54, body: '#f8fafc', glass: '#dbeafe', roof: '#f59e0b', landmark: true }, // Area Kampus / Soekarno-Hatta
  { lat: -0.8835, lng: 119.8705, w: 0.50, h: 1.05, d: 0.45, body: '#2563eb', glass: '#dbeafe', roof: '#f59e0b' }, // Besusu / Pesisir
  { lat: -0.9035, lng: 119.8810, w: 0.54, h: 0.68, d: 0.50, body: '#ffffff', glass: '#bfdbfe', roof: '#ea580c' },
  // Palu Selatan
  { lat: -0.9065, lng: 119.8760, w: 0.65, h: 0.62, d: 0.58, body: '#e2e8f0', glass: '#93c5fd', roof: '#0284c7' }, // Area Pasar Masomba
  { lat: -0.9145, lng: 119.8730, w: 0.56, h: 0.76, d: 0.48, body: '#f8fafc', glass: '#bfdbfe', roof: '#10b981' },
  { lat: -0.9165, lng: 119.8840, w: 0.50, h: 0.58, d: 0.46, body: '#f1f5f9', glass: '#93c5fd', roof: '#172b4d' },
  // Palu Barat & Tatanga
  { lat: -0.8895, lng: 119.8540, w: 0.60, h: 0.92, d: 0.52, body: '#f8fafc', glass: '#bfdbfe', roof: '#2563eb', landmark: true }, // Area RSUD / Diponegoro
  { lat: -0.8950, lng: 119.8565, w: 0.48, h: 0.74, d: 0.46, body: '#e2e8f0', glass: '#93c5fd', roof: '#ea580c' },
  { lat: -0.8990, lng: 119.8515, w: 0.54, h: 0.64, d: 0.48, body: '#ffffff', glass: '#bfdbfe', roof: '#10b981' },
  { lat: -0.9090, lng: 119.8555, w: 0.52, h: 0.60, d: 0.48, body: '#cbd5e1', glass: '#93c5fd', roof: '#172b4d' },
  { lat: -0.8845, lng: 119.8455, w: 0.50, h: 0.66, d: 0.44, body: '#f8fafc', glass: '#dbeafe', roof: '#0284c7' },
]

/** Titik pepohonan hijau di sekitar Vatulemo, bantaran Sungai Palu, dan pesisir Talise */
export const PALU_TREES: readonly [number, number, number][] = [
  [-0.8988, 119.8825, 0.85],
  [-0.9002, 119.8842, 0.78],
  [-0.8975, 119.8845, 0.72],
  [-0.8812, 119.8738, 0.80],
  [-0.8792, 119.8795, 0.85],
  [-0.8885, 119.8605, 0.75],
  [-0.8965, 119.8612, 0.80],
  [-0.9055, 119.8605, 0.78],
  [-0.8915, 119.8655, 0.74],
]

/** Koordinat dua jembatan ikonik Sungai Palu */
export const PALU_BRIDGES: readonly { lat: number; lng: number; rot: number; arch: boolean }[] = [
  { lat: -0.8825, lng: 119.8606, rot: 0.08, arch: true }, // Jembatan Palu IV / Teluk Palu
  { lat: -0.9025, lng: 119.8623, rot: -0.04, arch: false }, // Jembatan Lalove / Palu II
]
