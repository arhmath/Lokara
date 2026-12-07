import * as THREE from 'three'

export type CameraPreset = 'overview' | 'bay' | 'focus'

const CENTER_LAT = -0.8917
const CENTER_LNG = 119.8707

/** Konversi koordinat lat/lng Kota Palu ke posisi 3D pada papan miniatur [-5.6..5.6]. */
export function toWorld(lat: number, lng: number): [number, number] {
  const x = THREE.MathUtils.clamp((lng - CENTER_LNG) * 145, -5.6, 5.6)
  const z = THREE.MathUtils.clamp(-(lat - CENTER_LAT) * 105, -5.6, 5.6)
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
