import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { Pause, Play } from 'lucide-react'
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
  const reduceMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  const [userPaused, setUserPaused] = useState(false)
  const paused = reduceMotion || userPaused

  const selected = reports.find((r) => r.id === selectedId)
  const selectedPos = useMemo<[number, number] | null>(
    () => (selected && selected.lat != null && selected.lng != null ? toWorld(selected.lat, selected.lng) : null),
    [selected],
  )

  if (!gl) {
    return (
      <div className={`grid place-items-center rounded-2xl border border-line bg-haze p-6 text-center text-sm text-muted ${className}`}>
        Pratinjau 3D Kota Palu memerlukan WebGL aktif. Gunakan tampilan Peta 2D atau daftar di samping.
      </div>
    )
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-line border-b-2 bg-gradient-to-b from-[#dbeafe] to-[#eaf2ff] shadow-soft dark:border-slate-800 dark:from-[#0b1528] dark:to-[#13223d] ${className}`}>
      <Canvas
        shadows="soft"
        dpr={[1, 2]}
        frameloop={paused ? 'demand' : 'always'}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: theme === 'dark' ? 1.02 : 1.08 }}
        camera={{ position: [0.7, 11.2, 13.8], fov: 38 }}
      >
        <fog attach="fog" args={[theme === 'dark' ? '#0f1c33' : '#e4efff', 23, 44]} />
        <hemisphereLight args={[theme === 'dark' ? '#e2e8f0' : '#ffffff', theme === 'dark' ? '#1e293b' : '#b6d0f7', theme === 'dark' ? 0.85 : 1.05]} />
        <directionalLight
          position={[9, 15, 8]}
          intensity={theme === 'dark' ? 1.0 : 1.25}
          castShadow
          shadow-bias={-0.0004}
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-10}
          shadow-camera-right={10}
          shadow-camera-top={10}
          shadow-camera-bottom={-10}
        />
        <CameraRig selectedPos={selectedPos} preset={preset} />
        <PaluCityMesh reports={reports} selectedId={selectedId} onSelect={onSelect} theme={theme} paused={paused} />
      </Canvas>

      {!reduceMotion && (
        <button
          type="button"
          onClick={() => setUserPaused((p) => !p)}
          aria-pressed={userPaused}
          aria-label={userPaused ? 'Putar animasi miniatur 3D Kota Palu' : 'Jeda animasi miniatur 3D Kota Palu'}
          className="absolute top-3 right-3 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-white/90 px-3 py-1 text-xs font-bold text-navy shadow-soft transition-colors hover:border-civic hover:text-civic dark:bg-slate-900/90"
        >
          {userPaused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
          <span>{userPaused ? 'Putar 3D' : 'Jeda 3D'}</span>
        </button>
      )}

      <div className="pointer-events-none absolute inset-x-3 bottom-3 max-w-max rounded-xl border border-white/70 bg-white/90 px-3 py-1.5 text-xs font-semibold text-navy shadow-soft dark:border-slate-700 dark:bg-slate-900/90">
        Maket 3D Lembah &amp; Teluk Palu · Geser untuk putar, klik pin laporan
      </div>
    </div>
  )
}
