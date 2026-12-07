import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// Palet maket: sama dengan hero supaya satu keluarga visual.
export const C = {
  slab: '#c9d9f5', walk: '#eaf1fd', road: '#94a9cf', line: '#f6f9ff', park: '#a8dfc1',
  civic: '#2563eb', sky: '#6f9bff', mist: '#c4d6fb', white: '#ffffff', steel: '#8aa6d6',
  navy: '#172b4d', green: '#35b779', leaf: '#3fb27a', trunk: '#a47c55', amber: '#f59e0b', lamp: '#ffd36b', dark: '#2b3a58',
}

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
type V3 = [number, number, number]

/** Kotak serbaguna: y = dasar objek, bukan pusatnya. */
export function Box({ c, s, p, glow = 0, cast = true }: { c: string; s: V3; p: V3; glow?: number; cast?: boolean }) {
  return (
    <mesh position={[p[0], p[1] + s[1] / 2, p[2]]} scale={s} castShadow={cast} receiveShadow>
      <boxGeometry />
      <meshStandardMaterial color={c} roughness={0.7} metalness={0.05} emissive={glow ? c : '#000'} emissiveIntensity={glow} />
    </mesh>
  )
}

/** Tumbuh/menyusut halus ke 0 atau 1 (dipakai untuk objek yang muncul per tahap). */
export function Grow({ on, children, at = [0, 0, 0] }: { on: boolean; children: ReactNode; at?: V3 }) {
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (!g.current) return
    const s = THREE.MathUtils.damp(g.current.scale.x, on ? 1 : 0.0001, 7, dt)
    g.current.scale.setScalar(s)
    g.current.visible = s > 0.01
  })
  return <group ref={g} position={at} scale={0.0001}>{children}</group>
}

export function Tree({ x, z, s = 1 }: { x: number; z: number; s?: number }) {
  return (
    <group position={[x, 0.12, z]} scale={s}>
      <mesh position={[0, 0.17, 0]} castShadow><cylinderGeometry args={[0.07, 0.07, 0.35, 8]} /><meshStandardMaterial color={C.trunk} /></mesh>
      <mesh position={[0, 0.75, 0]} castShadow><coneGeometry args={[0.4, 0.8, 10]} /><meshStandardMaterial color={C.leaf} /></mesh>
      <mesh position={[0, 1.15, 0]} castShadow><coneGeometry args={[0.3, 0.6, 10]} /><meshStandardMaterial color={C.green} /></mesh>
    </group>
  )
}

export function Lamp({ x, z, lit = true }: { x: number; z: number; lit?: boolean }) {
  return (
    <group position={[x, 0.06, z]}>
      <mesh position={[0, 0.55, 0]} castShadow><cylinderGeometry args={[0.04, 0.04, 1.1, 8]} /><meshStandardMaterial color={C.navy} /></mesh>
      <mesh position={[0, 1.15, 0]}><sphereGeometry args={[0.12, 14, 12]} /><meshStandardMaterial color={lit ? C.lamp : '#8a94a8'} emissive={lit ? C.lamp : '#000'} emissiveIntensity={lit ? 1.2 : 0} /></mesh>
    </group>
  )
}

/** Miniatur kota 3x3 blok dengan taman di tengah, jalan, pohon, dan lampu. */
export function MiniCity() {
  const blocks = useMemo(() => {
    const rand = seeded(42)
    const cx = [-5.375, 0, 5.375], bw = [4.25, 3.4, 4.25]
    const palette = [C.civic, C.sky, C.mist, C.white, C.steel, C.sky]
    const out: { x: number; z: number; w: number; d: number; park: boolean; b: { x: number; z: number; w: number; d: number; h: number; c: string }[] }[] = []
    cx.forEach((x, i) => cx.forEach((z, j) => {
      const w = bw[i], d = bw[j], park = i === 1 && j === 1
      const b: (typeof out)[number]['b'] = []
      if (!park) for (let a = 0; a < 2; a++) for (let k = 0; k < 2; k++)
        b.push({ x: x + (a - 0.5) * (w / 2), z: z + (k - 0.5) * (d / 2), w: w / 2 - 0.35, d: d / 2 - 0.35, h: 0.9 + rand() * 2.8, c: palette[Math.floor(rand() * palette.length)] })
      out.push({ x, z, w, d, park, b })
    }))
    return out
  }, [])
  return (
    <group>
      <Box c={C.slab} s={[15.6, 0.4, 15.6]} p={[0, -0.4, 0]} cast={false} />
      {[-2.5, 2.5].map((p) => (
        <group key={p}>
          <Box c={C.road} s={[15.6, 0.06, 1.5]} p={[0, 0, p]} cast={false} />
          <Box c={C.road} s={[1.5, 0.06, 15.6]} p={[p, 0, 0]} cast={false} />
          <Box c={C.line} s={[15.6, 0.01, 0.05]} p={[0, 0.06, p]} cast={false} />
          <Box c={C.line} s={[0.05, 0.01, 15.6]} p={[p, 0.06, 0]} cast={false} />
        </group>
      ))}
      {blocks.map((bl, i) => (
        <group key={i}>
          <Box c={bl.park ? C.park : C.walk} s={[bl.w, 0.12, bl.d]} p={[bl.x, 0, bl.z]} cast={false} />
          {bl.park && [[-0.9, -0.8], [0.8, -0.9], [-0.7, 0.9], [0.9, 0.7], [0, 0]].map(([a, b], k) => <Tree key={k} x={bl.x + a} z={bl.z + b} s={0.9 + (k % 3) * 0.15} />)}
          {bl.b.map((b, k) => (
            <group key={k}>
              <Box c={b.c} s={[b.w, b.h, b.d]} p={[b.x, 0.12, b.z]} />
              <Box c={C.white} s={[b.w - 0.25, 0.08, b.d - 0.25]} p={[b.x, 0.12 + b.h, b.z]} />
            </group>
          ))}
        </group>
      ))}
      {[[-1.7, -1.7], [1.7, 1.7], [-1.7, 1.7], [-6.4, 1.7], [6.4, -1.7], [1.7, 6.4]].map(([x, z], i) => <Lamp key={i} x={x} z={z} />)}
    </group>
  )
}

/** Pin laporan melayang; warnanya berubah halus mengikuti status. */
export function Pin({ color, y = 3.6, scale = 1.7 }: { color: string; y?: number; scale?: number }) {
  const body = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const mats = useRef<THREE.MeshStandardMaterial[]>([])
  const target = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    if (body.current) body.current.position.y = y / scale + Math.sin(t * 2.2) * 0.12
    target.set(color)
    mats.current.forEach((m) => m && (m.color.lerp(target, 1 - Math.exp(-6 * dt)), m.emissive.copy(m.color)))
    if (ring.current) {
      const k = (t % 1.8) / 1.8
      ring.current.scale.setScalar(1 + k * 2.2)
      ;(ring.current.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k)
    }
  })
  const reg = (i: number) => (m: THREE.MeshStandardMaterial | null) => { if (m) mats.current[i] = m }
  return (
    <group scale={scale}>
      <mesh position={[0, y / scale / 2, 0]}><cylinderGeometry args={[0.03, 0.03, y / scale, 6]} /><meshBasicMaterial color={color} transparent opacity={0.4} /></mesh>
      <group ref={body}>
        <mesh position={[0, 0.95, 0]} castShadow><sphereGeometry args={[0.3, 20, 16]} /><meshStandardMaterial ref={reg(0)} color={color} emissiveIntensity={0.7} /></mesh>
        <mesh position={[0, 0.6, 0]} rotation={[Math.PI, 0, 0]} castShadow><coneGeometry args={[0.26, 0.62, 14]} /><meshStandardMaterial ref={reg(1)} color={color} emissiveIntensity={0.7} /></mesh>
        <mesh position={[0, 1.18, 0]}><sphereGeometry args={[0.13, 12, 10]} /><meshStandardMaterial color="#fff" /></mesh>
      </group>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}><ringGeometry args={[0.34, 0.46, 40]} /><meshBasicMaterial color={color} transparent opacity={0.6} side={THREE.DoubleSide} /></mesh>
    </group>
  )
}
