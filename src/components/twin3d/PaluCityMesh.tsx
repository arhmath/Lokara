import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import type { Report } from '../../lib/store'
import { ReportPin3D } from './ReportPin3D'

type BuildingSpec = {
  x: number
  z: number
  w: number
  h: number
  d: number
  body: string
  glass: string
  roof: string
}

const BUILDINGS: BuildingSpec[] = [
  // Sisi barat Sungai Palu
  { x: -3.9, z: -1.6, w: 1.35, h: 1.25, d: 1.2, body: '#f8fafc', glass: '#bfdbfe', roof: '#2563eb' },
  { x: -2.3, z: -0.9, w: 1.15, h: 1.85, d: 1.1, body: '#e2e8f0', glass: '#93c5fd', roof: '#ea580c' },
  { x: -3.5, z: 1.4, w: 1.4, h: 1.15, d: 1.25, body: '#ffffff', glass: '#bfdbfe', roof: '#10b981' },
  { x: -2.0, z: 2.9, w: 1.2, h: 1.55, d: 1.15, body: '#cbd5e1', glass: '#93c5fd', roof: '#172b4d' },
  // Sisi timur Sungai Palu
  { x: 2.2, z: -1.5, w: 1.45, h: 2.25, d: 1.25, body: '#2563eb', glass: '#dbeafe', roof: '#f59e0b' },
  { x: 4.0, z: -1.1, w: 1.25, h: 1.45, d: 1.3, body: '#f8fafc', glass: '#bfdbfe', roof: '#10b981' },
  { x: 1.9, z: 1.6, w: 1.3, h: 1.35, d: 1.2, body: '#ffffff', glass: '#93c5fd', roof: '#ea580c' },
  { x: 3.7, z: 2.6, w: 1.35, h: 1.65, d: 1.25, body: '#e2e8f0', glass: '#bfdbfe', roof: '#2563eb' },
  { x: 1.6, z: 3.8, w: 1.25, h: 1.1, d: 1.1, body: '#f1f5f9', glass: '#dbeafe', roof: '#172b4d' },
]

const HILLS: [number, number, number, string][] = [
  [-5.2, 4.4, 1.3, '#6ee7b7'],
  [-3.8, 5.0, 1.05, '#a7f3d0'],
  [4.8, 4.5, 1.4, '#6ee7b7'],
  [5.4, -2.5, 1.1, '#a7f3d0'],
]

const TREES: [number, number, number][] = [
  [2.6, 0.2, 0.95],
  [3.3, 0.5, 0.8],
  [-1.3, 0.6, 0.9],
  [-4.4, 0.1, 0.85],
  [0.9, 2.7, 0.9],
]

function ArchitecturalBuilding({ b }: { b: BuildingSpec }) {
  return (
    <group position={[b.x, 0, b.z]}>
      {/* Podium lantai dasar */}
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w * 1.06, 0.28, b.d * 1.06]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
      </mesh>
      {/* Badan bangunan utama */}
      <mesh position={[0, 0.28 + b.h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w, b.h, b.d]} />
        <meshStandardMaterial color={b.body} roughness={0.55} />
      </mesh>
      {/* Fasad kaca bertingkat */}
      <mesh position={[0, 0.28 + b.h * 0.52, 0]}>
        <boxGeometry args={[b.w * 1.02, b.h * 0.62, b.d * 0.82]} />
        <meshPhysicalMaterial color={b.glass} roughness={0.15} metalness={0.12} transparent opacity={0.85} />
      </mesh>
      {/* Mahkota atap */}
      <mesh position={[0, 0.28 + b.h + 0.08, 0]} castShadow>
        <boxGeometry args={[b.w * 0.72, 0.16, b.d * 0.72]} />
        <meshStandardMaterial color={b.roof} roughness={0.35} metalness={0.15} />
      </mesh>
    </group>
  )
}

export function PaluCityMesh({
  reports,
  selectedId,
  onSelect,
}: {
  reports: Report[]
  selectedId: string | null
  onSelect: (r: Report) => void
}) {
  const cityRef = useRef<THREE.Group>(null)

  const { archGeo, cables } = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-1.15, 0.24, 0),
      new THREE.Vector3(0, 0.95, 0),
      new THREE.Vector3(1.15, 0.24, 0),
    )
    const arch = new THREE.TubeGeometry(curve, 28, 0.038, 10, false)
    const cab: { x: number; h: number }[] = []
    for (let i = -3; i <= 3; i++) {
      const t = (i + 4) / 8
      const pt = curve.getPoint(t)
      cab.push({ x: pt.x, h: Math.max(0.08, pt.y - 0.24) })
    }
    return { archGeo: arch, cables: cab }
  }, [])

  useEffect(() => {
    if (!cityRef.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.fromTo(
      cityRef.current.scale,
      { y: 0.78 },
      { y: 1, duration: 0.85, ease: 'power3.out' },
    )
  }, [])

  return (
    <group ref={cityRef}>
      {/* Alas Lembah Palu */}
      <mesh position={[0, -0.24, 0]} receiveShadow>
        <boxGeometry args={[13.6, 0.48, 13.6]} />
        <meshStandardMaterial color="#dce8e5" roughness={0.85} />
      </mesh>

      {/* Teluk Palu di sisi utara */}
      <mesh position={[0, 0.02, -4.6]} receiveShadow>
        <boxGeometry args={[13.4, 0.06, 3.8]} />
        <meshPhysicalMaterial color="#3b82f6" roughness={0.16} metalness={0.2} clearcoat={0.6} />
      </mesh>

      {/* Sungai Palu membentang selatan-utara menuju Teluk Palu */}
      <mesh position={[-0.2, 0.02, 1.4]} receiveShadow>
        <boxGeometry args={[1.45, 0.06, 9.2]} />
        <meshPhysicalMaterial color="#60a5fa" roughness={0.18} metalness={0.18} clearcoat={0.5} />
      </mesh>

      {/* Jembatan lengkung kembar Teluk Palu / Lalove */}
      <group position={[-0.2, 0.06, -2.5]}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <boxGeometry args={[2.5, 0.1, 0.66]} />
          <meshStandardMaterial color="#475569" roughness={0.65} />
        </mesh>
        {[-0.28, 0.28].map((zOff, idx) => (
          <group key={idx} position={[0, 0, zOff]}>
            <mesh geometry={archGeo} castShadow>
              <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.18} />
            </mesh>
            {cables.map((c, j) => (
              <mesh key={j} position={[c.x, 0.22 + c.h / 2, 0]}>
                <cylinderGeometry args={[0.01, 0.01, c.h, 6]} />
                <meshStandardMaterial color="#f8fafc" />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Taman Vatulemo */}
      <mesh position={[2.8, 0.04, 0.35]} receiveShadow>
        <boxGeometry args={[1.9, 0.08, 1.4]} />
        <meshStandardMaterial color="#a7f3d0" roughness={0.85} />
      </mesh>

      {/* Perbukitan hijau Lembah Palu */}
      {HILLS.map(([hx, hz, s, c], i) => (
        <mesh key={i} position={[hx, 0.04, hz]} scale={[s * 1.3, s * 0.72, s * 1.1]} castShadow receiveShadow>
          <sphereGeometry args={[1, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={c} roughness={0.85} />
        </mesh>
      ))}

      {/* Pepohonan multi-kanopi */}
      {TREES.map(([tx, tz, s], i) => (
        <group key={i} position={[tx, 0.06, tz]} scale={s}>
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.055, 0.32, 12]} />
            <meshStandardMaterial color="#855f3c" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.44, 0]} castShadow>
            <dodecahedronGeometry args={[0.24, 1]} />
            <meshStandardMaterial color="#10b981" roughness={0.7} />
          </mesh>
          <mesh position={[0.12, 0.38, 0.06]} castShadow>
            <dodecahedronGeometry args={[0.16, 1]} />
            <meshStandardMaterial color="#059669" roughness={0.7} />
          </mesh>
        </group>
      ))}

      {/* Bangunan arsitektural Kota Palu */}
      {BUILDINGS.map((b, i) => (
        <ArchitecturalBuilding key={i} b={b} />
      ))}

      {/* Pin laporan warga */}
      {reports
        .filter((r) => r.lat != null && r.lng != null)
        .map((r) => (
          <ReportPin3D key={r.id} report={r} active={r.id === selectedId} onSelect={onSelect} />
        ))}
    </group>
  )
}
