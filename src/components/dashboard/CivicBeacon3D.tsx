import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { MapPin, Pause, Play, RotateCcw } from 'lucide-react'
import { statusHex } from '../../data'
import type { Report } from '../../lib/store'
import { useTheme } from '../../lib/theme'
import { canWebGL } from '../twin3d/geometry'

type CornerRadii = [number, number, number, number] // [NW (-x,-z), NE (+x,-z), SE (+x,+z), SW (-x,+z)]

/** Membuat THREE.Shape persegi panjang bersudut tumpul dalam koordinat dunia (x0..x1, z0..z1) untuk rotasi X = -90°. */
function makeParcelShape(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  radii: number | CornerRadii = 0.14,
): THREE.Shape {
  const [rNW, rNE, rSE, rSW]: CornerRadii =
    typeof radii === 'number' ? [radii, radii, radii, radii] : radii
  const xMin = Math.min(x0, x1)
  const xMax = Math.max(x0, x1)
  const yMin = -Math.max(z0, z1)
  const yMax = -Math.min(z0, z1)

  const s = new THREE.Shape()
  s.moveTo(xMin + rSW, yMin)
  s.lineTo(xMax - rSE, yMin)
  if (rSE > 0) s.absarc(xMax - rSE, yMin + rSE, rSE, -Math.PI / 2, 0, false)
  s.lineTo(xMax, yMax - rNE)
  if (rNE > 0) s.absarc(xMax - rNE, yMax - rNE, rNE, 0, Math.PI / 2, false)
  s.lineTo(xMin + rNW, yMax)
  if (rNW > 0) s.absarc(xMin + rNW, yMax - rNW, rNW, Math.PI / 2, Math.PI, false)
  s.lineTo(xMin, yMin + rSW)
  if (rSW > 0) s.absarc(xMin + rSW, yMin + rSW, rSW, Math.PI, Math.PI * 1.5, false)
  s.closePath()
  return s
}

function makeExtrudedSlab(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  height: number,
  radii: number | CornerRadii = 0.14,
  bevel = 0.015,
): THREE.ExtrudeGeometry {
  const shape = makeParcelShape(x0, z0, x1, z1, radii)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.005, height - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 14,
  })
  geo.rotateX(-Math.PI / 2)
  if (bevel > 0) geo.translate(0, bevel, 0)
  geo.computeVertexNormals()
  return geo
}

function makeGableRoofGeo(width: number, height: number, length: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape()
  s.moveTo(-width / 2, 0)
  s.lineTo(width / 2, 0)
  s.lineTo(0, height)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: length,
    bevelEnabled: false,
  })
  geo.translate(0, 0, -length / 2)
  geo.computeVertexNormals()
  return geo
}

/** Tekstur fasad jendela prosedural agar gedung memiliki ritme arsitektural tajam tanpa ratusan mesh tambahan. */
function createFacadeTexture({
  wall,
  windowDark,
  windowLit,
  trim,
  cols,
  rows,
  bandMode = 'grid',
  isDark,
}: {
  wall: string
  windowDark: string
  windowLit: string
  trim: string
  cols: number
  rows: number
  bandMode?: 'grid' | 'ribbon'
  isDark: boolean
}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = wall
  ctx.fillRect(0, 0, 256, 256)

  const padX = 16
  const padY = 18
  const innerW = 256 - padX * 2
  const innerH = 256 - padY * 2
  const rowH = innerH / rows

  for (let r = 0; r < rows; r++) {
    const y = padY + r * rowH
    if (bandMode === 'ribbon') {
      ctx.fillStyle = trim
      ctx.fillRect(0, y, 256, rowH * 0.34)
      ctx.fillStyle = isDark && r % 2 === 0 ? windowLit : windowDark
      ctx.fillRect(8, y + rowH * 0.36, 240, rowH * 0.54)
      // Mullion vertikal halus
      ctx.fillStyle = wall
      const step = 240 / cols
      for (let c = 1; c < cols; c++) {
        ctx.fillRect(8 + c * step - 1.5, y + rowH * 0.36, 3, rowH * 0.54)
      }
    } else {
      const colW = innerW / cols
      for (let c = 0; c < cols; c++) {
        const x = padX + c * colW
        const lit = isDark && ((r * 7 + c * 5) % 4 === 0)
        ctx.fillStyle = trim
        ctx.fillRect(x + colW * 0.14 - 1, y + rowH * 0.16 - 1, colW * 0.72 + 2, rowH * 0.62 + 2)
        ctx.fillStyle = lit ? windowLit : windowDark
        ctx.fillRect(x + colW * 0.16, y + rowH * 0.18, colW * 0.68, rowH * 0.56)
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createAwningTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 64
  const ctx = c.getContext('2d')!
  const stripes = 8
  const sw = c.width / stripes
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ea580c' : '#fff7ed'
    ctx.fillRect(i * sw, 0, sw, c.height)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')!
  const grad = ctx.createRadialGradient(128, 128, 30, 128, 128, 124)
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)')
  grad.addColorStop(0.68, 'rgba(15, 23, 42, 0.16)')
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

/** Interpolasi lintasan persegi bersudut lengkung agar kendaraan berbelok mulus tanpa pernah patah atau lompat. */
function sampleRoundedLoop(
  uRaw: number,
  halfSpan: number,
  cornerR: number,
  reverse = false,
): { x: number; z: number; angle: number } {
  const uNorm = (((reverse ? 1 - uRaw : uRaw) % 1) + 1) % 1
  const straight = (halfSpan - cornerR) * 2
  const arc = (Math.PI / 2) * cornerR
  const total = straight * 4 + arc * 4
  let d = uNorm * total

  const h = halfSpan
  const s = halfSpan - cornerR

  // 1. Sisi selatan: kiri (-s, +h) ke kanan (+s, +h)
  if (d < straight) {
    const x = -s + d
    return { x, z: h, angle: reverse ? Math.PI : 0 }
  }
  d -= straight
  // 2. Tikungan tenggara: pusat (+s, +s), sudut +PI/2 -> 0
  if (d < arc) {
    const a = Math.PI / 2 - (d / arc) * (Math.PI / 2)
    return {
      x: s + Math.cos(a) * cornerR,
      z: s + Math.sin(a) * cornerR,
      angle: (reverse ? Math.PI : 0) + (Math.PI / 2 - a),
    }
  }
  d -= arc
  // 3. Sisi timur: (+h, +s) ke (+h, -s)
  if (d < straight) {
    const z = s - d
    return { x: h, z, angle: reverse ? -Math.PI / 2 : Math.PI / 2 }
  }
  d -= straight
  // 4. Tikungan timur laut: pusat (+s, -s), sudut 0 -> -PI/2
  if (d < arc) {
    const a = -(d / arc) * (Math.PI / 2)
    return {
      x: s + Math.cos(a) * cornerR,
      z: -s + Math.sin(a) * cornerR,
      angle: (reverse ? -Math.PI / 2 : Math.PI / 2) - a,
    }
  }
  d -= arc
  // 5. Sisi utara: (+s, -h) ke (-s, -h)
  if (d < straight) {
    const x = s - d
    return { x, z: -h, angle: reverse ? 0 : Math.PI }
  }
  d -= straight
  // 6. Tikungan barat laut: pusat (-s, -s), sudut -PI/2 -> -PI
  if (d < arc) {
    const a = -Math.PI / 2 - (d / arc) * (Math.PI / 2)
    return {
      x: -s + Math.cos(a) * cornerR,
      z: -s + Math.sin(a) * cornerR,
      angle: (reverse ? 0 : Math.PI) + (-Math.PI / 2 - a),
    }
  }
  d -= arc
  // 7. Sisi barat: (-h, -s) ke (-h, +s)
  if (d < straight) {
    const z = -s + d
    return { x: -h, z, angle: reverse ? Math.PI / 2 : -Math.PI / 2 }
  }
  d -= straight
  // 8. Tikungan barat daya: pusat (-s, +s), sudut PI -> PI/2
  const a = Math.PI - (d / arc) * (Math.PI / 2)
  return {
    x: -s + Math.cos(a) * cornerR,
    z: s + Math.sin(a) * cornerR,
    angle: (reverse ? Math.PI / 2 : -Math.PI / 2) + (Math.PI - a),
  }
}

/** Posisi zona laporan pada blok kota isometrik berdasarkan kategori fasilitas LOKARA. */
function mapReportSpot(report: Report, idx: number): { x: number; z: number; y: number; zone: string } {
  const cat = report.category.toLowerCase()
  const jitter = ((idx % 3) - 1) * 0.14
  if (cat.includes('lampu')) {
    return { x: 1.44, z: -0.52 + jitter, y: 0.1, zone: 'Jaringan PJU Dishub' }
  }
  if (cat.includes('trotoar') || cat.includes('pedestrian')) {
    return { x: -0.42 + jitter, z: 0.56, y: 0.1, zone: 'Jalur Pedestrian Pusat' }
  }
  if (cat.includes('drainase')) {
    return { x: 1.44 + jitter, z: -1.32, y: 0.1, zone: 'Saluran Pesisir Teluk' }
  }
  if (cat.includes('rambu')) {
    return { x: 0.93, z: 0.93, y: 0.14, zone: 'Bundaran Lalu Lintas' }
  }
  if (cat.includes('sampah')) {
    return { x: -1.52 + jitter, z: 1.65, y: 0.1, zone: 'Permukiman & Taman' }
  }
  if (cat.includes('jalan')) {
    return { x: -0.93, z: 0.22 + jitter, y: 0.06, zone: 'Koridor Jalan Utama' }
  }
  return { x: 0.18 + jitter, z: 1.68, y: 0.1, zone: 'Fasilitas Ruang Publik' }
}

/** Penyesuaian otomatis zoom kamera ortografik agar maket blok kota selalu proporsional di semua ukuran layar. */
function IsoCameraController() {
  const { camera, size } = useThree()
  useEffect(() => {
    if (!(camera instanceof THREE.OrthographicCamera)) return
    const minSide = Math.min(size.width, size.height * 1.18)
    const targetZoom = THREE.MathUtils.clamp(minSide / 8.5, 24, 62)
    camera.zoom = targetZoom
    camera.position.set(10.5, 8.6, 10.5)
    camera.lookAt(0, 0.28, 0)
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height])
  return null
}

function ParkParcel({
  x0,
  z0,
  x1,
  z1,
  radii = 0.14,
  isDark,
  grass = true,
}: {
  x0: number
  z0: number
  x1: number
  z1: number
  radii?: number | CornerRadii
  isDark: boolean
  grass?: boolean
}) {
  const { curbGeo, grassGeo } = useMemo(() => {
    const cGeo = makeExtrudedSlab(x0, z0, x1, z1, 0.042, radii, 0.01)
    const pad = 0.105
    const gRadii: number | CornerRadii =
      typeof radii === 'number'
        ? Math.max(0.06, radii - pad * 0.7)
        : [
            Math.max(0.06, radii[0] - pad * 0.7),
            Math.max(0.06, radii[1] - pad * 0.7),
            Math.max(0.06, radii[2] - pad * 0.7),
            Math.max(0.06, radii[3] - pad * 0.7),
          ]
    const gGeo = grass ? makeExtrudedSlab(x0 + pad, z0 + pad, x1 - pad, z1 - pad, 0.024, gRadii, 0.007) : null
    return { curbGeo: cGeo, grassGeo: gGeo }
  }, [x0, z0, x1, z1, radii, grass])

  useEffect(() => {
    return () => {
      curbGeo.dispose()
      grassGeo?.dispose()
    }
  }, [curbGeo, grassGeo])

  return (
    <group position={[0, 0.03, 0]}>
      <mesh geometry={curbGeo} receiveShadow castShadow>
        <meshStandardMaterial color={isDark ? '#334155' : '#dfe7f0'} roughness={0.82} />
      </mesh>
      {grassGeo && (
        <mesh geometry={grassGeo} position={[0, 0.04, 0]} receiveShadow>
          <meshStandardMaterial color={isDark ? '#24583c' : '#6fbf59'} roughness={0.86} />
        </mesh>
      )}
    </group>
  )
}

function LayeredTree({ x, z, y = 0.094, s = 1, tone = 0 }: { x: number; z: number; y?: number; s?: number; tone?: number }) {
  const greens = [
    ['#54ad4a', '#6bc45c', '#3d8f38'],
    ['#469d49', '#61b85b', '#357d39'],
    ['#5fb64d', '#7ad065', '#47963c'],
  ][tone % 3]

  return (
    <group position={[x, y, z]} scale={s}>
      <mesh position={[0, 0.11, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.034, 0.22, 8]} />
        <meshStandardMaterial color="#7c583c" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.27, 0]} castShadow>
        <icosahedronGeometry args={[0.135, 2]} />
        <meshStandardMaterial color={greens[0]} roughness={0.78} />
      </mesh>
      <mesh position={[0.065, 0.23, 0.045]} castShadow>
        <icosahedronGeometry args={[0.095, 2]} />
        <meshStandardMaterial color={greens[2]} roughness={0.8} />
      </mesh>
      <mesh position={[-0.045, 0.33, -0.03]} castShadow>
        <icosahedronGeometry args={[0.09, 2]} />
        <meshStandardMaterial color={greens[1]} roughness={0.76} />
      </mesh>
    </group>
  )
}

function StreetLamp({ x, z, rotY = 0, isDark }: { x: number; z: number; rotY?: number; isDark: boolean }) {
  return (
    <group position={[x, 0.07, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.014, 0.02, 0.44, 8]} />
        <meshStandardMaterial color={isDark ? '#94a3b8' : '#334155'} metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0.055, 0.435, 0]} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[0.13, 0.018, 0.022]} />
        <meshStandardMaterial color={isDark ? '#94a3b8' : '#334155'} />
      </mesh>
      <mesh position={[0.11, 0.445, 0]}>
        <boxGeometry args={[0.055, 0.022, 0.036]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#f59e0b"
          emissiveIntensity={isDark ? 1.8 : 0.45}
        />
      </mesh>
    </group>
  )
}

/** 1. Kompleks RSUD & Layanan Publik Terpadu (Puncak Atas Berlian) + Helipad H */
function HospitalComplex({ isDark }: { isDark: boolean }) {
  const tex = useMemo(
    () =>
      createFacadeTexture({
        wall: isDark ? '#3a5566' : '#cbe3e6',
        windowDark: isDark ? '#152736' : '#5d8596',
        windowLit: '#fde68a',
        trim: isDark ? '#4d6d80' : '#eef7f8',
        cols: 6,
        rows: 8,
        bandMode: 'grid',
        isDark,
      }),
    [isDark],
  )
  const clinicTex = useMemo(
    () =>
      createFacadeTexture({
        wall: isDark ? '#2d4759' : '#d8edf2',
        windowDark: isDark ? '#1e3a8a' : '#1d5d9b',
        windowLit: '#93c5fd',
        trim: '#f8fafc',
        cols: 5,
        rows: 3,
        bandMode: 'ribbon',
        isDark,
      }),
    [isDark],
  )

  useEffect(() => {
    return () => {
      tex.dispose()
      clinicTex.dispose()
    }
  }, [tex, clinicTex])

  const roofColor = isDark ? '#476578' : '#e4f1f3'

  return (
    <group position={[-2.04, 0.094, -2.04]}>
      {/* Sayap utama belakang */}
      <mesh position={[-0.14, 0.72, -0.26]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 1.44, 0.46]} />
        <meshStandardMaterial map={tex} roughness={0.62} />
      </mesh>
      <mesh position={[-0.14, 1.455, -0.26]} castShadow>
        <boxGeometry args={[0.95, 0.035, 0.49]} />
        <meshStandardMaterial color={roofColor} roughness={0.5} />
      </mesh>
      {/* Penthouse mekanikal */}
      <mesh position={[0.12, 1.54, -0.26]} castShadow>
        <boxGeometry args={[0.28, 0.14, 0.24]} />
        <meshStandardMaterial color={roofColor} roughness={0.6} />
      </mesh>

      {/* Sayap menara Helipad di sebelahnya */}
      <mesh position={[-0.3, 0.58, 0.14]} castShadow receiveShadow>
        <boxGeometry args={[0.62, 1.16, 0.48]} />
        <meshStandardMaterial map={tex} roughness={0.62} />
      </mesh>
      <mesh position={[-0.3, 1.175, 0.14]} castShadow>
        <boxGeometry args={[0.65, 0.035, 0.51]} />
        <meshStandardMaterial color={roofColor} roughness={0.5} />
      </mesh>
      {/* Landasan Helipad H */}
      <group position={[-0.3, 1.196, 0.14]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.19, 24]} />
          <meshStandardMaterial color="#334155" roughness={0.75} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
          <ringGeometry args={[0.155, 0.175, 24]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
        {[-0.055, 0.055].map((hx, i) => (
          <mesh key={i} position={[hx, 0.004, 0]}>
            <boxGeometry args={[0.025, 0.004, 0.14]} />
            <meshBasicMaterial color="#f8fafc" />
          </mesh>
        ))}
        <mesh position={[0, 0.004, 0]}>
          <boxGeometry args={[0.11, 0.004, 0.025]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
      </group>

      {/* Sayap poliklinik depan lebih rendah */}
      <mesh position={[0.28, 0.28, 0.24]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.56, 0.42]} />
        <meshStandardMaterial map={clinicTex} roughness={0.5} />
      </mesh>
      <mesh position={[0.28, 0.57, 0.24]} castShadow>
        <boxGeometry args={[0.75, 0.03, 0.45]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} />
      </mesh>
      {/* Emblem palang layanan kesehatan */}
      <group position={[0.28, 0.62, 0.45]}>
        <mesh>
          <cylinderGeometry args={[0.065, 0.065, 0.025, 16]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0, 0.015]}>
          <boxGeometry args={[0.075, 0.024, 0.01]} />
          <meshBasicMaterial color="#10b981" />
        </mesh>
        <mesh position={[0, 0, 0.015]}>
          <boxGeometry args={[0.024, 0.075, 0.01]} />
          <meshBasicMaterial color="#10b981" />
        </mesh>
      </group>
    </group>
  )
}

/** 2. Balai Kota & Gedung Dinas PUPR (Pita Jendela Horizontal Bertingkat) */
function CivicOfficeBlock({ isDark }: { isDark: boolean }) {
  const floors = [0, 1, 2, 3, 4]
  return (
    <group position={[0, 0.094, -2.04]}>
      {/* Podium dasar */}
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.08, 0.1, 0.84]} />
        <meshStandardMaterial color={isDark ? '#334155' : '#e2e8f0'} roughness={0.7} />
      </mesh>
      {floors.map((f) => {
        const yBase = 0.1 + f * 0.2
        return (
          <group key={f} position={[0, yBase, 0]}>
            {/* Kaca curtain wall masuk ke dalam */}
            <mesh position={[0, 0.075, 0]} castShadow>
              <boxGeometry args={[0.94, 0.15, 0.7]} />
              <meshPhysicalMaterial
                color={isDark ? '#2563eb' : '#2b6cb0'}
                emissive={isDark && f % 2 === 1 ? '#1d4ed8' : '#000000'}
                emissiveIntensity={0.45}
                roughness={0.18}
                metalness={0.25}
                clearcoat={0.5}
              />
            </mesh>
            {/* Pelat spandrel putih menonjol */}
            <mesh position={[0, 0.175, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.02, 0.05, 0.78]} />
              <meshStandardMaterial color={isDark ? '#cbd5e1' : '#f4f8fc'} roughness={0.45} />
            </mesh>
          </group>
        )
      })}
      {/* Unit HVAC atap */}
      {[-0.24, 0.18].map((ux, i) => (
        <mesh key={i} position={[ux, 1.145, -0.1]} castShadow>
          <boxGeometry args={[0.2, 0.09, 0.22]} />
          <meshStandardMaterial color={isDark ? '#64748b' : '#cbd5e1'} roughness={0.6} />
        </mesh>
      ))}
      {/* Kanopi lobi depan */}
      <mesh position={[0, 0.18, 0.46]} castShadow>
        <boxGeometry args={[0.44, 0.03, 0.18]} />
        <meshStandardMaterial color="#2563eb" roughness={0.35} />
      </mesh>
    </group>
  )
}

/** 3. Pesisir Teluk Palu & Ikon Jembatan Kuning Ponulele (Sisi Pesisir Timur Laut) */
function PaluBayBridgeParcel({ isDark, paused }: { isDark: boolean; paused: boolean }) {
  const waterRef = useRef<THREE.Mesh>(null)
  const { seawallGeo, archGeo, cables } = useMemo(() => {
    const outer = makeParcelShape(1.18, -2.9, 2.9, -1.18, [0.14, 0.22, 0.14, 0.14])
    const hole = makeParcelShape(1.33, -2.75, 2.75, -1.33, 0.1)
    outer.holes.push(hole)
    const wall = new THREE.ExtrudeGeometry(outer, {
      depth: 0.068,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 12,
    })
    wall.rotateX(-Math.PI / 2)
    wall.translate(0, 0.01, 0)
    wall.computeVertexNormals()

    const span = 1.48
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-span / 2, 0.12, 0),
      new THREE.Vector3(0, 0.72, 0),
      new THREE.Vector3(span / 2, 0.12, 0),
    )
    const arch = new THREE.TubeGeometry(curve, 32, 0.026, 10, false)
    const cab: { x: number; h: number }[] = []
    for (let i = 1; i <= 7; i++) {
      const t = i / 8
      const pt = curve.getPoint(t)
      cab.push({ x: pt.x, h: Math.max(0.05, pt.y - 0.12) })
    }
    return { seawallGeo: wall, archGeo: arch, cables: cab }
  }, [])

  useEffect(() => {
    return () => {
      seawallGeo.dispose()
      archGeo.dispose()
    }
  }, [seawallGeo, archGeo])

  useFrame(({ clock }) => {
    if (paused || !waterRef.current) return
    waterRef.current.position.y = 0.064 + Math.sin(clock.getElapsedTime() * 1.6) * 0.005
  })

  return (
    <group>
      {/* Tanggul promenade Pantai Talise */}
      <mesh geometry={seawallGeo} position={[0, 0.03, 0]} receiveShadow castShadow>
        <meshStandardMaterial color={isDark ? '#334155' : '#e2e8f0'} roughness={0.76} />
      </mesh>
      {/* Dasar perairan Teluk Palu */}
      <mesh position={[2.04, 0.038, -2.04]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.46, 1.46]} />
        <meshStandardMaterial color={isDark ? '#0c4a6e' : '#0284c7'} roughness={0.7} />
      </mesh>
      {/* Permukaan air jernih berkilau */}
      <mesh ref={waterRef} position={[2.04, 0.064, -2.04]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.44, 1.44]} />
        <meshPhysicalMaterial
          color={isDark ? '#1d4ed8' : '#38bdf8'}
          roughness={0.12}
          metalness={0.12}
          clearcoat={0.85}
          clearcoatRoughness={0.12}
          transparent
          opacity={0.86}
        />
      </mesh>

      {/* Jembatan Kuning Ponulele membentang di atas teluk */}
      <group position={[2.04, 0.03, -2.04]}>
        {/* Ramp sambungan jalan di kedua ujung jembatan */}
        {[-0.81, 0.81].map((rx, i) => (
          <mesh key={i} position={[rx, 0.082, 0]} rotation={[0, 0, i === 0 ? 0.18 : -0.18]} receiveShadow>
            <boxGeometry args={[0.18, 0.026, 0.34]} />
            <meshStandardMaterial color={isDark ? '#334155' : '#475569'} roughness={0.8} />
          </mesh>
        ))}
        {/* Perahu patroli pesisir kecil di perairan teluk */}
        <group position={[-0.26, 0.044, 0.44]} rotation={[0, 0.42, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.19, 0.028, 0.075]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          <mesh position={[-0.02, 0.024, 0]}>
            <boxGeometry args={[0.075, 0.024, 0.052]} />
            <meshStandardMaterial color="#2563eb" roughness={0.35} />
          </mesh>
        </group>
        {/* Pilar beton kembar di air */}
        {[-0.56, 0.56].map((px, i) => (
          <mesh key={i} position={[px, 0.06, 0]} castShadow>
            <boxGeometry args={[0.1, 0.12, 0.42]} />
            <meshStandardMaterial color={isDark ? '#94a3b8' : '#cbd5e1'} roughness={0.65} />
          </mesh>
        ))}
        {/* Dek aspal jembatan & pagar putih */}
        <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.56, 0.036, 0.36]} />
          <meshStandardMaterial color={isDark ? '#334155' : '#475569'} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.131, 0]}>
          <boxGeometry args={[1.46, 0.004, 0.025]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
        {[-0.165, 0.165].map((zf, i) => (
          <mesh key={i} position={[0, 0.14, zf]} castShadow>
            <boxGeometry args={[1.56, 0.026, 0.028]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.45} />
          </mesh>
        ))}
        {/* Busur kembar kuning ikonik + kabel suspensi + palang pengaku atas */}
        {[-0.15, 0.15].map((zf, idx) => (
          <group key={idx} position={[0, 0, zf]}>
            <mesh geometry={archGeo} castShadow>
              <meshStandardMaterial color="#eab308" roughness={0.32} metalness={0.28} />
            </mesh>
            {cables.map((c, j) => (
              <mesh key={j} position={[c.x, 0.12 + c.h / 2, 0]}>
                <cylinderGeometry args={[0.005, 0.005, c.h, 6]} />
                <meshStandardMaterial color="#f8fafc" metalness={0.3} roughness={0.35} />
              </mesh>
            ))}
          </group>
        ))}
        {[-0.24, 0, 0.24].map((bx, i) => (
          <mesh key={i} position={[bx, i === 1 ? 0.42 : 0.375, 0]} castShadow>
            <boxGeometry args={[0.024, 0.02, 0.3]} />
            <meshStandardMaterial color="#ca8a04" roughness={0.35} metalness={0.25} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** 4. Menara Layanan & Gedung Parkir / Halte Bertingkat (Sisi Kiri-Atas) */
function TransitAndTowerParcel({ isDark }: { isDark: boolean }) {
  const towerTex = useMemo(
    () =>
      createFacadeTexture({
        wall: isDark ? '#334e68' : '#dceef5',
        windowDark: isDark ? '#0f2942' : '#487eb0',
        windowLit: '#bae6fd',
        trim: '#ffffff',
        cols: 4,
        rows: 7,
        bandMode: 'grid',
        isDark,
      }),
    [isDark],
  )
  useEffect(() => () => towerTex.dispose(), [towerTex])

  return (
    <group position={[-2.04, 0.094, 0]}>
      {/* Menara ramping berundak di sudut atas */}
      <group position={[-0.36, 0, -0.38]}>
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.52, 1.12, 0.52]} />
          <meshStandardMaterial map={towerTex} roughness={0.55} />
        </mesh>
        <mesh position={[0, 1.18, 0]} castShadow>
          <boxGeometry args={[0.36, 0.14, 0.36]} />
          <meshStandardMaterial color={isDark ? '#476582' : '#cbe4ee'} roughness={0.5} />
        </mesh>
      </group>

      {/* Gedung parkir / transit bertingkat terbuka */}
      <group position={[0.14, 0, 0.22]}>
        {[0.02, 0.22, 0.42, 0.62].map((dy, idx) => (
          <group key={idx} position={[0, dy, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.88, 0.036, 0.68]} />
              <meshStandardMaterial color={isDark ? '#475569' : '#cfd8e3'} roughness={0.78} />
            </mesh>
            {idx > 0 && (
              <>
                <mesh position={[0, 0.04, 0.325]} castShadow>
                  <boxGeometry args={[0.88, 0.048, 0.03]} />
                  <meshStandardMaterial color={isDark ? '#64748b' : '#e2e8f0'} />
                </mesh>
                <mesh position={[0, 0.04, -0.325]} castShadow>
                  <boxGeometry args={[0.88, 0.048, 0.03]} />
                  <meshStandardMaterial color={isDark ? '#64748b' : '#e2e8f0'} />
                </mesh>
              </>
            )}
          </group>
        ))}
        {/* Kolom struktur sudut & tengah */}
        {[
          [-0.4, -0.3],
          [0, -0.3],
          [0.4, -0.3],
          [-0.4, 0.3],
          [0, 0.3],
          [0.4, 0.3],
        ].map(([cx, cz], i) => (
          <mesh key={i} position={[cx, 0.32, cz]} castShadow>
            <boxGeometry args={[0.048, 0.62, 0.048]} />
            <meshStandardMaterial color={isDark ? '#94a3b8' : '#f1f5f9'} />
          </mesh>
        ))}
        {/* Boks tangga atap */}
        <mesh position={[-0.24, 0.69, -0.12]} castShadow>
          <boxGeometry args={[0.2, 0.11, 0.18]} />
          <meshStandardMaterial color={isDark ? '#64748b' : '#e2e8f0'} />
        </mesh>
      </group>
    </group>
  )
}

/** 5. Pusat Layanan Warga LOKARA (Gedung Kaca Mahkota Lengkung di Jantung Blok) */
function CentralCivicHub({ isDark }: { isDark: boolean }) {
  const hubTex = useMemo(
    () =>
      createFacadeTexture({
        wall: isDark ? '#1e3a5f' : '#2864a8',
        windowDark: isDark ? '#0f2544' : '#1b4980',
        windowLit: '#93c5fd',
        trim: '#f1f5f9',
        cols: 5,
        rows: 4,
        bandMode: 'ribbon',
        isDark,
      }),
    [isDark],
  )
  useEffect(() => () => hubTex.dispose(), [hubTex])

  return (
    <group position={[0, 0.094, 0]}>
      {/* Badan utama */}
      <mesh position={[0, 0.38, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.88, 0.76, 0.6]} />
        <meshStandardMaterial map={hubTex} roughness={0.36} metalness={0.18} />
      </mesh>
      {/* Atap mahkota lengkung biru muda */}
      <mesh position={[0, 0.76, -0.04]} rotation={[0, 0, Math.PI / 2]} scale={[0.35, 1, 1]} castShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.9, 20, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color={isDark ? '#3b82f6' : '#5aa2e8'} roughness={0.32} metalness={0.15} />
      </mesh>
      {/* Kanopi portiko masuk + 3 pilar */}
      <mesh position={[0, 0.2, 0.34]} castShadow>
        <boxGeometry args={[0.42, 0.035, 0.18]} />
        <meshStandardMaterial color="#dbeafe" roughness={0.4} />
      </mesh>
      {[-0.15, 0, 0.15].map((px, i) => (
        <mesh key={i} position={[px, 0.1, 0.4]} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 0.2, 10]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      ))}
    </group>
  )
}

/** 6. Kantor Koordinasi Dishub & Unit PJU (Gedung Terracotta Hangat di Sisi Kanan) */
function CoordinationStation({ isDark }: { isDark: boolean }) {
  const tex = useMemo(
    () =>
      createFacadeTexture({
        wall: isDark ? '#7c4d2b' : '#b87d4b',
        windowDark: isDark ? '#27170c' : '#5e3c23',
        windowLit: '#fef08a',
        trim: '#f8fafc',
        cols: 5,
        rows: 4,
        bandMode: 'ribbon',
        isDark,
      }),
    [isDark],
  )
  useEffect(() => () => tex.dispose(), [tex])

  return (
    <group position={[2.04, 0.094, 0]}>
      {/* Sayap memanjang */}
      <mesh position={[-0.16, 0.36, -0.18]} castShadow receiveShadow>
        <boxGeometry args={[0.88, 0.72, 0.46]} />
        <meshStandardMaterial map={tex} roughness={0.62} />
      </mesh>
      <mesh position={[-0.16, 0.73, -0.18]} castShadow>
        <boxGeometry args={[0.91, 0.03, 0.49]} />
        <meshStandardMaterial color={isDark ? '#cbd5e1' : '#f5ebe0'} />
      </mesh>
      {/* Sayap menonjol lebih tinggi */}
      <mesh position={[0.24, 0.44, 0.2]} castShadow receiveShadow>
        <boxGeometry args={[0.58, 0.88, 0.5]} />
        <meshStandardMaterial map={tex} roughness={0.62} />
      </mesh>
      <mesh position={[0.24, 0.89, 0.2]} castShadow>
        <boxGeometry args={[0.61, 0.03, 0.53]} />
        <meshStandardMaterial color={isDark ? '#cbd5e1' : '#f5ebe0'} />
      </mesh>
    </group>
  )
}

/** 7. Klaster Permukiman Warga (4 Rumah Atap Pelana Terracotta + Panel Surya) */
function ResidentialNeighborhood({ isDark }: { isDark: boolean }) {
  const roofGeo = useMemo(() => makeGableRoofGeo(0.48, 0.21, 0.45), [])
  const fasciaGeo = useMemo(() => makeGableRoofGeo(0.45, 0.19, 0.46), [])

  useEffect(() => {
    return () => {
      roofGeo.dispose()
      fasciaGeo.dispose()
    }
  }, [roofGeo, fasciaGeo])

  const homes: [number, number, number][] = [
    [-0.36, -0.34, 0],
    [0.36, -0.34, 0],
    [-0.36, 0.34, 0],
    [0.36, 0.34, 0],
  ]

  return (
    <group position={[-2.04, 0.094, 2.04]}>
      {/* Jalan setapak taman silang */}
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <boxGeometry args={[1.42, 0.01, 0.1]} />
        <meshStandardMaterial color={isDark ? '#475569' : '#e2e8f0'} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <boxGeometry args={[0.1, 0.01, 1.42]} />
        <meshStandardMaterial color={isDark ? '#475569' : '#e2e8f0'} roughness={0.85} />
      </mesh>

      {homes.map(([hx, hz, rot], idx) => (
        <group key={idx} position={[hx, 0, hz]} rotation={[0, rot, 0]}>
          {/* Dinding rumah hangat */}
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.4, 0.28, 0.38]} />
            <meshStandardMaterial color={isDark ? '#cbd5e1' : '#f8fafc'} roughness={0.68} />
          </mesh>
          {/* Pintu & jendela */}
          <mesh position={[0, 0.09, 0.193]}>
            <boxGeometry args={[0.08, 0.16, 0.01]} />
            <meshStandardMaterial color="#9a3412" />
          </mesh>
          {[-0.12, 0.12].map((wx, wi) => (
            <mesh key={wi} position={[wx, 0.16, 0.193]}>
              <boxGeometry args={[0.075, 0.075, 0.01]} />
              <meshStandardMaterial
                color={isDark ? '#fde68a' : '#38bdf8'}
                emissive={isDark ? '#f59e0b' : '#000000'}
                emissiveIntensity={0.6}
              />
            </mesh>
          ))}
          {/* Lis plafon putih tipis + genteng pelana terracotta hangat di atasnya */}
          <mesh position={[0, 0.278, 0]} castShadow>
            <boxGeometry args={[0.46, 0.022, 0.44]} />
            <meshStandardMaterial color="#ffffff" roughness={0.5} />
          </mesh>
          <mesh geometry={fasciaGeo} position={[0, 0.28, 0]} castShadow>
            <meshStandardMaterial color="#ffffff" roughness={0.5} />
          </mesh>
          <mesh geometry={roofGeo} position={[0, 0.288, 0]} castShadow>
            <meshStandardMaterial color="#d94e34" roughness={0.54} />
          </mesh>
          {/* Panel surya proporsional di satu sisi atap */}
          <mesh position={[0.11, 0.398, -0.04]} rotation={[0, 0, -0.72]}>
            <boxGeometry args={[0.115, 0.012, 0.17]} />
            <meshStandardMaterial color="#1e3a8a" metalness={0.45} roughness={0.22} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** 8. Paviliun Taman Lingkungan & Ruang Komunitas (Sisi Bawah-Tengah) */
function CommunityPavilion({ isDark }: { isDark: boolean }) {
  return (
    <group position={[0, 0.094, 2.04]}>
      {/* Dek teras kayu hangat */}
      <mesh position={[0.05, 0.018, 0.06]} receiveShadow>
        <boxGeometry args={[0.92, 0.036, 0.84]} />
        <meshStandardMaterial color={isDark ? '#78553a' : '#d6a87c'} roughness={0.8} />
      </mesh>
      {/* Sayap L paviliun modern */}
      <mesh position={[-0.18, 0.2, -0.14]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.36, 0.44]} />
        <meshStandardMaterial color={isDark ? '#cbd5e1' : '#f8fafc'} roughness={0.55} />
      </mesh>
      <mesh position={[0.2, 0.17, 0.14]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 0.3, 0.48]} />
        <meshStandardMaterial color={isDark ? '#94a3b8' : '#e2edf8'} roughness={0.55} />
      </mesh>
      {/* Dinding kaca biru menghadap taman */}
      <mesh position={[-0.18, 0.19, 0.085]}>
        <boxGeometry args={[0.38, 0.22, 0.015]} />
        <meshPhysicalMaterial color="#38bdf8" roughness={0.15} metalness={0.2} />
      </mesh>
      {/* Rangka pergola terbuka di atas teras */}
      <mesh position={[-0.14, 0.42, -0.14]} castShadow>
        <boxGeometry args={[0.42, 0.03, 0.38]} />
        <meshStandardMaterial color={isDark ? '#e2e8f0' : '#ffffff'} />
      </mesh>
    </group>
  )
}

/** 9. Pos Lapangan, Kanopi Utilitas & Kios Bergaris (Puncak Bawah Berlian — Profil Rendah) */
function FieldServicePlaza({ isDark }: { isDark: boolean }) {
  const awningTex = useMemo(() => createAwningTexture(), [])
  useEffect(() => () => awningTex.dispose(), [awningTex])

  return (
    <group position={[2.04, 0.094, 2.04]}>
      {/* Apron aspal pos layanan */}
      <mesh position={[0.04, 0.008, 0.04]} receiveShadow>
        <boxGeometry args={[1.38, 0.016, 1.38]} />
        <meshStandardMaterial color={isDark ? '#28354a' : '#4b5568'} roughness={0.85} />
      </mesh>

      {/* Kios pelayanan bergaris oranye-putih */}
      <group position={[-0.22, 0, -0.34]}>
        <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.52, 0.3, 0.32]} />
          <meshStandardMaterial color={isDark ? '#e2e8f0' : '#ffffff'} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.315, 0]} castShadow>
          <boxGeometry args={[0.55, 0.035, 0.35]} />
          <meshStandardMaterial color="#ea580c" roughness={0.45} />
        </mesh>
        {/* Kanopi garis-garis miring */}
        <mesh position={[0, 0.23, 0.2]} rotation={[0.38, 0, 0]} castShadow>
          <boxGeometry args={[0.5, 0.02, 0.14]} />
          <meshStandardMaterial map={awningTex} roughness={0.5} />
        </mesh>
      </group>

      {/* Kanopi pelataran fasilitas publik */}
      <group position={[0.04, 0, 0.22]}>
        <mesh position={[-0.28, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.34, 0.28, 0.44]} />
          <meshStandardMaterial color={isDark ? '#fbbf24' : '#facc15'} roughness={0.55} />
        </mesh>
        <mesh position={[0.05, 0.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.055, 0.56]} />
          <meshStandardMaterial color={isDark ? '#cbd5e1' : '#e2e8f0'} roughness={0.45} />
        </mesh>
        <mesh position={[0.05, 0.35, 0]}>
          <boxGeometry args={[0.94, 0.024, 0.58]} />
          <meshStandardMaterial color="#2563eb" roughness={0.35} />
        </mesh>
        {[
          [0.2, -0.18],
          [0.42, -0.18],
          [0.2, 0.18],
          [0.42, 0.18],
        ].map(([cx, cz], i) => (
          <mesh key={i} position={[cx, 0.17, cz]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.34, 8]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
        ))}
        {/* Dua pulau unit layanan */}
        {[-0.12, 0.12].map((iz, i) => (
          <mesh key={i} position={[0.31, 0.08, iz]} castShadow>
            <boxGeometry args={[0.16, 0.14, 0.07]} />
            <meshStandardMaterial color={i === 0 ? '#10b981' : '#ea580c'} roughness={0.4} />
          </mesh>
        ))}
      </group>

      {/* Totem penanda biru LOKARA di sudut depan */}
      <group position={[0.52, 0, 0.44]}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <boxGeometry args={[0.11, 0.4, 0.05]} />
          <meshStandardMaterial color="#2563eb" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.32, 0.028]}>
          <circleGeometry args={[0.032, 14]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  )
}

/** Marka jalan putus-putus, zebra cross, dan garis parkir di atas aspal (y = 0.034). */
function RoadMarkings() {
  const dashes = useMemo(() => {
    const out: { x: number; z: number; rotY: number; w: number; d: number }[] = []
    // Marka keliling luar (±3.18)
    for (let v = -2.6; v <= 2.6; v += 0.34) {
      out.push({ x: v, z: -3.18, rotY: 0, w: 0.17, d: 0.032 })
      out.push({ x: v, z: 3.18, rotY: 0, w: 0.17, d: 0.032 })
      out.push({ x: -3.18, z: v, rotY: Math.PI / 2, w: 0.17, d: 0.032 })
      out.push({ x: 3.18, z: v, rotY: Math.PI / 2, w: 0.17, d: 0.032 })
    }
    // Marka jalan dalam X = -0.93 dan X = +0.93 (lewati persimpangan & bundaran)
    const spans = [
      [-2.65, -1.35],
      [-0.5, 0.38],
      [1.48, 2.65],
    ]
    for (const [a, b] of spans) {
      for (let v = a; v <= b; v += 0.32) {
        out.push({ x: -0.93, z: v, rotY: Math.PI / 2, w: 0.16, d: 0.03 })
        if (!(v > 0.3 && v < 1.55)) {
          out.push({ x: 0.93, z: v, rotY: Math.PI / 2, w: 0.16, d: 0.03 })
        }
        out.push({ x: v, z: -0.93, rotY: 0, w: 0.16, d: 0.03 })
        if (!(v > 0.3 && v < 1.55)) {
          out.push({ x: v, z: 0.93, rotY: 0, w: 0.16, d: 0.03 })
        }
      }
    }
    // Zebra cross di 5 titik penyeberangan utama
    const crossings: [number, number, boolean][] = [
      [-0.93, -1.24, true],
      [-0.93, 0.62, true],
      [-1.24, -0.93, false],
      [0.36, 0.93, false],
      [0.93, 0.36, true],
    ]
    for (const [cx, cz, alongX] of crossings) {
      for (const off of [-0.135, -0.045, 0.045, 0.135]) {
        out.push(
          alongX
            ? { x: cx + off, z: cz, rotY: 0, w: 0.045, d: 0.18 }
            : { x: cx, z: cz + off, rotY: 0, w: 0.18, d: 0.045 },
        )
      }
    }
    return out
  }, [])

  return (
    <group position={[0, 0.033, 0]}>
      {dashes.map((m, i) => (
        <mesh key={i} position={[m.x, 0, m.z]} rotation={[-Math.PI / 2, 0, m.rotY]}>
          <planeGeometry args={[m.w, m.d]} />
          <meshBasicMaterial color="#e2e8f0" transparent opacity={0.82} />
        </mesh>
      ))}
    </group>
  )
}

/** Bundaran Taman Kota (Vatulemo Roundabout) di persimpangan (+0.93, +0.93) */
function RoundaboutIsland({ isDark }: { isDark: boolean }) {
  return (
    <group position={[0.93, 0.03, 0.93]}>
      {/* Cincin marka putus-putus melingkar */}
      {Array.from({ length: 16 }).map((_, i) => {
        const a = (i / 16) * Math.PI * 2
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.4, 0.004, Math.sin(a) * 0.4]}
            rotation={[-Math.PI / 2, 0, -a]}
          >
            <planeGeometry args={[0.028, 0.095]} />
            <meshBasicMaterial color="#e2e8f0" transparent opacity={0.85} />
          </mesh>
        )
      })}
      {/* Curb beton & pulau rumput bundar */}
      <mesh position={[0, 0.022, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.27, 0.28, 0.044, 28]} />
        <meshStandardMaterial color={isDark ? '#475569' : '#e2e8f0'} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.048, 0]} receiveShadow>
        <cylinderGeometry args={[0.225, 0.23, 0.02, 28]} />
        <meshStandardMaterial color={isDark ? '#24583c' : '#6fbf59'} roughness={0.85} />
      </mesh>
      <LayeredTree x={-0.07} z={-0.05} y={0.058} s={0.58} tone={0} />
      <LayeredTree x={0.08} z={0.04} y={0.058} s={0.52} tone={2} />
    </group>
  )
}

/** Kendaraan miniatur yang melaju mulus pada lintasan tertutup bersudut lengkung. */
function LoopVehicle({
  bodyColor,
  cabinColor,
  halfSpan,
  cornerR,
  speed,
  offset,
  reverse = false,
  paused,
}: {
  bodyColor: string
  cabinColor: string
  halfSpan: number
  cornerR: number
  speed: number
  offset: number
  reverse?: boolean
  paused: boolean
}) {
  const ref = useRef<THREE.Group>(null)
  const progressRef = useRef(offset)

  useEffect(() => {
    if (!ref.current) return
    const p = sampleRoundedLoop(progressRef.current, halfSpan, cornerR, reverse)
    ref.current.position.set(p.x, 0.034, p.z)
    ref.current.rotation.y = p.angle
  }, [halfSpan, cornerR, reverse])

  useFrame((_, dt) => {
    if (paused || !ref.current) return
    progressRef.current = (progressRef.current + dt * speed) % 1
    const p = sampleRoundedLoop(progressRef.current, halfSpan, cornerR, reverse)
    ref.current.position.set(p.x, 0.034, p.z)
    ref.current.rotation.y = p.angle
  })

  return (
    <group ref={ref}>
      {/* Bodi mobil */}
      <mesh position={[0, 0.048, 0]} castShadow>
        <boxGeometry args={[0.26, 0.068, 0.135]} />
        <meshStandardMaterial color={bodyColor} roughness={0.35} metalness={0.12} />
      </mesh>
      {/* Kabin kaca */}
      <mesh position={[-0.015, 0.096, 0]} castShadow>
        <boxGeometry args={[0.145, 0.052, 0.115]} />
        <meshStandardMaterial color={cabinColor} roughness={0.2} metalness={0.25} />
      </mesh>
      {/* 4 roda */}
      {[
        [-0.08, -0.068],
        [0.08, -0.068],
        [-0.08, 0.068],
        [0.08, 0.068],
      ].map(([wx, wz], i) => (
        <mesh key={i} position={[wx, 0.024, wz]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.018, 10]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} />
        </mesh>
      ))}
    </group>
  )
}

/** Pin arsitektural laporan nyata yang dapat diklik tanpa kristal/laser melayang berlebihan. */
function ReportMarkerPin({
  report,
  spot,
  active,
  onSelect,
}: {
  report: Report
  spot: { x: number; z: number; y: number }
  active: boolean
  onSelect: (r: Report) => void
}) {
  const color = statusHex[report.status]
  const groupRef = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)

  useFrame((_, dt) => {
    if (!groupRef.current) return
    const targetScale = active ? 1.24 : hovered ? 1.12 : 1
    const next = THREE.MathUtils.damp(groupRef.current.scale.x, targetScale, 10, dt)
    groupRef.current.scale.setScalar(next)
  })

  return (
    <group
      position={[spot.x, spot.y, spot.z]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(report)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Cincin penanda titik permukaan */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[0.09, active ? 0.165 : 0.135, 24]} />
        <meshBasicMaterial color={color} transparent opacity={active ? 0.95 : 0.65} side={THREE.DoubleSide} />
      </mesh>
      {/* Tiang halus & kepala pin tetes */}
      <group ref={groupRef}>
        <mesh position={[0, 0.19, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.36, 8]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.36, 0]} rotation={[Math.PI, 0, 0]} castShadow>
          <coneGeometry args={[0.095, 0.18, 16]} />
          <meshStandardMaterial color={color} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.47, 0]} castShadow>
          <sphereGeometry args={[0.105, 18, 14]} />
          <meshStandardMaterial color={color} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.47, 0]}>
          <sphereGeometry args={[0.048, 12, 10]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  )
}

function IsometricCityScene({
  mode,
  paused,
  targetYawRef,
  draggingRef,
  markers,
  activeId,
  onPickReport,
}: {
  mode: 'citizen' | 'admin'
  paused: boolean
  targetYawRef: React.MutableRefObject<number>
  draggingRef: React.MutableRefObject<boolean>
  markers: { report: Report; spot: { x: number; z: number; y: number; zone: string } }[]
  activeId: string | null
  onPickReport: (r: Report) => void
}) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const turntableRef = useRef<THREE.Group>(null)

  const { plinthLowerGeo, plinthUpperGeo, asphaltGeo, shadowTex } = useMemo(() => {
    return {
      plinthLowerGeo: makeExtrudedSlab(-3.66, -3.66, 3.66, 3.66, 0.09, 0.52, 0.02),
      plinthUpperGeo: makeExtrudedSlab(-3.58, -3.58, 3.58, 3.58, 0.15, 0.48, 0.022),
      asphaltGeo: makeExtrudedSlab(-3.46, -3.46, 3.46, 3.46, 0.03, 0.42, 0.008),
      shadowTex: createShadowTexture(),
    }
  }, [])

  useEffect(() => {
    return () => {
      plinthLowerGeo.dispose()
      plinthUpperGeo.dispose()
      asphaltGeo.dispose()
      shadowTex.dispose()
    }
  }, [plinthLowerGeo, plinthUpperGeo, asphaltGeo, shadowTex])

  useFrame(({ clock }, dt) => {
    if (!turntableRef.current) return
    const idleSway =
      !paused && !draggingRef.current ? Math.sin(clock.getElapsedTime() * 0.34) * 0.095 : 0
    const goal = targetYawRef.current + idleSway
    turntableRef.current.rotation.y = THREE.MathUtils.damp(
      turntableRef.current.rotation.y,
      goal,
      6.5,
      dt,
    )
  })

  const trees: [number, number, number, number][] = [
    [-2.74, -1.34, 0.85, 0],
    [-1.34, -2.72, 0.9, 1],
    [-0.52, -1.36, 0.82, 2],
    [0.52, -1.36, 0.86, 0],
    [-2.7, 0.52, 0.88, 1],
    [-1.36, -0.52, 0.8, 2],
    [-0.52, -0.48, 0.82, 0],
    [0.48, -0.48, 0.85, 1],
    [-0.5, 0.48, 0.78, 2],
    [1.36, -0.52, 0.84, 0],
    [2.72, 0.54, 0.88, 1],
    [-2.74, 1.38, 0.82, 2],
    [-1.34, 2.74, 0.84, 0],
    [-0.52, 1.42, 0.88, 1],
    [0.5, 2.68, 0.9, 2],
    [-0.48, 2.68, 0.82, 0],
    [1.36, 2.72, 0.8, 1],
    [2.72, -1.26, 0.78, 2],
  ]

  return (
    <group ref={turntableRef}>
      {/* Bayangan kontak lembut di bawah maket */}
      <mesh position={[0, -0.27, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9.2, 9.2]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={isDark ? 0.65 : 0.85} depthWrite={false} />
      </mesh>

      {/* Alas maket berlapis (Plinth arsitektural) */}
      <mesh geometry={plinthLowerGeo} position={[0, -0.24, 0]} receiveShadow>
        <meshStandardMaterial color={isDark ? '#0f172a' : '#94a3b8'} roughness={0.75} />
      </mesh>
      <mesh geometry={plinthUpperGeo} position={[0, -0.15, 0]} receiveShadow castShadow>
        <meshStandardMaterial color={isDark ? '#1e293b' : '#d5dfec'} roughness={0.78} />
      </mesh>

      {/* Jaringan jalan aspal utama */}
      <mesh geometry={asphaltGeo} position={[0, 0, 0]} receiveShadow>
        <meshStandardMaterial color={isDark ? '#232f45' : '#3b4354'} roughness={0.88} />
      </mesh>

      <RoadMarkings />
      <RoundaboutIsland isDark={isDark} />

      {/* 8 Parsel Blok Kota + 1 Parsel Teluk Palu & Jembatan Kuning */}
      <ParkParcel x0={-2.9} z0={-2.9} x1={-1.18} z1={-1.18} radii={[0.24, 0.14, 0.14, 0.14]} isDark={isDark} />
      <ParkParcel x0={-0.68} z0={-2.9} x1={0.68} z1={-1.18} radii={0.14} isDark={isDark} />
      <PaluBayBridgeParcel isDark={isDark} paused={paused} />

      <ParkParcel x0={-2.9} z0={-0.68} x1={-1.18} z1={0.68} radii={0.14} isDark={isDark} />
      <ParkParcel x0={-0.68} z0={-0.68} x1={0.68} z1={0.68} radii={[0.14, 0.14, 0.42, 0.14]} isDark={isDark} />
      <ParkParcel x0={1.18} z0={-0.68} x1={2.9} z1={0.68} radii={[0.14, 0.14, 0.14, 0.42]} isDark={isDark} />

      <ParkParcel x0={-2.9} z0={1.18} x1={-1.18} z1={2.9} radii={[0.14, 0.14, 0.14, 0.24]} isDark={isDark} />
      <ParkParcel x0={-0.68} z0={1.18} x1={0.68} z1={2.9} radii={[0.14, 0.42, 0.14, 0.14]} isDark={isDark} />
      <ParkParcel x0={1.18} z0={1.18} x1={2.9} z1={2.9} radii={[0.42, 0.14, 0.24, 0.14]} isDark={isDark} />

      {/* Bangunan Arsitektural pada Setiap Parsel */}
      <HospitalComplex isDark={isDark} />
      <CivicOfficeBlock isDark={isDark} />
      <TransitAndTowerParcel isDark={isDark} />
      <CentralCivicHub isDark={isDark} />
      <CoordinationStation isDark={isDark} />
      <ResidentialNeighborhood isDark={isDark} />
      <CommunityPavilion isDark={isDark} />
      <FieldServicePlaza isDark={isDark} />

      {/* Pepohonan berlapis & Lampu PJU */}
      {trees.map(([tx, tz, ts, tone], idx) => (
        <LayeredTree key={idx} x={tx} z={tz} s={ts} tone={tone} />
      ))}
      <StreetLamp x={-1.24} z={-1.24} rotY={Math.PI / 4} isDark={isDark} />
      <StreetLamp x={0.62} z={-1.24} rotY={-Math.PI / 4} isDark={isDark} />
      <StreetLamp x={-1.24} z={0.62} rotY={Math.PI / 4} isDark={isDark} />
      <StreetLamp x={1.24} z={-1.24} rotY={0} isDark={isDark} />
      <StreetLamp x={-0.62} z={1.24} rotY={Math.PI} isDark={isDark} />
      <StreetLamp x={2.82} z={-1.24} rotY={Math.PI} isDark={isDark} />

      {/* Kendaraan operasional melaju mulus mengikuti sirkuit jalan */}
      <LoopVehicle
        bodyColor={mode === 'admin' ? '#ea580c' : '#ffffff'}
        cabinColor="#2563eb"
        halfSpan={3.06}
        cornerR={0.34}
        speed={0.032}
        offset={0.08}
        paused={paused}
      />
      <LoopVehicle
        bodyColor="#f59e0b"
        cabinColor="#1e293b"
        halfSpan={3.3}
        cornerR={0.38}
        speed={0.026}
        offset={0.56}
        reverse
        paused={paused}
      />
      <LoopVehicle
        bodyColor="#10b981"
        cabinColor="#f8fafc"
        halfSpan={0.93}
        cornerR={0.22}
        speed={0.045}
        offset={0.25}
        paused={paused}
      />

      {/* Pin lokasi laporan warga aktif */}
      {markers.map(({ report, spot }) => (
        <ReportMarkerPin
          key={report.id}
          report={report}
          spot={spot}
          active={report.id === activeId}
          onSelect={onPickReport}
        />
      ))}
    </group>
  )
}

/** Fallback SVG isometrik mendetail jika browser tidak mendukung WebGL (ukuran eksplisit mencegah CLS, R-40). */
function StaticIsoFallback({ accentColor }: { accentColor: string }) {
  return (
    <svg
      viewBox="0 0 360 240"
      width="360"
      height="240"
      role="img"
      aria-label="Maket isometrik blok kota dan Teluk Palu LOKARA"
      className="h-full w-full"
    >
      <rect width="360" height="240" fill="none" />
      {/* Alas berlian isometrik */}
      <polygon points="180,34 332,118 180,204 28,118" fill="#3b4354" />
      <polygon points="28,118 180,204 180,214 28,128" fill="#94a3b8" />
      <polygon points="332,118 180,204 180,214 332,128" fill="#64748b" />
      {/* Parsel hijau & teluk */}
      <polygon points="180,50 242,84 180,118 118,84" fill="#6fbf59" />
      <polygon points="252,90 308,120 252,152 196,120" fill="#38bdf8" />
      <polygon points="108,90 164,120 108,152 52,120" fill="#6fbf59" />
      <polygon points="180,130 242,164 180,194 118,164" fill="#6fbf59" />
      {/* Gedung utama bertingkat */}
      <polygon points="180,44 206,58 206,96 180,110" fill="#2563eb" />
      <polygon points="180,44 154,58 154,96 180,110" fill="#60a5fa" />
      <polygon points="180,30 206,44 180,58 154,44" fill="#eff6ff" />
      {/* Busur Jembatan Kuning Ponulele */}
      <path d="M224 126 Q252 88 282 126" fill="none" stroke="#eab308" strokeWidth="4.5" strokeLinecap="round" />
      {/* Pin laporan aktif */}
      <circle cx="180" cy="142" r="10" fill={accentColor} stroke="#ffffff" strokeWidth="2.5" />
      <circle cx="180" cy="142" r="3.5" fill="#ffffff" />
    </svg>
  )
}

export function CivicBeacon3D({
  accentColor = '#2563eb',
  mode = 'citizen',
  caption,
  reports = [],
  selectedReportId,
  onSelectReport,
  className = '',
}: {
  accentColor?: string
  mode?: 'citizen' | 'admin'
  caption?: string
  reports?: Report[]
  selectedReportId?: string | null
  onSelectReport?: (report: Report) => void
  className?: string
}) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const [gl] = useState(canWebGL)
  const reduceMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  const [userPaused, setUserPaused] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [rotated, setRotated] = useState(false)
  const paused = reduceMotion || userPaused

  const markers = useMemo(
    () => reports.slice(0, 4).map((report, idx) => ({ report, spot: mapReportSpot(report, idx) })),
    [reports],
  )

  const [internalId, setInternalId] = useState<string | null>(null)
  const activeId = selectedReportId ?? internalId ?? markers[0]?.report.id ?? null
  const activeEntry = markers.find((m) => m.report.id === activeId) ?? markers[0] ?? null

  const targetYawRef = useRef(0)
  const draggingRef = useRef(false)
  const dragStartXRef = useRef(0)
  const dragBaseYawRef = useRef(0)

  const focusReport = useCallback(
    (r: Report) => {
      setInternalId(r.id)
      onSelectReport?.(r)
      const found = markers.find((m) => m.report.id === r.id)
      if (found) {
        const slightAngle = THREE.MathUtils.clamp((-found.spot.x + found.spot.z) * 0.08, -0.35, 0.35)
        targetYawRef.current = slightAngle
        setRotated(Math.abs(slightAngle) > 0.03)
      }
    },
    [markers, onSelectReport],
  )

  const resetAngle = () => {
    targetYawRef.current = 0
    setRotated(false)
  }

  return (
    <div
      className={`relative select-none overflow-hidden rounded-2xl border border-line border-b-2 bg-gradient-to-b from-[#eef4fc] via-[#f6f9fe] to-[#e9eff8] shadow-soft dark:border-slate-800 dark:from-[#0d172a] dark:via-[#111e36] dark:to-[#0b1324] ${className}`}
    >
      {gl ? (
        <div
          onPointerDown={(e) => {
            draggingRef.current = true
            setIsDragging(true)
            dragStartXRef.current = e.clientX
            dragBaseYawRef.current = targetYawRef.current
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return
            const dx = e.clientX - dragStartXRef.current
            targetYawRef.current = dragBaseYawRef.current + dx * 0.011
            if (Math.abs(targetYawRef.current) > 0.04) setRotated(true)
          }}
          onPointerUp={() => {
            draggingRef.current = false
            setIsDragging(false)
          }}
          onPointerCancel={() => {
            draggingRef.current = false
            setIsDragging(false)
          }}
          onPointerLeave={() => {
            draggingRef.current = false
            setIsDragging(false)
          }}
          className={`h-full w-full touch-pan-y ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        >
          <Canvas
            orthographic
            shadows="soft"
            dpr={[1, 2]}
            frameloop="always"
            style={{ touchAction: 'pan-y' }}
            camera={{ position: [10.5, 8.6, 10.5], zoom: 38, near: -30, far: 80 }}
            gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
          >
            <IsoCameraController />
            <hemisphereLight
              args={[isDark ? '#cbd5e1' : '#f4f9ff', isDark ? '#1e293b' : '#9ab0c9', isDark ? 0.68 : 0.92]}
            />
            <directionalLight
              position={[-8, 14, 5]}
              intensity={isDark ? 1.18 : 1.52}
              color={isDark ? '#e0f2fe' : '#fffdf5'}
              castShadow
              shadow-mapSize-width={2048}
              shadow-mapSize-height={2048}
              shadow-camera-left={-5.8}
              shadow-camera-right={5.8}
              shadow-camera-top={5.8}
              shadow-camera-bottom={-5.8}
              shadow-camera-near={1}
              shadow-camera-far={32}
              shadow-bias={-0.0004}
            />
            <directionalLight position={[7, 5, -7]} intensity={isDark ? 0.28 : 0.34} color="#dbeafe" />

            <IsometricCityScene
              mode={mode}
              paused={paused}
              targetYawRef={targetYawRef}
              draggingRef={draggingRef}
              markers={markers}
              activeId={activeId}
              onPickReport={focusReport}
            />
          </Canvas>
        </div>
      ) : (
        <StaticIsoFallback accentColor={accentColor} />
      )}

      {/* Baris HUD Atas: Label titik aktif di kiri & tombol kontrol sudut/jeda di kanan (target sentuh >= 44px di mobile, R-03) */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex items-start justify-between gap-2">
        <div className="pointer-events-auto min-w-0 max-w-[62%] rounded-xl border border-line bg-white/95 px-3 py-1.5 text-[11px] shadow-sm sm:max-w-[68%] dark:border-slate-700 dark:bg-slate-900/95">
          {activeEntry ? (
            <div className="flex items-center gap-1.5">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: statusHex[activeEntry.report.status] }}
                aria-hidden="true"
              />
              <span className="shrink-0 font-extrabold text-civic tabular-nums">{activeEntry.report.code}</span>
              <span className="truncate font-semibold text-navy">{activeEntry.spot.zone}</span>
            </div>
          ) : (
            <span className="inline-flex max-w-full items-center gap-1.5 truncate font-semibold text-navy">
              <MapPin className="size-3.5 shrink-0 text-civic" aria-hidden="true" />
              <span className="truncate">{caption || 'Maket Isometrik Kota & Teluk Palu'}</span>
            </span>
          )}
        </div>

        {gl && (
          <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
            {rotated && (
              <button
                type="button"
                onClick={resetAngle}
                aria-label="Kembalikan sudut pandang isometrik awal"
                title="Reset sudut 45°"
                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl border border-line bg-white/95 px-3 py-1.5 text-xs font-bold text-navy shadow-sm transition-colors hover:border-civic hover:text-civic sm:min-h-9 sm:min-w-0 sm:px-2.5 sm:py-1 sm:text-[11px] dark:border-slate-700 dark:bg-slate-900/95"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
            {!reduceMotion && (
              <button
                type="button"
                onClick={() => setUserPaused((p) => !p)}
                aria-pressed={userPaused}
                aria-label={userPaused ? 'Putar animasi maket kota 3D' : 'Jeda animasi maket kota 3D'}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-white/95 px-3 py-1.5 text-xs font-bold text-navy shadow-sm transition-colors hover:border-civic hover:text-civic sm:min-h-9 sm:px-2.5 sm:py-1 sm:text-[11px] dark:border-slate-700 dark:bg-slate-900/95"
              >
                {userPaused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
                <span>{userPaused ? 'Putar' : 'Jeda'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Pemilih titik laporan simetris di bawah (tengah di HP, kanan bawah di desktop) */}
      {markers.length > 1 && (
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex justify-center sm:left-auto sm:right-2.5 sm:justify-end">
          <div
            role="group"
            aria-label="Pilih titik laporan pada maket 3D"
            className="pointer-events-auto grid max-w-full grid-flow-col auto-cols-fr gap-1 rounded-xl border border-line bg-white/95 p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900/95"
          >
            {markers.map(({ report }) => {
              const isAct = report.id === activeId
              const shortCode = report.code.replace(/^LOK-/, '#').replace(/^LKR-\d{8}-/, '#')
              return (
                <button
                  key={report.id}
                  type="button"
                  aria-pressed={isAct}
                  aria-label={`Fokus titik ${report.code}: ${report.title}`}
                  title={report.code}
                  onClick={() => focusReport(report)}
                  className={`min-h-11 whitespace-nowrap rounded-lg px-2.5 py-1 text-center text-[11px] font-extrabold tabular-nums transition-colors sm:min-h-8 sm:px-2.5 sm:py-0.5 sm:text-[10px] ${
                    isAct
                      ? 'bg-civic text-white'
                      : 'text-muted hover:bg-cloud hover:text-navy dark:hover:bg-slate-800'
                  }`}
                >
                  {shortCode}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
