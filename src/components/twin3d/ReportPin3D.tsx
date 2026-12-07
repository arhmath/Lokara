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
      const targetY = (active ? 1.55 : 1.18) + Math.sin(t * 2.4 + x) * (active ? 0.11 : 0.04)
      headRef.current.position.y = THREE.MathUtils.lerp(headRef.current.position.y, targetY, 0.1)
      const targetScale = active ? 1.32 : 1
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
      <mesh position={[0, 0.58, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 1.04, 24]} />
        <meshStandardMaterial color="#172b4d" roughness={0.45} metalness={0.2} />
      </mesh>
      <mesh ref={headRef} position={[0, 1.18, 0]} castShadow>
        <sphereGeometry args={[0.25, 32, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 0.4 : 0.1} roughness={0.28} metalness={0.08} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.055, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.46, 48]} />
        <meshBasicMaterial color={color} transparent opacity={active ? 0.85 : 0.32} />
      </mesh>
    </group>
  )
}
