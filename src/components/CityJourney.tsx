import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { AnimatePresence, motion } from 'motion/react'
import { flow } from '../data'
import { Badge } from './ui'
import { Box, C, Grow, MiniCity, Pin } from './miniature'

gsap.registerPlugin(ScrollTrigger)

const HOLE: [number, number] = [2.5, -0.6]
// Tiap bab = satu tahap laporan. `look` dan `zoom` mengarahkan kamera ortografik isometrik.
const CHAPTERS = [
  { title: 'Foto dan tandai lokasi', text: 'Ambil foto kerusakan, lalu tandai titiknya di peta. Cukup beberapa menit.', status: flow[0], color: '#f59e0b', look: [0, 0] as [number, number], zoom: 1 },
  { title: 'Admin memeriksa', text: 'Setiap laporan diperiksa lebih dulu sebelum diteruskan ke pihak terkait.', status: flow[1], color: '#2563eb', look: HOLE, zoom: 2.3 },
  { title: 'Pihak terkait bertindak', text: 'Admin menghubungi tim terkait. Catatan tindak lanjut tampil terbuka di riwayat status.', status: flow[3], color: '#6366f1', look: HOLE, zoom: 2.8 },
  { title: 'Pantau sampai selesai', text: 'Status berubah setelah ada bukti. Kamu selalu tahu laporanmu sudah sampai mana.', status: flow[4], color: '#35b779', look: [0, 0] as [number, number], zoom: 1.25 },
]

/** Kamera isometrik yang mengikuti bab aktif; sudut berputar pelan mengikuti progres scroll (GSAP). */
function Rig({ stage, progress, reduce }: { stage: number; progress: React.MutableRefObject<number>; reduce: boolean }) {
  const { camera, size } = useThree()
  const look = useRef(new THREE.Vector3())
  const zoom = useRef(1)
  useFrame((_, dt) => {
    const c = CHAPTERS[stage], k = reduce ? 100 : 3.2
    look.current.x = THREE.MathUtils.damp(look.current.x, c.look[0], k, dt)
    look.current.z = THREE.MathUtils.damp(look.current.z, c.look[1], k, dt)
    zoom.current = THREE.MathUtils.damp(zoom.current, c.zoom, k, dt)
    const a = reduce ? 0 : progress.current * 0.7 // putaran maksimum ±40°
    const off = new THREE.Vector3(12, 11, 12).applyAxisAngle(new THREE.Vector3(0, 1, 0), a)
    camera.position.copy(look.current).add(off)
    camera.lookAt(look.current.x, 0.6, look.current.z)
    const base = Math.min(size.width / 17, size.height / 13)
    ;(camera as THREE.OrthographicCamera).zoom = base * zoom.current
    camera.updateProjectionMatrix()
  })
  return null
}

function Scene({ stage, progress, reduce }: { stage: number; progress: React.MutableRefObject<number>; reduce: boolean }) {
  const [x, z] = HOLE
  return (
    <>
      <hemisphereLight args={['#ffffff', '#9db4de', 1.5]} />
      <directionalLight position={[8, 14, 6]} intensity={2.1} color="#fff6e6" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-0.0005} />
      <Rig stage={stage} progress={progress} reduce={reduce} />
      <MiniCity />
      <group position={[x, 0, z]}>
        {/* lubang: hilang saat diperbaiki, diganti tambalan hijau */}
        <Grow on={stage < 3}><mesh position={[0, 0.08, 0]} scale={[0.3, 0.02, 0.22]}><cylinderGeometry args={[1, 1, 1, 18]} /><meshStandardMaterial color={C.dark} /></mesh></Grow>
        <Grow on={stage >= 3}><mesh position={[0, 0.09, 0]} scale={[0.34, 0.03, 0.26]}><cylinderGeometry args={[1, 1, 1, 18]} /><meshStandardMaterial color={C.green} /></mesh></Grow>
        {/* kerucut pengaman muncul saat penanganan */}
        {[[-0.55, 0.35], [0.5, 0.4], [0, -0.55]].map(([a, b], i) => (
          <Grow key={i} on={stage === 2} at={[a, 0.06, b]}>
            <mesh position={[0, 0.17, 0]} castShadow><coneGeometry args={[0.1, 0.34, 12]} /><meshStandardMaterial color={C.amber} /></mesh>
            <Box c={C.white} s={[0.2, 0.04, 0.2]} p={[0, 0.17, 0]} cast={false} />
          </Grow>
        ))}
        <Pin color={CHAPTERS[stage].color} />
      </group>
    </>
  )
}

export default function CityJourney() {
  const wrap = useRef<HTMLElement>(null)
  const progress = useRef(0)
  const [stage, setStage] = useState(0)
  const [reduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [live, setLive] = useState(false)

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const st = ScrollTrigger.create({
      trigger: el, start: 'top top', end: 'bottom bottom',
      onUpdate: (s) => {
        progress.current = s.progress
        setStage(Math.min(CHAPTERS.length - 1, Math.floor(s.progress * CHAPTERS.length)))
      },
    })
    return () => st.kill()
  }, [])

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const c = CHAPTERS[stage]
  return (
    <section ref={wrap} id="cara" aria-label="Cara kerja LOKARA di miniatur kota" className="relative h-[400vh] scroll-mt-0">
      <div className="sticky top-0 h-[100svh] overflow-hidden bg-gradient-to-b from-[#d6e5ff] via-[#e9f1ff] to-cloud dark:from-slate-950 dark:via-slate-900 dark:to-cloud">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
        <div className="absolute inset-0" role="img" aria-label="Miniatur kota isometrik: pin laporan berpindah tahap dari menunggu verifikasi sampai selesai">
          <Canvas orthographic dpr={[1, 1.75]} shadows frameloop={live ? 'always' : 'never'} camera={{ position: [12, 11, 12], near: 0.1, far: 100 }} gl={{ antialias: true, alpha: true }}>
            <Scene stage={stage} progress={progress} reduce={reduce} />
          </Canvas>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-4 pb-8 sm:px-6 lg:inset-y-0 lg:flex lg:items-center lg:pb-0">
          <div className="mx-auto w-full max-w-6xl">
            <div className="pointer-events-auto max-w-sm rounded-3xl border border-white bg-white/90 p-6 shadow-lift backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-muted">0{stage + 1} / 0{CHAPTERS.length}</span>
                <Badge tone={c.status.tone}>{c.status.name}</Badge>
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={stage} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28 }} aria-live="polite">
                  <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight">{c.title}</h2>
                  <p className="mt-2 leading-relaxed text-muted">{c.text}</p>
                </motion.div>
              </AnimatePresence>
              <div className="mt-5 flex gap-1.5" aria-hidden="true">
                {CHAPTERS.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= stage ? 'bg-civic' : 'bg-line'}`} />)}
              </div>
            </div>
            <p className="pointer-events-auto mt-3 max-w-sm text-xs text-muted">Scroll untuk menggerakkan kamera. Laporan pada miniatur adalah data simulasi.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
