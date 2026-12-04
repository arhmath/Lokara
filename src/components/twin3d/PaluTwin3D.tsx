import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import type { Report } from '../../lib/store'
import { useTheme } from '../../lib/theme'
import { CameraRig } from './CameraRig'
import { PaluCityMesh } from './PaluCityMesh'
import { canWebGL, toWorld, type CameraPreset } from './geometry'

export type { CameraPreset }

export default function PaluTwin3D({
  reports,
  selectedId,
  onSelect,
  preset = 'overview',
  className = '',
}: {
  reports: Report[]
  selectedId: string | null
  onSelect: (r: Report) => void
  preset?: CameraPreset
  className?: string
}) {
  const { theme } = useTheme()
  const [gl] = useState(canWebGL)
  const selected = reports.find((r) => r.id === selectedId)
  const selectedPos = useMemo<[number, number] | null>(
    () => (selected ? toWorld(selected.lat, selected.lng) : null),
    [selected],
  )

  if (!gl) {
    return (
      <div className={`grid place-items-center rounded-3xl border border-line bg-haze p-6 text-center text-sm text-muted ${className}`}>
        Pratinjau 3D Kota Palu memerlukan WebGL aktif pada browser.
      </div>
    )
  }

  return (
    <div className={`relative overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-[#d8e7ff] to-[#f4f7fb] dark:from-[#0f1c36] dark:to-[#0b1120] ${className}`}>
      <Canvas
        shadows="soft"
        dpr={[1, 2]}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: theme === 'dark' ? 0.92 : 1.04 }}
        camera={{ position: [9.5, 8.2, 10.5], fov: 36 }}
      >
        <fog attach="fog" args={[theme === 'dark' ? '#0f1c36' : '#e6f0ff', 18, 34]} />
        <hemisphereLight args={[theme === 'dark' ? '#cbd5e1' : '#ffffff', theme === 'dark' ? '#1e293b' : '#b8d0f5', theme === 'dark' ? 0.65 : 0.85]} />
        <directionalLight
          position={[8, 14, 7]}
          intensity={1.05}
          castShadow
          shadow-bias={-0.0005}
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        <CameraRig selectedPos={selectedPos} preset={preset} />
        <PaluCityMesh reports={reports} selectedId={selectedId} onSelect={onSelect} />
      </Canvas>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl bg-white/90 px-3 py-1.5 text-xs font-medium text-navy shadow-soft dark:bg-slate-900/90">
        Miniatur 3D Kota Palu &amp; Teluk Palu · Geser kursor atau klik pin
      </div>
    </div>
  )
}
