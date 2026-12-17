import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { AnimatePresence, motion } from 'motion/react'
import { flow } from '../data'
import { useTheme } from '../lib/theme'
import { Badge } from './ui'
import { Grow, Pin } from './miniature'

gsap.registerPlugin(ScrollTrigger)

const HOLE: [number, number] = [1.6, 0.2]

const CHAPTERS = [
  {
    title: 'Foto dan tandai lokasi',
    text: 'Ambil foto kerusakan, lalu tandai titiknya di peta. Cukup beberapa menit.',
    status: flow[0],
    color: '#f59e0b',
    look: [0, 0] as [number, number],
    zoom: 1,
  },
  {
    title: 'Admin memeriksa',
    text: 'Setiap laporan diperiksa lebih dulu sebelum diteruskan ke pihak terkait.',
    status: flow[1],
    color: '#2563eb',
    look: HOLE,
    zoom: 2.15,
  },
  {
    title: 'Pihak terkait bertindak',
    text: 'Admin menghubungi tim terkait. Catatan tindak lanjut tampil terbuka di riwayat status.',
    status: flow[3],
    color: '#6366f1',
    look: HOLE,
    zoom: 2.55,
  },
  {
    title: 'Pantau sampai selesai',
    text: 'Status berubah setelah ada bukti. Kamu selalu tahu laporanmu sudah sampai mana.',
    status: flow[4],
    color: '#35b779',
    look: [0, 0] as [number, number],
    zoom: 1.15,
  },
]

function makeRoundedSlab(w: number, d: number, h: number, radius = 0.25, bevel = 0.02): THREE.ExtrudeGeometry {
  const hw = w / 2
  const hd = d / 2
  const r = Math.min(radius, hw, hd)
  const s = new THREE.Shape()
  s.moveTo(-hw + r, -hd)
  s.lineTo(hw - r, -hd)
  s.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0, false)
  s.lineTo(hw, hd - r)
  s.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false)
  s.lineTo(-hw + r, hd)
  s.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-hw, -hd + r)
  s.absarc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5, false)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.01, h - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 12,
  })
  geo.rotateX(-Math.PI / 2)
  if (bevel > 0) geo.translate(0, bevel, 0)
  geo.computeVertexNormals()
  return geo
}

function makeGableGeo(w: number, h: number, l: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0)
  s.lineTo(w / 2, 0)
  s.lineTo(0, h)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false })
  geo.translate(0, 0, -l / 2)
  geo.computeVertexNormals()
  return geo
}

function makeFacadeTex(
  wall: string,
  winDark: string,
  winLit: string,
  trim: string,
  cols: number,
  rows: number,
  ribbon: boolean,
  isDark: boolean,
): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, 256, 256)

  const padX = 16
  const padY = 18
  const rowH = (256 - padY * 2) / rows
  const innerW = 256 - padX * 2

  for (let r = 0; r < rows; r++) {
    const y = padY + r * rowH
    if (ribbon) {
      ctx.fillStyle = trim
      ctx.fillRect(0, y, 256, rowH * 0.32)
      ctx.fillStyle = isDark && r % 2 === 0 ? winLit : winDark
      ctx.fillRect(10, y + rowH * 0.35, 236, rowH * 0.52)
      ctx.fillStyle = wall
      const step = 236 / cols
      for (let i = 1; i < cols; i++) {
        ctx.fillRect(10 + i * step - 1.5, y + rowH * 0.35, 3, rowH * 0.52)
      }
    } else {
      const colW = innerW / cols
      for (let i = 0; i < cols; i++) {
        const x = padX + i * colW
        const lit = isDark && (r * 5 + i * 3) % 3 === 0
        ctx.fillStyle = trim
        ctx.fillRect(x + colW * 0.14 - 1, y + rowH * 0.16 - 1, colW * 0.72 + 2, rowH * 0.6 + 2)
        ctx.fillStyle = lit ? winLit : winDark
        ctx.fillRect(x + colW * 0.16, y + rowH * 0.18, colW * 0.68, rowH * 0.54)
      }
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeAwningTex(): THREE.CanvasTexture {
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

function sampleLoop(uRaw: number, halfSpan: number, cornerR: number, reverse = false) {
  const u = (((reverse ? 1 - uRaw : uRaw) % 1) + 1) % 1
  const straight = (halfSpan - cornerR) * 2
  const arc = (Math.PI / 2) * cornerR
  let d = u * (straight * 4 + arc * 4)
  const h = halfSpan
  const s = halfSpan - cornerR

  if (d < straight) return { x: -s + d, z: h, angle: reverse ? Math.PI : 0 }
  d -= straight
  if (d < arc) {
    const a = Math.PI / 2 - (d / arc) * (Math.PI / 2)
    return { x: s + Math.cos(a) * cornerR, z: s + Math.sin(a) * cornerR, angle: (reverse ? Math.PI : 0) + (Math.PI / 2 - a) }
  }
  d -= arc
  if (d < straight) return { x: h, z: s - d, angle: reverse ? -Math.PI / 2 : Math.PI / 2 }
  d -= straight
  if (d < arc) {
    const a = -(d / arc) * (Math.PI / 2)
    return { x: s + Math.cos(a) * cornerR, z: -s + Math.sin(a) * cornerR, angle: (reverse ? -Math.PI / 2 : Math.PI / 2) - a }
  }
  d -= arc
  if (d < straight) return { x: s - d, z: -h, angle: reverse ? 0 : Math.PI }
  d -= straight
  if (d < arc) {
    const a = -Math.PI / 2 - (d / arc) * (Math.PI / 2)
    return { x: -s + Math.cos(a) * cornerR, z: -s + Math.sin(a) * cornerR, angle: (reverse ? 0 : Math.PI) + (-Math.PI / 2 - a) }
  }
  d -= arc
  if (d < straight) return { x: -h, z: -s + d, angle: reverse ? Math.PI / 2 : -Math.PI / 2 }
  d -= straight
  const a = -Math.PI - (d / arc) * (Math.PI / 2)
  return { x: -s + Math.cos(a) * cornerR, z: s + Math.sin(a) * cornerR, angle: (reverse ? Math.PI / 2 : -Math.PI / 2) + (-Math.PI - a) }
}

function CanopyTree({ p, s = 1, dark }: { p: [number, number, number]; s?: number; dark: boolean }) {
  const leafA = dark ? '#2d7a4f' : '#43a05b'
  const leafB = dark ? '#3a9161' : '#5bb96f'
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 0.16, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.065, 0.32, 8]} />
        <meshStandardMaterial color="#7c573c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.44, 0]} castShadow>
        <dodecahedronGeometry args={[0.24, 1]} />
        <meshStandardMaterial color={leafA} roughness={0.82} />
      </mesh>
      <mesh position={[0.12, 0.36, 0.08]} castShadow>
        <dodecahedronGeometry args={[0.16, 1]} />
        <meshStandardMaterial color={leafB} roughness={0.82} />
      </mesh>
      <mesh position={[-0.1, 0.38, -0.07]} castShadow>
        <dodecahedronGeometry args={[0.15, 1]} />
        <meshStandardMaterial color={leafB} roughness={0.82} />
      </mesh>
    </group>
  )
}

function StreetLamp({ p, dark }: { p: [number, number, number]; dark: boolean }) {
  return (
    <group position={p}>
      <mesh position={[0, 0.38, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.035, 0.76, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.3} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <sphereGeometry args={[0.075, 12, 10]} />
        <meshStandardMaterial
          color="#fde68a"
          emissive="#fbbf24"
          emissiveIntensity={dark ? 2.1 : 0.7}
        />
      </mesh>
    </group>
  )
}

function LoopCar({
  color,
  offset,
  speed,
  halfSpan,
  reverse,
  reduce,
}: {
  color: string
  offset: number
  speed: number
  halfSpan: number
  reverse?: boolean
  reduce: boolean
}) {
  const ref = useRef<THREE.Group>(null)
  const uRef = useRef(offset)
  useFrame((_, dt) => {
    if (!ref.current) return
    if (!reduce) uRef.current = (uRef.current + dt * speed) % 1
    const pt = sampleLoop(uRef.current, halfSpan, 0.55, reverse)
    ref.current.position.set(pt.x, 0.09, pt.z)
    ref.current.rotation.y = pt.angle
  })
  return (
    <group ref={ref}>
      <mesh position={[0, 0.09, 0]} castShadow>
        <boxGeometry args={[0.48, 0.14, 0.26]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.15} />
      </mesh>
      <mesh position={[-0.03, 0.2, 0]} castShadow>
        <boxGeometry args={[0.26, 0.11, 0.22]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.25} />
      </mesh>
      {[
        [-0.14, 0.04, 0.13],
        [0.14, 0.04, 0.13],
        [-0.14, 0.04, -0.13],
        [0.14, 0.04, -0.13],
      ].map(([wx, wy, wz], i) => (
        <mesh key={i} position={[wx, wy, wz]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.04, 10]} />
          <meshStandardMaterial color="#1e293b" roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

/** Diorama distrik kota isometrik baru yang selaras dengan gaya arsitektural dashboard, dengan tata letak berbeda khusus perjalanan laporan. */
function JourneyCityDiorama({ dark, reduce }: { dark: boolean; reduce: boolean }) {
  const { baseGeo, sidewalkNW, sidewalkNE, sidewalkPark, sidewalkEast, sidewalkSW, sidewalkSE, gableSmall, gableMarket, texCmd, texSchool, texAwning } =
    useMemo(() => {
      return {
        baseGeo: makeRoundedSlab(12.2, 12.2, 0.36, 0.42, 0.03),
        sidewalkNW: makeRoundedSlab(3.8, 3.0, 0.1, 0.18, 0.015),
        sidewalkNE: makeRoundedSlab(2.8, 3.0, 0.1, 0.18, 0.015),
        sidewalkPark: makeRoundedSlab(4.8, 3.2, 0.1, 0.2, 0.015),
        sidewalkEast: makeRoundedSlab(2.2, 3.2, 0.1, 0.18, 0.015),
        sidewalkSW: makeRoundedSlab(4.8, 2.5, 0.1, 0.18, 0.015),
        sidewalkSE: makeRoundedSlab(2.2, 2.5, 0.1, 0.18, 0.015),
        gableSmall: makeGableGeo(0.92, 0.38, 0.78),
        gableMarket: makeGableGeo(2.0, 0.48, 1.3),
        texCmd: makeFacadeTex('#edf2f7', '#2563eb', '#fef08a', '#cbd5e1', 5, 4, true, dark),
        texSchool: makeFacadeTex('#f5ebe0', '#334155', '#fde68a', '#e3d5ca', 4, 3, false, dark),
        texAwning: makeAwningTex(),
      }
    }, [dark])

  useEffect(() => {
    return () => {
      baseGeo.dispose()
      sidewalkNW.dispose()
      sidewalkNE.dispose()
      sidewalkPark.dispose()
      sidewalkEast.dispose()
      sidewalkSW.dispose()
      sidewalkSE.dispose()
      gableSmall.dispose()
      gableMarket.dispose()
      texCmd.dispose()
      texSchool.dispose()
      texAwning.dispose()
    }
  }, [baseGeo, sidewalkNW, sidewalkNE, sidewalkPark, sidewalkEast, sidewalkSW, sidewalkSE, gableSmall, gableMarket, texCmd, texSchool, texAwning])

  const asphalt = dark ? '#1f2937' : '#3d4857'
  const curb = dark ? '#334155' : '#e2e8f0'
  const lawn = dark ? '#2d6a4f' : '#65b867'
  const line = dark ? '#cbd5e1' : '#f8fafc'

  return (
    <group>
      {/* Dasar pulau aspal isometrik */}
      <mesh geometry={baseGeo} position={[0, -0.34, 0]} receiveShadow>
        <meshStandardMaterial color={asphalt} roughness={0.88} />
      </mesh>
      {/* Lis bawah slab agar terasa kokoh seperti maket */}
      <mesh position={[0, -0.36, 0]}>
        <boxGeometry args={[11.6, 0.06, 11.6]} />
        <meshStandardMaterial color={dark ? '#0f172a' : '#94a3b8'} roughness={0.9} />
      </mesh>

      {/* Marka jalan putus-putus & zebra cross */}
      {[-3.6, -2.1, -0.6, 0.9, 2.4, 3.9].map((v, i) => (
        <group key={i}>
          <mesh position={[v, 0.03, -1.65]} receiveShadow>
            <boxGeometry args={[0.55, 0.01, 0.07]} />
            <meshStandardMaterial color={line} roughness={0.7} />
          </mesh>
          <mesh position={[v, 0.03, 2.25]} receiveShadow>
            <boxGeometry args={[0.55, 0.01, 0.07]} />
            <meshStandardMaterial color={line} roughness={0.7} />
          </mesh>
        </group>
      ))}
      {[-3.8, -2.5, -1.0, 0.2, 1.4, 3.1, 4.3].map((z, i) => (
        <mesh key={i} position={[1.6, 0.03, z]} receiveShadow>
          <boxGeometry args={[0.07, 0.01, 0.52]} />
          <meshStandardMaterial color={line} roughness={0.7} />
        </mesh>
      ))}
      {/* Zebra cross di perempatan utama */}
      {[-0.36, -0.18, 0, 0.18, 0.36].map((o, i) => (
        <group key={i}>
          <mesh position={[1.6 + o, 0.032, -1.05]}>
            <boxGeometry args={[0.09, 0.01, 0.42]} />
            <meshStandardMaterial color={line} />
          </mesh>
          <mesh position={[1.6 + o, 0.032, 1.65]}>
            <boxGeometry args={[0.09, 0.01, 0.42]} />
            <meshStandardMaterial color={line} />
          </mesh>
        </group>
      ))}

      {/* 1. BARAT LAUT: Pusat Pengaduan & Command Center + Pasar Rakyat */}
      <group position={[-2.2, 0.02, -3.6]}>
        <mesh geometry={sidewalkNW} receiveShadow>
          <meshStandardMaterial color={curb} roughness={0.85} />
        </mesh>
        {/* Command Center bertingkat dengan fasad kaca pita & panel surya */}
        <group position={[-0.95, 0.1, -0.1]}>
          <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.55, 1.7, 1.55]} />
            <meshStandardMaterial map={texCmd} roughness={0.45} metalness={0.08} />
          </mesh>
          <mesh position={[0, 1.74, 0]} castShadow>
            <boxGeometry args={[1.62, 0.08, 1.62]} />
            <meshStandardMaterial color="#1e3a8a" roughness={0.5} />
          </mesh>
          {/* Pent-house + panel surya */}
          <mesh position={[-0.25, 1.92, -0.2]} castShadow>
            <boxGeometry args={[0.72, 0.28, 0.65]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
          </mesh>
          <mesh position={[0.32, 1.82, 0.2]} rotation={[-0.22, 0, 0]} castShadow>
            <boxGeometry args={[0.55, 0.04, 0.45]} />
            <meshStandardMaterial color="#1d4ed8" metalness={0.4} roughness={0.25} />
          </mesh>
          {/* Antena komunikasi */}
          <mesh position={[-0.25, 2.24, -0.2]}>
            <cylinderGeometry args={[0.02, 0.03, 0.4, 8]} />
            <meshStandardMaterial color="#64748b" />
          </mesh>
          <mesh position={[-0.25, 2.46, -0.2]}>
            <sphereGeometry args={[0.06, 10, 10]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.6} />
          </mesh>
          {/* Kanopi pintu masuk */}
          <mesh position={[0, 0.34, 0.9]} castShadow>
            <boxGeometry args={[0.8, 0.07, 0.36]} />
            <meshStandardMaterial color="#2563eb" roughness={0.4} />
          </mesh>
        </group>

        {/* Pasar Rakyat dengan kanopi garis oranye-krem */}
        <group position={[0.92, 0.1, 0.15]}>
          <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.7, 0.76, 1.25]} />
            <meshStandardMaterial color="#fff8ef" roughness={0.8} />
          </mesh>
          <mesh geometry={gableMarket} position={[0, 0.76, 0]} scale={[0.9, 0.85, 1.02]} castShadow>
            <meshStandardMaterial color="#c2410c" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.42, 0.72]} rotation={[0.32, 0, 0]} castShadow>
            <boxGeometry args={[1.55, 0.05, 0.34]} />
            <meshStandardMaterial map={texAwning} roughness={0.7} />
          </mesh>
        </group>
        <CanopyTree p={[-1.6, 0.1, 1.05]} s={0.85} dark={dark} />
        <CanopyTree p={[1.55, 0.1, -1.05]} s={0.8} dark={dark} />
      </group>

      {/* 2. TIMUR LAUT: Sekolah & Perpustakaan Kota + Lapangan Olahraga */}
      <group position={[3.65, 0.02, -3.6]}>
        <mesh geometry={sidewalkNE} receiveShadow>
          <meshStandardMaterial color={curb} roughness={0.85} />
        </mesh>
        <mesh position={[-0.2, 0.65, -0.45]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 1.1, 1.1]} />
          <meshStandardMaterial map={texSchool} roughness={0.65} />
        </mesh>
        <mesh position={[-0.2, 1.24, -0.45]} castShadow>
          <boxGeometry args={[2.0, 0.1, 1.2]} />
          <meshStandardMaterial color="#0f766e" roughness={0.6} />
        </mesh>
        {/* Lapangan basket mini di halaman sekolah */}
        <mesh position={[0.05, 0.115, 0.78]} receiveShadow>
          <boxGeometry args={[1.85, 0.03, 0.92]} />
          <meshStandardMaterial color="#d97706" roughness={0.85} />
        </mesh>
        <mesh position={[0.05, 0.135, 0.78]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.16, 0.2, 20]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <CanopyTree p={[1.05, 0.1, -0.95]} s={0.82} dark={dark} />
      </group>

      {/* 3. TENGAH BARAT: Taman Alun-Alun & Bundaran Air Mancur */}
      <group position={[-1.7, 0.02, 0.3]}>
        <mesh geometry={sidewalkPark} receiveShadow>
          <meshStandardMaterial color={curb} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.11, 0]} receiveShadow>
          <boxGeometry args={[4.4, 0.04, 2.8]} />
          <meshStandardMaterial color={lawn} roughness={0.92} />
        </mesh>
        {/* Jalur pejalan kaki menyilang di taman */}
        <mesh position={[0, 0.135, 0]} receiveShadow>
          <boxGeometry args={[4.42, 0.02, 0.42]} />
          <meshStandardMaterial color={curb} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.135, 0]} receiveShadow>
          <boxGeometry args={[0.42, 0.02, 2.82]} />
          <meshStandardMaterial color={curb} roughness={0.85} />
        </mesh>
        {/* Air mancur bundar di tengah taman */}
        <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.68, 0.74, 0.18, 24]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.27, 0]}>
          <cylinderGeometry args={[0.56, 0.56, 0.06, 24]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.18} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0.42, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.2, 0.28, 14]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.58, 0]}>
          <sphereGeometry args={[0.1, 12, 10]} />
          <meshStandardMaterial color="#bae6fd" transparent opacity={0.88} roughness={0.1} />
        </mesh>
        {/* Bangku taman & pohon kanopi */}
        {[
          [-1.35, -0.75],
          [1.35, -0.75],
          [-1.35, 0.85],
          [1.45, 0.8],
        ].map(([tx, tz], i) => (
          <CanopyTree key={i} p={[tx, 0.12, tz]} s={0.92 + (i % 2) * 0.12} dark={dark} />
        ))}
        <StreetLamp p={[-0.75, 0.12, 0.55]} dark={dark} />
        <StreetLamp p={[0.75, 0.12, -0.55]} dark={dark} />
      </group>

      {/* 4. TIMUR: Halte Bus & Plaza Pedestrian (persis di samping titik perbaikan jalan) */}
      <group position={[3.65, 0.02, 0.3]}>
        <mesh geometry={sidewalkEast} receiveShadow>
          <meshStandardMaterial color={curb} roughness={0.85} />
        </mesh>
        {/* Halte Trans Palu */}
        <group position={[-0.45, 0.1, -0.25]}>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[0.75, 0.08, 1.6]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.8} />
          </mesh>
          <mesh position={[0.25, 0.38, 0]} castShadow>
            <boxGeometry args={[0.06, 0.64, 1.45]} />
            <meshStandardMaterial color="#38bdf8" transparent opacity={0.55} roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.72, 0]} castShadow>
            <boxGeometry args={[0.82, 0.08, 1.65]} />
            <meshStandardMaterial color="#2563eb" roughness={0.4} />
          </mesh>
          {/* Bangku halte */}
          <mesh position={[0.08, 0.2, 0]} castShadow>
            <boxGeometry args={[0.22, 0.06, 1.05]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.65} />
          </mesh>
        </group>
        <CanopyTree p={[0.55, 0.1, 0.95]} s={0.9} dark={dark} />
        <CanopyTree p={[0.55, 0.1, -1.05]} s={0.85} dark={dark} />
        <StreetLamp p={[-0.7, 0.1, 1.1]} dark={dark} />
      </group>

      {/* 5. BARAT DAYA: Klaster 3 Rumah Warga */}
      <group position={[-1.7, 0.02, 4.0]}>
        <mesh geometry={sidewalkSW} receiveShadow>
          <meshStandardMaterial color={curb} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.11, 0]} receiveShadow>
          <boxGeometry args={[4.45, 0.03, 2.15]} />
          <meshStandardMaterial color={lawn} roughness={0.92} />
        </mesh>
        {[
          [-1.35, '#ef4444'],
          [0, '#f59e0b'],
          [1.35, '#0ea5e9'],
        ].map(([hx, roofCol], i) => (
          <group key={i} position={[hx as number, 0.12, 0.05]}>
            <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.84, 0.6, 0.74]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.78} />
            </mesh>
            <mesh geometry={gableSmall} position={[0, 0.6, 0]} castShadow>
              <meshStandardMaterial color={roofCol as string} roughness={0.72} />
            </mesh>
            <mesh position={[0, 0.22, 0.38]}>
              <boxGeometry args={[0.2, 0.34, 0.03]} />
              <meshStandardMaterial color="#78350f" roughness={0.85} />
            </mesh>
            <mesh position={[0.24, 0.34, 0.38]}>
              <boxGeometry args={[0.16, 0.16, 0.03]} />
              <meshStandardMaterial
                color={dark ? '#fde68a' : '#38bdf8'}
                emissive={dark ? '#f59e0b' : '#000000'}
                emissiveIntensity={dark ? 1.1 : 0}
              />
            </mesh>
          </group>
        ))}
        <CanopyTree p={[-2.0, 0.12, -0.7]} s={0.75} dark={dark} />
        <CanopyTree p={[2.0, 0.12, 0.7]} s={0.78} dark={dark} />
      </group>

      {/* 6. TENGGARA: TPS Terpadu & Taman Edukasi */}
      <group position={[3.65, 0.02, 4.0]}>
        <mesh geometry={sidewalkSE} receiveShadow>
          <meshStandardMaterial color={curb} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.38, -0.2]} castShadow receiveShadow>
          <boxGeometry args={[1.45, 0.6, 1.05]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.72, -0.2]} rotation={[0.12, 0, 0]} castShadow>
          <boxGeometry args={[1.6, 0.07, 1.2]} />
          <meshStandardMaterial color="#10b981" roughness={0.55} />
        </mesh>
        {/* 3 tempat sampah pilah */}
        {[
          [-0.4, '#16a34a'],
          [0, '#eab308'],
          [0.4, '#2563eb'],
        ].map(([bx, col], i) => (
          <mesh key={i} position={[bx as number, 0.24, 0.68]} castShadow>
            <boxGeometry args={[0.24, 0.28, 0.24]} />
            <meshStandardMaterial color={col as string} roughness={0.6} />
          </mesh>
        ))}
      </group>

      {/* Kendaraan yang melaju mulus di jalur lingkar luar */}
      <LoopCar color="#2563eb" offset={0.08} speed={0.042} halfSpan={5.45} reduce={reduce} />
      <LoopCar color="#f97316" offset={0.56} speed={0.036} halfSpan={5.05} reverse reduce={reduce} />
    </group>
  )
}

/** Truk layanan perbaikan Dinas PU yang muncul di tahap 3 ("Pihak terkait bertindak"). */
function ServiceTruck({ visible }: { visible: boolean }) {
  return (
    <Grow on={visible} at={[-0.68, 0.04, 0.45]}>
      <group rotation={[0, Math.PI / 2, 0]}>
        {/* Kabin */}
        <mesh position={[0.24, 0.2, 0]} castShadow>
          <boxGeometry args={[0.3, 0.28, 0.34]} />
          <meshStandardMaterial color="#2563eb" roughness={0.45} />
        </mesh>
        {/* Bak belakang */}
        <mesh position={[-0.14, 0.16, 0]} castShadow>
          <boxGeometry args={[0.48, 0.2, 0.36]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.55} />
        </mesh>
        {/* Lampu rotator oranye di atap */}
        <mesh position={[0.24, 0.38, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 0.08, 10]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.6} />
        </mesh>
      </group>
    </Grow>
  )
}

function Rig({ stage, progress, reduce }: { stage: number; progress: React.MutableRefObject<number>; reduce: boolean }) {
  const { camera, size } = useThree()
  const look = useRef(new THREE.Vector3())
  const zoom = useRef(1)
  useFrame((_, dt) => {
    const c = CHAPTERS[stage]
    const k = reduce ? 100 : 3.2
    look.current.x = THREE.MathUtils.damp(look.current.x, c.look[0], k, dt)
    look.current.z = THREE.MathUtils.damp(look.current.z, c.look[1], k, dt)
    zoom.current = THREE.MathUtils.damp(zoom.current, c.zoom, k, dt)
    const a = reduce ? 0 : progress.current * 0.65
    const off = new THREE.Vector3(12, 10.5, 12).applyAxisAngle(new THREE.Vector3(0, 1, 0), a)
    camera.position.copy(look.current).add(off)
    camera.lookAt(look.current.x, 0.5, look.current.z)
    const base = Math.min(size.width / 15.8, size.height / 12.2)
    ;(camera as THREE.OrthographicCamera).zoom = base * zoom.current
    camera.updateProjectionMatrix()
  })
  return null
}

function Scene({
  stage,
  progress,
  reduce,
  dark,
}: {
  stage: number
  progress: React.MutableRefObject<number>
  reduce: boolean
  dark: boolean
}) {
  const [x, z] = HOLE
  return (
    <>
      <hemisphereLight args={[dark ? '#93c5fd' : '#ffffff', dark ? '#1e293b' : '#94a3b8', dark ? 1.15 : 1.5]} />
      <directionalLight
        position={[9, 15, 7]}
        intensity={dark ? 1.65 : 2.1}
        color={dark ? '#e0f2fe' : '#fff6e6'}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-bias={-0.0005}
      />
      <Rig stage={stage} progress={progress} reduce={reduce} />
      <JourneyCityDiorama dark={dark} reduce={reduce} />

      <group position={[x, 0, z]}>
        {/* Lubang jalan: hilang saat selesai, diganti tambalan mulus & tanda hijau */}
        <Grow on={stage < 3}>
          <mesh position={[0, 0.04, 0]} scale={[0.36, 0.02, 0.28]}>
            <cylinderGeometry args={[1, 1, 1, 18]} />
            <meshStandardMaterial color="#0f172a" roughness={0.95} />
          </mesh>
        </Grow>
        <Grow on={stage >= 3}>
          <mesh position={[0, 0.045, 0]} scale={[0.42, 0.025, 0.34]}>
            <cylinderGeometry args={[1, 1, 1, 18]} />
            <meshStandardMaterial color="#35b779" roughness={0.65} />
          </mesh>
        </Grow>

        {/* Kerucut pengaman + truk perbaikan muncul saat tahap 3 (Pihak terkait bertindak) */}
        {[
          [-0.45, -0.45],
          [0.45, -0.42],
          [0.45, 0.45],
        ].map(([a, b], i) => (
          <Grow key={i} on={stage === 2} at={[a, 0.03, b]}>
            <mesh position={[0, 0.16, 0]} castShadow>
              <coneGeometry args={[0.09, 0.3, 12]} />
              <meshStandardMaterial color="#f97316" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <boxGeometry args={[0.17, 0.04, 0.17]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
          </Grow>
        ))}
        <ServiceTruck visible={stage === 2} />

        <Pin color={CHAPTERS[stage].color} />
      </group>
    </>
  )
}

export default function CityJourney() {
  const { theme } = useTheme()
  const dark = theme === 'dark'
  const wrap = useRef<HTMLElement>(null)
  const progress = useRef(0)
  const [stage, setStage] = useState(0)
  const [reduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [live, setLive] = useState(false)

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (s) => {
        progress.current = s.progress
        setStage(Math.min(CHAPTERS.length - 1, Math.floor(s.progress * CHAPTERS.length)))
      },
    })
    return () => st.kill()
  }, [])

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const c = CHAPTERS[stage]
  return (
    <section ref={wrap} id="cara" aria-label="Cara kerja LOKARA di miniatur kota" className="relative h-[280svh] scroll-mt-0 lg:h-[360svh]">
      <div className="sticky top-0 h-[100svh] overflow-hidden bg-[#e3edff] dark:bg-slate-950">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
        <div
          className="absolute inset-0"
          role="img"
          aria-label="Diorama distrik kota isometrik: pin laporan berpindah tahap dari menunggu verifikasi sampai selesai"
        >
          <Canvas
            orthographic
            dpr={[1, 1.5]}
            shadows
            frameloop={live ? 'always' : 'never'}
            camera={{ position: [12, 10.5, 12], near: 0.1, far: 100 }}
            gl={{ antialias: true, alpha: true }}
          >
            <Scene stage={stage} progress={progress} reduce={reduce} dark={dark} />
          </Canvas>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-4 pb-8 sm:px-6 lg:inset-y-0 lg:flex lg:items-center lg:pb-0">
          <div className="mx-auto w-full max-w-6xl">
            <div className="pointer-events-auto max-w-sm rounded-3xl border border-white bg-white/90 p-6 shadow-lift backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-muted">
                  0{stage + 1} / 0{CHAPTERS.length}
                </span>
                <Badge tone={c.status.tone}>{c.status.name}</Badge>
              </div>
              <AnimatePresence mode="wait">
                <motion.div
                  key={stage}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28 }}
                  aria-live="polite"
                >
                  <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight">{c.title}</h2>
                  <p className="mt-2 leading-relaxed text-muted">{c.text}</p>
                </motion.div>
              </AnimatePresence>
              <div className="mt-5 flex gap-1.5" aria-hidden="true">
                {CHAPTERS.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= stage ? 'bg-civic' : 'bg-line'}`}
                  />
                ))}
              </div>
            </div>
            <p className="pointer-events-auto mt-3 max-w-sm text-xs text-muted">
              Scroll untuk menggerakkan kamera. Laporan pada miniatur adalah data simulasi.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
