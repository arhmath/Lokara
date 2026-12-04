import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import type { Report } from '../../lib/store'
import { RoundedBlock } from './RoundedBlock'
import { ReportPin3D } from './ReportPin3D'

const BLOCKS: { x: number; z: number; w: number; h: number; d: number; c: string; cap?: string }[] = [
  // Palu Barat & Ulujadi (sisi barat Sungai Palu)
  { x: -3.9, z: -1.6, w: 1.35, h: 1.35, d: 1.25, c: '#ffffff', cap: '#dbeafe' },
  { x: -2.3, z: -0.9, w: 1.15, h: 1.9, d: 1.1, c: '#6f9bff', cap: '#93c5fd' },
  { x: -3.5, z: 1.4, w: 1.4, h: 1.25, d: 1.3, c: '#f1f5f9', cap: '#dbeafe' },
  { x: -2.0, z: 2.9, w: 1.2, h: 1.65, d: 1.15, c: '#8aa6d6', cap: '#bfdbfe' },
  // Palu Timur, Mantikulore & Palu Selatan (sisi timur Sungai Palu)
  { x: 2.2, z: -1.5, w: 1.45, h: 2.35, d: 1.25, c: '#2563eb', cap: '#60a5fa' },
  { x: 4.0, z: -1.1, w: 1.25, h: 1.55, d: 1.35, c: '#c4d6fb', cap: '#eff6ff' },
  { x: 1.9, z: 1.6, w: 1.3, h: 1.4, d: 1.2, c: '#ffffff', cap: '#dbeafe' },
  { x: 3.7, z: 2.6, w: 1.35, h: 1.7, d: 1.25, c: '#6f9bff', cap: '#93c5fd' },
  { x: 1.6, z: 3.8, w: 1.25, h: 1.15, d: 1.1, c: '#dce8ff', cap: '#ffffff' },
]

const HILLS: [number, number, number, string][] = [
  [-5.2, 4.4, 1.3, '#8dd3ae'],
  [-3.8, 5.0, 1.05, '#a8dfc1'],
  [4.8, 4.5, 1.4, '#8dd3ae'],
  [5.4, -2.5, 1.1, '#a8dfc1'],
]

const TREES: [number, number, number][] = [
  [2.6, 0.2, 0.95],
  [3.3, 0.5, 0.8],
  [-1.3, 0.6, 0.9],
  [-4.4, 0.1, 0.85],
  [0.9, 2.7, 0.9],
]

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

  useEffect(() => {
    if (!cityRef.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.fromTo(
      cityRef.current.scale,
      { y: 0.72 },
      { y: 1, duration: 0.95, ease: 'elastic.out(1, 0.7)' },
    )
  }, [])

  return (
    <group ref={cityRef}>
      {/* Alas Lembah Palu */}
      <RoundedBlock position={[0, -0.24, 0]} size={[13.6, 0.48, 13.6]} color="#d8e4f8" radius={0.65} bevel={0.08} roughness={0.82} castShadow={false} />

      {/* Teluk Palu di sisi utara */}
      <RoundedBlock position={[0, 0.01, -4.6]} size={[13.4, 0.06, 3.8]} color="#5b9ae6" radius={0.4} bevel={0.02} roughness={0.18} metalness={0.18} castShadow={false} />

      {/* Sungai Palu membentang selatan–utara menuju Teluk Palu */}
      <RoundedBlock position={[-0.2, 0.01, 1.4]} size={[1.45, 0.06, 9.2]} color="#68a3e8" radius={0.25} bevel={0.02} roughness={0.18} metalness={0.16} castShadow={false} />

      {/* Jembatan lengkung Teluk Palu / Lalove */}
      <group position={[-0.2, 0.06, -2.5]}>
        <RoundedBlock position={[0, 0.2, 0]} size={[2.3, 0.12, 0.6]} color="#f8fafc" radius={0.12} bevel={0.03} roughness={0.45} />
        <mesh position={[0, 0.48, 0]} castShadow>
          <torusGeometry args={[0.88, 0.055, 18, 48, Math.PI]} />
          <meshStandardMaterial color="#2563eb" roughness={0.35} metalness={0.12} />
        </mesh>
      </group>

      {/* Taman Vatulemo */}
      <RoundedBlock position={[2.8, 0.04, 0.35]} size={[1.9, 0.08, 1.4]} color="#a8dfc1" radius={0.35} bevel={0.03} roughness={0.85} castShadow={false} />

      {/* Perbukitan hijau Lembah Palu */}
      {HILLS.map(([hx, hz, s, c], i) => (
        <mesh key={i} position={[hx, 0.04, hz]} scale={[s * 1.3, s * 0.75, s * 1.1]} castShadow receiveShadow>
          <sphereGeometry args={[1, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={c} roughness={0.85} />
        </mesh>
      ))}

      {/* Pepohonan */}
      {TREES.map(([tx, tz, s], i) => (
        <group key={i} position={[tx, 0.06, tz]} scale={s}>
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.055, 0.32, 16]} />
            <meshStandardMaterial color="#9a734e" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.44, 0]} castShadow>
            <sphereGeometry args={[0.25, 24, 18]} />
            <meshStandardMaterial color="#35b779" roughness={0.7} />
          </mesh>
        </group>
      ))}

      {/* Blok bangunan Kota Palu */}
      {BLOCKS.map((b, i) => (
        <group key={i}>
          <RoundedBlock position={[b.x, b.h / 2, b.z]} size={[b.w, b.h, b.d]} color={b.c} radius={0.18} bevel={0.05} />
          {b.cap && (
            <RoundedBlock position={[b.x, b.h + 0.08, b.z]} size={[b.w * 0.72, 0.14, b.d * 0.72]} color={b.cap} radius={0.12} bevel={0.03} />
          )}
        </group>
      ))}

      {/* Pin laporan warga */}
      {reports.map((r) => (
        <ReportPin3D key={r.id} report={r} active={r.id === selectedId} onSelect={onSelect} />
      ))}
    </group>
  )
}
