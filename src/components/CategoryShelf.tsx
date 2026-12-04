import { useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { categories } from '../data'
import { Box, C } from './miniature'

// Maket kecil per kategori (urutan sama dengan `categories`).
const MODELS: ReactNode[] = [
  <mesh key="0" position={[0, 0.2, 0]} scale={[0.55, 0.04, 0.4]}><cylinderGeometry args={[1, 1, 1, 18]} /><meshStandardMaterial color={C.dark} /></mesh>,
  <group key="1">{[[-0.4, -0.15], [-0.1, 0.1], [0.2, -0.1], [0.45, 0.15]].map(([x, z], i) => <Box key={i} c={C.dark} s={[0.36, 0.03, 0.07]} p={[x, 0.18, z]} cast={false} />)}</group>,
  <group key="2">{[[-0.4, 0], [0, 0.04], [0.4, 0]].map(([x, y], i) => <Box key={i} c={i === 1 ? C.steel : C.walk} s={[0.36, 0.08, 0.7]} p={[x, 0.18 + y, 0]} />)}</group>,
  <group key="3"><Box c={C.navy} s={[0.06, 0.9, 0.06]} p={[0, 0.18, 0]} /><mesh position={[0, 1.15, 0]}><sphereGeometry args={[0.18, 16, 12]} /><meshStandardMaterial color={C.lamp} emissive={C.lamp} emissiveIntensity={1} /></mesh></group>,
  <group key="4"><Box c={C.steel} s={[0.9, 0.06, 0.6]} p={[0, 0.18, 0]} />{[-0.25, 0, 0.25].map((x) => <Box key={x} c={C.dark} s={[0.08, 0.02, 0.45]} p={[x, 0.25, 0]} cast={false} />)}</group>,
  <group key="5"><Box c={C.navy} s={[0.06, 0.8, 0.06]} p={[0, 0.18, 0]} /><mesh position={[0, 1.05, 0]} rotation={[0, 0, Math.PI / 4]} castShadow><boxGeometry args={[0.45, 0.45, 0.05]} /><meshStandardMaterial color={C.amber} /></mesh></group>,
  <group key="6">{[[-0.25, 0, 0.25], [0.2, 0.1, 0.3], [0, 0.3, -0.2]].map(([x, z, s], i) => <mesh key={i} position={[x, 0.18 + s, z]} castShadow><sphereGeometry args={[0.18 + s * 0.2, 14, 12]} /><meshStandardMaterial color={i === 1 ? C.green : C.navy} /></mesh>)}</group>,
  <group key="7"><Box c={C.civic} s={[0.55, 0.5, 0.55]} p={[0, 0.18, 0]} /><mesh position={[0, 0.95, 0]} castShadow><sphereGeometry args={[0.16, 14, 12]} /><meshStandardMaterial color={C.amber} /></mesh></group>,
]

function Plinth({ i, x, z, active, onHover }: { i: number; x: number; z: number; active: boolean; onHover: (i: number | null) => void }) {
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (!g.current) return
    g.current.position.y = THREE.MathUtils.damp(g.current.position.y, active ? 0.35 : 0, 8, dt)
    g.current.rotation.y += dt * (active ? 1.6 : 0)
  })
  return (
    <group position={[x, 0, z]} onPointerOver={(e) => { e.stopPropagation(); onHover(i) }} onPointerOut={() => onHover(null)} onClick={(e) => { e.stopPropagation(); onHover(i) }}>
      <Box c={active ? '#ffffff' : C.walk} s={[1.6, 0.18, 1.6]} p={[0, 0, 0]} />
      <group ref={g}>{MODELS[i]}</group>
    </group>
  )
}

function Fit() {
  const { camera, size } = useThree()
  useFrame(() => {
    const cam = camera as THREE.OrthographicCamera
    cam.zoom = Math.min(size.width / 9.5, size.height / 6)
    cam.position.set(9, 8, 9)
    cam.lookAt(0, 0.3, 0)
    cam.updateProjectionMatrix()
  })
  return null
}

export default function CategoryShelf() {
  const [hover, setHover] = useState<number | null>(null)
  const [pick, setPick] = useState(0)
  const active = hover ?? pick
  const cat = categories[active]
  return (
    <div className="grid items-center gap-8 lg:grid-cols-12">
      <div className="relative h-[320px] overflow-hidden rounded-[2rem] border border-white bg-gradient-to-b from-[#d6e5ff] to-white shadow-lift dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 sm:h-[400px] lg:col-span-8" aria-hidden="true">
        <Canvas orthographic dpr={[1, 1.75]} shadows camera={{ position: [9, 8, 9], near: 0.1, far: 60 }}>
          <hemisphereLight args={['#ffffff', '#9db4de', 1.5]} />
          <directionalLight position={[6, 10, 4]} intensity={2} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} />
          <Fit />
          {categories.map((_, i) => <Plinth key={i} i={i} x={(i % 4 - 1.5) * 2.1} z={(Math.floor(i / 4) - 0.5) * 2.1} active={active === i} onHover={(v) => { setHover(v); if (v !== null) setPick(v) }} />)}
        </Canvas>
      </div>
      <div className="lg:col-span-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Objek terpilih</p>
        <p className="mt-2 min-h-[3.5rem] font-display text-2xl font-extrabold leading-snug text-navy">{cat.name}</p>
        {cat.ai && <span className="mt-3 inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-progress-deep dark:bg-emerald-950/70 dark:text-emerald-300">Disarankan AI</span>}
        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Pilih kategori">
          {categories.map((c, i) => (
            <li key={c.name}>
              <button type="button" onClick={() => setPick(i)} onFocus={() => setPick(i)} aria-pressed={active === i} aria-label={c.name} className={`grid size-10 cursor-pointer place-items-center rounded-xl border text-sm font-bold transition-colors ${active === i ? 'border-civic bg-civic text-white' : 'border-line bg-white text-muted hover:border-civic/40 dark:bg-slate-900'}`}>{i + 1}</button>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm leading-relaxed text-muted">Arahkan kursor ke maket, atau pilih nomornya. Tiga kategori pertama didukung saran AI dan tetap diverifikasi admin.</p>
      </div>
    </div>
  )
}
