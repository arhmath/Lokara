import * as THREE from 'three'

export type CameraPreset = 'overview' | 'bay' | 'focus'

export const CENTER_LAT = -0.892
export const CENTER_LNG = 119.8705
export const BOARD_SIZE = 15.2
export const BOARD_HALF = BOARD_SIZE / 2

/**
 * Garis pantai Teluk Palu (nilai z) sebagai fungsi posisi barat-timur (x).
 * Membentuk lengkungan huruf U khas Teluk Palu sehingga pesisir Ulujadi (barat) dan
 * Tondo - Palu Utara - Tawaeli (timur) menjorok ke utara mengapit perairan teluk.
 */
export function bayCoastZAt(x: number): number {
  return -2.35 - 0.14 * x - 0.13 * x * x
}

/** Alur tengah Sungai Palu (nilai x) sebagai fungsi posisi utara-selatan (z). */
export function riverCenterXAt(z: number): number {
  return -0.78 + Math.sin(z * 0.55) * 0.26 + (z - 1.0) * 0.045
}

/** Tinggi permukaan tanah Lembah Palu pada koordinat dunia (x, z). Air berada di y = -0.015. */
export function valleyElevationAt(x: number, z: number): number {
  const coastZ = bayCoastZAt(x)
  const dCoast = z - coastZ
  // Transisi mulus dari dasar laut (-0.24) -> pantai berpasir (0.0) -> dataran lembah (+0.055)
  const landMask = THREE.MathUtils.smoothstep(dCoast, -0.7, 0.35)
  const baseElevation = THREE.MathUtils.lerp(-0.24, 0.055, landMask)

  // Cekungan Sungai Palu membelah lembah dari selatan ke muara Teluk Palu
  const rx = riverCenterXAt(z)
  const distRiver = Math.abs(x - rx)
  const riverStrength = THREE.MathUtils.smoothstep(dCoast, -0.35, 0.3)
  const riverCut =
    distRiver < 0.46
      ? -0.22 * Math.cos((distRiver / 0.46) * (Math.PI / 2)) * riverStrength
      : 0

  // Pegunungan Gawalise di sisi barat (x < -3.1) & Pegunungan Timur / Mantikulore (x > 3.25)
  let westHill = 0
  if (x < -3.1) {
    const t = Math.min(1, (-3.1 - x) / (BOARD_HALF - 3.1))
    const ridge =
      0.5 * Math.sin(z * 0.85 + 0.7) * Math.cos(x * 0.9) +
      0.32 * Math.cos(z * 1.55 - x * 1.05)
    westHill = Math.pow(t, 1.4) * (1.85 + Math.max(-0.25, ridge * 0.5)) * landMask
  }

  let eastHill = 0
  if (x > 3.25) {
    const t = Math.min(1, (x - 3.25) / (BOARD_HALF - 3.25))
    const ridge =
      0.48 * Math.cos(z * 0.8 - 0.4) * Math.sin(x * 0.85) +
      0.3 * Math.sin(z * 1.45 + x * 1.05)
    eastHill = Math.pow(t, 1.4) * (1.7 + Math.max(-0.25, ridge * 0.48)) * landMask
  }

  const gentleUndulation = Math.sin(x * 0.75) * Math.cos(z * 0.75) * 0.008 * landMask
  return Math.max(-0.25, baseElevation + westHill + eastHill + riverCut + gentleUndulation)
}

/** Konversi koordinat lat/lng Kota Palu ke posisi 3D tanpa clamp ketat. */
export function toWorldUnclamped(lat: number, lng: number): [number, number] {
  const effLat = lat > -0.845 ? -0.845 + (lat + 0.845) * 0.22 : lat
  const effLng = lat > -0.845 ? Math.max(lng, 119.888) : lng
  const x = (effLng - CENTER_LNG) * 132
  const z = -(effLat - CENTER_LAT) * 102
  return [x, z]
}

/** Konversi koordinat lat/lng Kota Palu ke posisi 3D pada papan miniatur [-6.3..6.3]. */
export function toWorld(lat: number, lng: number): [number, number] {
  const [ux, uz] = toWorldUnclamped(lat, lng)
  const x = THREE.MathUtils.clamp(ux, -6.3, 6.3)
  const z = THREE.MathUtils.clamp(uz, -6.3, 6.3)
  return [x, z]
}

export function canWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
