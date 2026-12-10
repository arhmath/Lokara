import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { statusHex } from '../../data'
import type { Report } from '../../lib/store'
import { toWorld, valleyElevationAt } from './geometry'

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
    () => toWorld(report.lat ?? -0.892, report.lng ?? 119.8705),
    [report.lat, report.lng],
  )
  const baseY = useMemo(() => Math.max(0.05, valleyElevationAt(x, z)), [x, z])
  const [hovered, setHovered] = useState(false)

  const pinRef = useRef<THREE.Group>(null)
  const ringRef = useRef<THREE.Mesh>(null)
  const color = statusHex[report.status]
  const highlighted = active || hovered

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (pinRef.current) {
      const targetY = (highlighted ? 0.42 : 0.28) + Math.sin(t * 2.4 + x) * (active ? 0.035 : 0.015)
      pinRef.current.position.y = THREE.MathUtils.lerp(pinRef.current.position.y, targetY, 0.12)
      const s = active ? 1.35 : hovered ? 1.18 : 1
      pinRef.current.scale.lerp(new THREE.Vector3(s, s, s), 0.14)
    }
    if (ringRef.current) {
      const s = active ? 1.15 + Math.sin(t * 3.4) * 0.2 : 0.85
      ringRef.current.scale.lerp(new THREE.Vector3(s, s, 1), 0.14)
    }
  })

  return (
    <group
      position={[x, baseY, z]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(report)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      {/* Area sentuh tak kasatmata agar pin mungil tetap mudah diklik/diketuk di HP */}
      <mesh position={[0, 0.3, 0]} visible={false}>
        <sphereGeometry args={[0.24, 8, 8]} />
        <meshBasicMaterial />
      </mesh>

      {/* Garis penunjuk halus ke permukaan tanah */}
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.28, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.5} />
      </mesh>

      {/* Kepala pin tetes air (teardrop) mungil & rapi */}
      <group ref={pinRef} position={[0, 0.28, 0]}>
        <mesh position={[0, 0.08, 0]} castShadow>
          <sphereGeometry args={[0.075, 18, 14]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={highlighted ? 0.45 : 0.15}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0.015, 0]} rotation={[Math.PI, 0, 0]} castShadow>
          <coneGeometry args={[0.068, 0.13, 14]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={highlighted ? 0.45 : 0.15}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <sphereGeometry args={[0.03, 12, 10]} />
          <meshStandardMaterial color="#ffffff" roughness={0.2} />
        </mesh>
      </group>

      {/* Cincin penanda kecil di tanah */}
      <mesh ref={ringRef} position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.085, 0.135, 28]} />
        <meshBasicMaterial color={color} transparent opacity={highlighted ? 0.9 : 0.42} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}
