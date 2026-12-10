import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { statusHex } from '../../data'
import type { Report } from '../../lib/store'
import { toWorld } from './geometry'

export function ReportPin3D({
  report,
  active,
  onSelect,
}: {
  report: Report
  active: boolean
  onSelect: (r: Report) => void
}) {
  const [x, z] = useMemo(
    () => toWorld(report.lat ?? -0.8917, report.lng ?? 119.8707),
    [report.lat, report.lng],
  )
  const headRef = useRef<THREE.Mesh>(null)
  const ringRef = useRef<THREE.Mesh>(null)
  const color = statusHex[report.status]

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (headRef.current) {
      const targetY = (active ? 1.08 : 0.78) + Math.sin(t * 2.4 + x) * (active ? 0.08 : 0.03)
      headRef.current.position.y = THREE.MathUtils.lerp(headRef.current.position.y, targetY, 0.1)
      const targetScale = active ? 1.28 : 1
      headRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1)
    }
    if (ringRef.current) {
      const s = active ? 1 + Math.sin(t * 3.5) * 0.18 : 0.78
      ringRef.current.scale.lerp(new THREE.Vector3(s, s, 1), 0.12)
    }
  })

  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(report)
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = 'auto' }}
    >
      <mesh position={[0, 0.39, 0]} castShadow>
        <cylinderGeometry args={[0.024, 0.024, 0.72, 16]} />
        <meshStandardMaterial color="#172b4d" roughness={0.45} metalness={0.2} />
      </mesh>
      <mesh ref={headRef} position={[0, 0.78, 0]} castShadow>
        <sphereGeometry args={[0.145, 24, 20]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 0.45 : 0.12} roughness={0.28} metalness={0.08} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.18, 0.29, 36]} />
        <meshBasicMaterial color={color} transparent opacity={active ? 0.85 : 0.36} />
      </mesh>
    </group>
  )
}
