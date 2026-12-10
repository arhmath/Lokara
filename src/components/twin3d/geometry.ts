import * as THREE from 'three'

export type CameraPreset = 'overview' | 'bay' | 'focus'

export const CENTER_LAT = -0.8917
export const CENTER_LNG = 119.8707
export const BOARD_SIZE = 13.6
export const BOARD_HALF = BOARD_SIZE / 2

/** Konversi koordinat lat/lng Kota Palu ke posisi 3D pada papan miniatur tanpa clamp. */
export function toWorldUnclamped(lat: number, lng: number): [number, number] {
  const x = (lng - CENTER_LNG) * 145
  const z = -(lat - CENTER_LAT) * 105
  return [x, z]
}

/** Konversi koordinat lat/lng Kota Palu ke posisi 3D pada papan miniatur [-5.6..5.6]. */
export function toWorld(lat: number, lng: number): [number, number] {
  const [ux, uz] = toWorldUnclamped(lat, lng)
  const x = THREE.MathUtils.clamp(ux, -5.6, 5.6)
  const z = THREE.MathUtils.clamp(uz, -5.6, 5.6)
  return [x, z]
}

/** Hitung batas geografis (lat/lng) dari tile Web Mercator (z, x, y). */
export function tileGeoBounds(z: number, tx: number, ty: number) {
  const n = 2 ** z
  const lngLeft = (tx / n) * 360 - 180
  const lngRight = ((tx + 1) / n) * 360 - 180
  const toLat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI
  return {
    latTop: toLat(ty),
    latBottom: toLat(ty + 1),
    lngLeft,
    lngRight,
  }
}

export function canWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
