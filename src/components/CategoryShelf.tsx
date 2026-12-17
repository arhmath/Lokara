import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { AnimatePresence, motion } from 'motion/react'
import { categories } from '../data'
import { Box, C } from './miniature'

// Tujuh maket 3D mendetail (urutan sama dengan `categories`).
const MODELS: ReactNode[] = [
  // 0. Jalan berlubang & retakan jalan
  <group key="0">
    <Box c="#334155" s={[1.15, 0.05, 0.92]} p={[0, 0.18, 0]} cast={false} />
    <Box c="#f8fafc" s={[0.24, 0.015, 0.06]} p={[-0.36, 0.23, 0]} cast={false} />
    <Box c="#f8fafc" s={[0.24, 0.015, 0.06]} p={[0.36, 0.23, 0]} cast={false} />
    <mesh position={[-0.12, 0.235, 0.04]} scale={[0.26, 0.02, 0.2]}>
      <cylinderGeometry args={[1, 1, 1, 20]} />
      <meshStandardMaterial color="#0f172a" roughness={0.9} />
    </mesh>
    <mesh position={[-0.12, 0.24, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.2, 0.26, 24]} />
      <meshBasicMaterial color="#ea580c" />
    </mesh>
    <mesh position={[0.18, 0.235, 0.16]} rotation={[0, 0.45, 0]}>
      <boxGeometry args={[0.32, 0.02, 0.045]} />
      <meshStandardMaterial color="#0f172a" roughness={0.9} />
    </mesh>
    <group position={[0.38, 0.23, -0.22]}>
      <Box c="#c2410c" s={[0.24, 0.03, 0.24]} p={[0, 0, 0]} />
      <mesh position={[0, 0.2, 0]} castShadow>
        <coneGeometry args={[0.095, 0.36, 16]} />
        <meshStandardMaterial color="#ea580c" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.052, 0.068, 0.09, 16]} />
        <meshStandardMaterial color="#ffffff" roughness={0.35} />
      </mesh>
    </group>
  </group>,

  // 1. Trotoar rusak
  <group key="2">
    <Box c="#cbd5e1" s={[0.42, 0.1, 0.85]} p={[-0.38, 0.18, 0]} />
    <Box c="#cbd5e1" s={[0.42, 0.1, 0.85]} p={[0.38, 0.18, 0]} />
    <Box c="#f59e0b" s={[1.18, 0.02, 0.16]} p={[0, 0.28, 0.26]} cast={false} />
    <group position={[0, 0.26, -0.06]} rotation={[0.14, 0.06, -0.18]}>
      <Box c="#2563eb" s={[0.38, 0.1, 0.52]} p={[0, 0, 0]} />
    </group>
  </group>,

  // 3. Lampu jalan mati
  <group key="3">
    <Box c="#172b4d" s={[0.16, 0.08, 0.16]} p={[-0.22, 0.18, 0]} />
    <Box c="#172b4d" s={[0.07, 0.95, 0.07]} p={[-0.22, 0.24, 0]} />
    <Box c="#172b4d" s={[0.48, 0.06, 0.07]} p={[-0.02, 1.15, 0]} />
    <Box c="#475569" s={[0.24, 0.08, 0.14]} p={[0.22, 1.11, 0]} />
    <mesh position={[0.22, 1.07, 0]}>
      <sphereGeometry args={[0.08, 16, 12]} />
      <meshStandardMaterial color="#94a3b8" roughness={0.5} />
    </mesh>
    <mesh position={[0.22, 0.72, 0]} castShadow>
      <octahedronGeometry args={[0.12, 0]} />
      <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.35} />
    </mesh>
  </group>,

  // 4. Drainase tersumbat
  <group key="4">
    <Box c="#64748b" s={[1.08, 0.1, 0.78]} p={[0, 0.18, 0]} />
    <Box c="#0f172a" s={[0.88, 0.06, 0.58]} p={[0, 0.23, 0]} cast={false} />
    {[-0.32, -0.16, 0, 0.16, 0.32].map((x) => (
      <Box key={x} c="#cbd5e1" s={[0.055, 0.03, 0.56]} p={[x, 0.27, 0]} />
    ))}
    <mesh position={[0.14, 0.29, 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.3, 20]} />
      <meshPhysicalMaterial color="#2563eb" roughness={0.12} transparent opacity={0.85} />
    </mesh>
  </group>,

  // 5. Rambu lalu lintas rusak
  <group key="5" rotation={[0, 0, -0.18]}>
    <Box c="#334155" s={[0.07, 0.88, 0.07]} p={[0, 0.18, 0]} />
    <group position={[0, 1.04, 0]} rotation={[0, 0, Math.PI / 4]}>
      <mesh castShadow>
        <boxGeometry args={[0.46, 0.46, 0.06]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.35} />
      </mesh>
    </group>
    <Box c="#172b4d" s={[0.07, 0.2, 0.08]} p={[0, 0.98, 0]} />
    <Box c="#172b4d" s={[0.07, 0.06, 0.08]} p={[0, 0.88, 0]} />
  </group>,

  // 6. Penumpukan sampah
  <group key="6">
    <Box c="#10b981" s={[0.44, 0.58, 0.44]} p={[-0.2, 0.18, -0.05]} />
    <Box c="#047857" s={[0.5, 0.08, 0.5]} p={[-0.2, 0.76, -0.05]} />
    <mesh position={[0.26, 0.34, 0.12]} castShadow>
      <dodecahedronGeometry args={[0.18, 1]} />
      <meshStandardMaterial color="#1e293b" roughness={0.8} />
    </mesh>
    <mesh position={[0.4, 0.28, -0.14]} castShadow>
      <dodecahedronGeometry args={[0.14, 1]} />
      <meshStandardMaterial color="#ea580c" roughness={0.75} />
    </mesh>
  </group>,

  // 7. Kerusakan fasilitas umum lainnya
  <group key="7">
    <Box c="#172b4d" s={[0.08, 0.24, 0.42]} p={[-0.36, 0.18, 0.04]} />
    <Box c="#172b4d" s={[0.08, 0.24, 0.42]} p={[0.36, 0.18, 0.04]} />
    <Box c="#2563eb" s={[0.96, 0.08, 0.46]} p={[0, 0.4, 0.04]} />
    <group position={[0, 0.58, -0.18]} rotation={[0, 0, -0.14]}>
      <Box c="#ea580c" s={[0.94, 0.14, 0.08]} p={[0, 0, 0]} />
    </group>
  </group>,
]

const coordsOf = (i: number): [number, number] => {
  const row = Math.floor(i / 4)
  const countInRow = row === 0 ? 4 : Math.max(1, categories.length - 4)
  const col = i % 4
  return [(col - (countInRow - 1) / 2) * 2.1, (row - 0.5) * 2.1]
}

function Plinth({
  i,
  x,
  z,
  active,
  onSelect,
}: {
  i: number
  x: number
  z: number
  active: boolean
  onSelect: (i: number | null) => void
}) {
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (!g.current) return
    g.current.position.y = THREE.MathUtils.damp(g.current.position.y, active ? 0.32 : 0, 8, dt)
    if (active) {
      g.current.rotation.y += dt * 1.15
    } else {
      g.current.rotation.y = THREE.MathUtils.damp(g.current.rotation.y, 0, 6, dt)
    }
  })
  return (
    <group
      position={[x, 0, z]}
      onPointerOver={(e) => {
        e.stopPropagation()
        onSelect(i)
      }}
      onPointerOut={() => {
        onSelect(null)
      }}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(i)
      }}
    >
      <Box c={active ? '#ffffff' : C.walk} s={[1.64, 0.18, 1.64]} p={[0, 0, 0]} />
      {active && <Box c="#2563eb" s={[1.66, 0.04, 1.66]} p={[0, 0, 0]} cast={false} />}
      <group ref={g}>{MODELS[i]}</group>
    </group>
  )
}

function FitAndProject({
  activeIdx,
  onScreenPos,
}: {
  activeIdx: number | null
  onScreenPos: (pos: { x: number; y: number } | null) => void
}) {
  const { camera, size } = useThree()
  const v = useRef(new THREE.Vector3())
  const last = useRef<{ x: number; y: number } | null>(null)
  const lastSize = useRef({ w: 0, h: 0 })

  useFrame(() => {
    const cam = camera as THREE.OrthographicCamera
    if (lastSize.current.w !== size.width || lastSize.current.h !== size.height) {
      lastSize.current = { w: size.width, h: size.height }
      cam.zoom = Math.min(size.width / 10.2, size.height / 5.4)
      cam.position.set(9, 8, 9)
      cam.lookAt(0, 0.3, 0)
      cam.updateProjectionMatrix()
    }

    if (activeIdx === null) {
      if (last.current !== null) {
        last.current = null
        onScreenPos(null)
      }
      return
    }

    const [wx, wz] = coordsOf(activeIdx)
    v.current.set(wx, 0.75, wz).project(cam)
    const pctX = Math.max(18, Math.min(82, (v.current.x * 0.5 + 0.5) * 100))
    const pctY = Math.max(14, Math.min(82, (-v.current.y * 0.5 + 0.5) * 100))
    if (!last.current || Math.abs(last.current.x - pctX) > 0.3 || Math.abs(last.current.y - pctY) > 0.3) {
      const next = { x: pctX, y: pctY }
      last.current = next
      onScreenPos(next)
    }
  })
  return null
}

export default function CategoryShelf() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [live, setLive] = useState(false)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [tapIdx, setTapIdx] = useState<number | null>(null)
  const [screenPos, setScreenPos] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const active = hoverIdx ?? tapIdx
  const cat = active !== null ? categories[active] : null

  return (
    <div
      ref={wrapRef}
      className={`overflow-hidden rounded-[2rem] border border-line border-b-2 bg-[#e3edff] shadow-lift dark:border-slate-800 dark:bg-slate-900 ${
        active !== null ? 'cursor-pointer' : ''
      }`}
      onMouseLeave={() => setHoverIdx(null)}
    >
      <div className="relative h-[250px] w-full sm:h-[420px]">
        <Canvas
          orthographic
          dpr={[1, 1.5]}
          shadows
          frameloop={live ? 'always' : 'never'}
          style={{ touchAction: 'pan-y' }}
          camera={{ position: [9, 8, 9], near: 0.1, far: 60 }}
          onPointerMissed={() => {
            setHoverIdx(null)
            setTapIdx(null)
          }}
        >
          <hemisphereLight args={['#ffffff', '#9db4de', 1.5]} />
          <directionalLight
            position={[6, 10, 4]}
            intensity={2}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-8}
            shadow-camera-right={8}
            shadow-camera-top={8}
            shadow-camera-bottom={-8}
          />
          <FitAndProject activeIdx={active} onScreenPos={setScreenPos} />
          {categories.map((_, i) => {
            const [x, z] = coordsOf(i)
            return (
              <Plinth
                key={i}
                i={i}
                x={x}
                z={z}
                active={active === i}
                onSelect={(v) => {
                  setHoverIdx(v)
                  if (v !== null) setTapIdx(v)
                }}
              />
            )
          })}
        </Canvas>

        {/* Pop-up melayang khusus desktop/tablet (>=640px) agar di HP tidak menutupi objek 3D */}
        <AnimatePresence>
          {cat && screenPos && (
            <motion.div
              key={cat.id}
              role="status"
              initial={{ opacity: 0, scale: 0.92, y: screenPos.y < 45 ? -6 : 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.16 }}
              style={
                {
                  '--pop-x': `${Math.min(76, Math.max(24, screenPos.x))}%`,
                  '--pop-y': `${screenPos.y}%`,
                } as CSSProperties
              }
              className={`pointer-events-none absolute left-[var(--pop-x)] top-[var(--pop-y)] z-20 hidden w-64 -translate-x-1/2 rounded-2xl border border-line border-b-2 bg-white p-3.5 shadow-lift sm:block dark:border-slate-700 dark:bg-slate-900 ${
                screenPos.y < 45 ? 'translate-y-4' : '-translate-y-full -mt-4'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-haze px-2 py-0.5 text-[11px] font-extrabold text-civic dark:bg-blue-950/80 dark:text-blue-200">
                  Kategori #{(active ?? 0) + 1}
                </span>
                {cat.ai && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-progress-deep dark:bg-emerald-950/80 dark:text-emerald-300">
                    Disarankan AI
                  </span>
                )}
              </div>
              <p className="mt-1.5 font-display text-sm font-extrabold leading-snug text-navy">{cat.name}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{cat.description}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bar tombol kategori khusus desktop/tablet */}
        <div
          role="group"
          aria-label="Pilih kategori fasilitas publik pada maket 3D"
          className="absolute inset-x-4 bottom-3 z-20 hidden flex-wrap items-center gap-1.5 sm:flex"
        >
          {categories.map((item, i) => {
            const isAct = active === i
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isAct}
                onClick={() => setTapIdx(isAct ? null : i)}
                className={`min-h-9 rounded-xl border px-2.5 py-1 text-[11px] font-bold shadow-sm transition-colors ${
                  isAct
                    ? 'border-civic bg-civic text-white'
                    : 'border-white/70 bg-white/90 text-navy hover:border-civic hover:text-civic dark:border-slate-700 dark:bg-slate-900/90'
                }`}
              >
                {item.shortName}
              </button>
            )
          })}
        </div>
      </div>

      {/* Panel bawah khusus HP (<640px): detail + tombol berada di bawah kanvas 3D agar tidak menumpuk */}
      <div className="space-y-3 border-t border-line/80 bg-white/95 p-4 sm:hidden dark:border-slate-800 dark:bg-slate-900/95">
        {cat ? (
          <div role="status" className="rounded-2xl border border-line bg-cloud/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/70">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-md bg-haze px-2 py-0.5 text-[11px] font-extrabold text-civic dark:bg-blue-950/80 dark:text-blue-200">
                Kategori #{(active ?? 0) + 1}
              </span>
              {cat.ai && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-progress-deep dark:bg-emerald-950/80 dark:text-emerald-300">
                  Disarankan AI
                </span>
              )}
            </div>
            <p className="mt-1.5 font-display text-sm font-extrabold leading-snug text-navy">{cat.name}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{cat.description}</p>
          </div>
        ) : (
          <p className="text-xs font-semibold text-muted">
            Ketuk maket 3D atau pilih salah satu kategori di bawah untuk melihat detailnya.
          </p>
        )}

        <div
          role="group"
          aria-label="Pilih kategori fasilitas publik pada maket 3D"
          className="flex flex-wrap gap-1.5"
        >
          {categories.map((item, i) => {
            const isAct = active === i
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isAct}
                onClick={() => setTapIdx(isAct ? null : i)}
                className={`min-h-11 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  isAct
                    ? 'border-civic bg-civic text-white'
                    : 'border-line bg-cloud/70 text-navy hover:border-civic hover:text-civic dark:border-slate-700 dark:bg-slate-800'
                }`}
              >
                {item.shortName}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
