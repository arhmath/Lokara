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

/** Buat geometri balok bersudut membulat + bevel halus agar tidak terlihat kotak kaku. */
export function makeRoundedBox(w: number, h: number, d: number, r = 0.14, bevel = 0.04): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  const hw = w / 2 - bevel
  const hd = d / 2 - bevel
  const rad = Math.min(r, hw * 0.45, hd * 0.45)

  shape.moveTo(-hw + rad, -hd)
  shape.lineTo(hw - rad, -hd)
  shape.quadraticCurveTo(hw, -hd, hw, -hd + rad)
  shape.lineTo(hw, hd - rad)
  shape.quadraticCurveTo(hw, hd, hw - rad, hd)
  shape.lineTo(-hw + rad, hd)
  shape.quadraticCurveTo(-hw, hd, -hw, hd - rad)
  shape.lineTo(-hw, -hd + rad)
  shape.quadraticCurveTo(-hw, -hd, -hw + rad, -hd)

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 8,
  })
  geo.rotateX(-Math.PI / 2)
  geo.center()
  return geo
}
