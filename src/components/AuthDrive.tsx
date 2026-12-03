import { useMemo, useRef, type MutableRefObject } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Box, C, MiniCity } from './miniature'

export type Spot = 'idle' | 'name' | 'email' | 'password' | 'done'
// Kecepatan mobil (satu putaran = 1). Melambat saat kamu mengisi form, ngebut saat berhasil.
const SPEED: Record<Spot, number> = { idle: 0.03, name: 0.018, email: 0.018, password: 0.018, done: 0.1 }

function Car({ curve, speed, offset, color, lead }: { curve: THREE.CatmullRomCurve3; speed: MutableRefObject<number>; offset: number; color: string; lead?: MutableRefObject<THREE.Group | null> }) {
  const g = useRef<THREE.Group>(null)
  const t = useRef(offset)
  const P = useMemo(() => new THREE.Vector3(), [])
  const T = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const o = g.current
    if (!o) return
    t.current = (t.current + speed.current * dt) % 1
    curve.getPointAt(t.current, P)
    curve.getTangentAt(t.current, T)
    o.position.set(P.x, 0.06, P.z)
    o.rotation.y = Math.atan2(T.x, T.z)
    if (lead) lead.current = o
  })
  return (
    <group ref={g} scale={1.4}>
      <Box c={color} s={[0.3, 0.14, 0.62]} p={[0, 0.07, 0]} cast={false} />
      <Box c={C.mist} s={[0.26, 0.12, 0.3]} p={[0, 0.21, -0.04]} cast={false} />
      <Box c={C.lamp} s={[0.22, 0.05, 0.02]} p={[0, 0.1, 0.31]} glow={1.4} cast={false} />
      <Box c="#ef4444" s={[0.22, 0.05, 0.02]} p={[0, 0.1, -0.31]} glow={0.8} cast={false} />
      {[[-0.16, 0.2], [0.16, 0.2], [-0.16, -0.2], [0.16, -0.2]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.07, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.075, 0.075, 0.06, 14]} /><meshStandardMaterial color={C.navy} /></mesh>
      ))}
    </group>
  )
}

function Scene({ spot }: { spot: Spot }) {
  const curve = useMemo(() => {
    const p = [[2.5, -1.2], [2.5, 1.2], [1.2, 2.5], [-1.2, 2.5], [-2.5, 1.2], [-2.5, -1.2], [-1.2, -2.5], [1.2, -2.5]]
    return new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal')
  }, [])
  const speed = useRef(SPEED.idle)
  const lead = useRef<THREE.Group | null>(null)
  const cam = useRef({ p: new THREE.Vector3(8, 6, 8), l: new THREE.Vector3() })
  const want = useMemo(() => new THREE.Vector3(), [])
  const fwd = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera }, dt) => {
    speed.current = THREE.MathUtils.damp(speed.current, SPEED[spot], 2.5, dt)
    const o = lead.current
    if (!o) return
    fwd.set(Math.sin(o.rotation.y), 0, Math.cos(o.rotation.y))
    const fast = spot === 'done'
    want.copy(o.position).addScaledVector(fwd, fast ? -4 : -5.2).setY(fast ? 2 : 3)
    cam.current.p.x = THREE.MathUtils.damp(cam.current.p.x, want.x, 2.6, dt)
    cam.current.p.y = THREE.MathUtils.damp(cam.current.p.y, want.y, 2.6, dt)
    cam.current.p.z = THREE.MathUtils.damp(cam.current.p.z, want.z, 2.6, dt)
    camera.position.copy(cam.current.p)
    cam.current.l.copy(o.position).addScaledVector(fwd, 1.6).setY(0.3)
    camera.lookAt(cam.current.l)
    const pc = camera as THREE.PerspectiveCamera
    pc.fov = THREE.MathUtils.damp(pc.fov, fast ? 56 : 46, 3, dt)
    pc.updateProjectionMatrix()
  })

  return (
    <>
      <fog attach="fog" args={['#dbe8ff', 14, 38]} />
      <hemisphereLight args={['#ffffff', '#9db4de', 1.6]} />
      <directionalLight position={[8, 14, 6]} intensity={2} color="#fff6e6" />
      <MiniCity />
      <Car curve={curve} speed={speed} offset={0} color={C.civic} lead={lead} />
      <Car curve={curve} speed={speed} offset={0.5} color={C.white} />
      <Car curve={curve} speed={speed} offset={0.78} color={C.amber} />
    </>
  )
}

export default function AuthDrive({ spot }: { spot: Spot }) {
  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 50, near: 0.1, far: 80, position: [8, 6, 8] }} gl={{ antialias: true, alpha: true }}>
      <Scene spot={spot} />
    </Canvas>
  )
}
