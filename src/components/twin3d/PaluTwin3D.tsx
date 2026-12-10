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
        Pratinjau 3D Kota Palu memerlukan WebGL aktif. Gunakan tampilan Peta Vektor atau daftar di samping.
      </div>
    )
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-line border-b-2 bg-[#e8f0fe] shadow-soft dark:border-slate-800 dark:bg-[#0f1c36] ${className}`}>
      <Canvas
        shadows="soft"
        dpr={[1, 2]}
        frameloop={paused ? 'demand' : 'always'}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: theme === 'dark' ? 0.96 : 1.06 }}
        camera={{ position: [9.5, 8.2, 10.5], fov: 36 }}
      >
        <fog attach="fog" args={[theme === 'dark' ? '#0f1c36' : '#e6f0ff', 18, 34]} />
        <hemisphereLight args={[theme === 'dark' ? '#cbd5e1' : '#ffffff', theme === 'dark' ? '#1e293b' : '#b8d0f5', theme === 'dark' ? 0.7 : 0.9]} />
        <directionalLight
          position={[8, 14, 7]}
          intensity={1.1}
          castShadow
          shadow-bias={-0.0005}
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        <CameraRig selectedPos={selectedPos} preset={preset} />
        <PaluCityMesh reports={reports} selectedId={selectedId} onSelect={onSelect} theme={theme} paused={paused} />
      </Canvas>

      <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-line/80 bg-white/85 px-2.5 py-1 text-[10px] font-bold text-navy shadow-sm dark:bg-slate-900/85">
        Citra Satelit · Lembah Palu
      </div>

      {!reduceMotion && (
        <button
          type="button"
          onClick={() => setUserPaused((p) => !p)}
          aria-pressed={userPaused}
          aria-label={userPaused ? 'Putar animasi miniatur 3D Kota Palu' : 'Jeda animasi miniatur 3D Kota Palu'}
          className="absolute top-3 right-3 inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-white/90 px-3 py-1 text-xs font-bold text-navy shadow-soft transition-colors hover:border-civic hover:text-civic dark:bg-slate-900/90"
        >
          {userPaused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
          <span>{userPaused ? 'Putar 3D' : 'Jeda 3D'}</span>
        </button>
      )}

      <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-white/60 bg-white/90 px-3 py-1.5 text-xs font-semibold text-navy shadow-soft dark:border-slate-700 dark:bg-slate-900/90">
        Miniatur 3D Teluk Palu · Klik pin untuk memilih laporan
      </div>
    </div>
  )
}
