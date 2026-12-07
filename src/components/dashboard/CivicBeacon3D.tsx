import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { Pause, Play } from 'lucide-react'
import { useTheme } from '../../lib/theme'
import { canWebGL } from '../twin3d/geometry'

function SculptedTerrain({ isDark }: { isDark: boolean }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(8.8, 8.8, 44, 44)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      // Teluk di sisi z < -0.5, daratan naik landai ke perbukitan di sisi barat/selatan
      const bayDip = z < -0.2 ? -0.45 * Math.min(1, (-0.2 - z) / 1.4) : 0
      const hill =
        (x < -1.6 && z > 0.6 ? Math.sin((x + 1.6) * -0.9) * Math.sin((z - 0.6) * 0.8) * 0.72 : 0) +
        (x > 2.2 && z > 1.0 ? Math.sin((x - 2.2) * 0.95) * Math.sin((z - 1.0) * 0.75) * 0.52 : 0)
      const ripple = Math.sin(x * 1.1) * Math.cos(z * 1.1) * 0.03
      pos.setY(i, Math.max(-0.55, bayDip + Math.max(0, hill) + ripple))
    }
    g.computeVertexNormals()
    return g
  }, [])

  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial
        color={isDark ? '#1e293b' : '#dfe9e6'}
        roughness={0.88}
        metalness={0.04}
      />
    </mesh>
  )
}

function BayWater({ isDark, paused }: { isDark: boolean; paused: boolean }) {
  const waterRef = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (paused || !waterRef.current) return
    const t = clock.getElapsedTime()
    waterRef.current.position.y = -0.18 + Math.sin(t * 1.4) * 0.015
  })
  return (
    <mesh ref={waterRef} position={[0, -0.18, -2.35]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[8.8, 4.1]} />
      <meshPhysicalMaterial
        color={isDark ? '#1d4ed8' : '#3b82f6'}
        roughness={0.14}
        metalness={0.18}
        clearcoat={0.7}
        clearcoatRoughness={0.15}
        transparent
        opacity={0.9}
      />
    </mesh>
  )
}

function ArchBridge({ accentColor, isDark }: { accentColor: string; isDark: boolean }) {
  const { archGeo, cables } = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-2.3, 0.22, 0),
      new THREE.Vector3(0, 1.55, 0),
      new THREE.Vector3(2.3, 0.22, 0),
    )
    const arch = new THREE.TubeGeometry(curve, 36, 0.045, 12, false)
    const cab: { x: number; h: number }[] = []
    for (let i = -4; i <= 4; i++) {
      const t = (i + 5) / 10
      const pt = curve.getPoint(t)
      cab.push({ x: pt.x, h: Math.max(0.1, pt.y - 0.22) })
    }
    return { archGeo: arch, cables: cab }
  }, [])

  return (
    <group position={[0, 0.02, -1.05]}>
      {/* Dek jalan jembatan */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.2, 0.09, 0.78]} />
        <meshStandardMaterial color={isDark ? '#334155' : '#475569'} roughness={0.75} />
      </mesh>
      {/* Trotoar tepi jembatan */}
      {[-0.36, 0.36].map((zOff, i) => (
        <mesh key={i} position={[0, 0.26, zOff]} castShadow>
          <boxGeometry args={[5.2, 0.04, 0.08]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} />
        </mesh>
      ))}
      {/* Pilar penyangga */}
      {[-1.85, 1.85].map((px, i) => (
        <mesh key={i} position={[px, -0.05, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.19, 0.55, 16]} />
          <meshStandardMaterial color={isDark ? '#64748b' : '#cbd5e1'} roughness={0.6} />
        </mesh>
      ))}
      {/* Dua busur lengkung kembar + kabel suspensi */}
      {[-0.33, 0.33].map((zOff, idx) => (
        <group key={idx} position={[0, 0, zOff]}>
          <mesh geometry={archGeo} castShadow>
            <meshStandardMaterial color={accentColor} roughness={0.3} metalness={0.22} />
          </mesh>
          {cables.map((c, j) => (
            <mesh key={j} position={[c.x, 0.22 + c.h / 2, 0]}>
              <cylinderGeometry args={[0.01, 0.01, c.h, 8]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function CivicPavilion({ isDark }: { isDark: boolean }) {
  return (
    <group position={[-1.75, 0.05, 1.55]}>
      {/* Podium berundak */}
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.05, 1.15, 0.12, 24]} />
        <meshStandardMaterial color={isDark ? '#334155' : '#f1f5f9'} roughness={0.7} />
      </mesh>
      {/* Dinding kaca silinder */}
      <mesh position={[0, 0.48, 0]} castShadow>
        <cylinderGeometry args={[0.72, 0.72, 0.72, 24]} />
        <meshPhysicalMaterial
          color={isDark ? '#3b82f6' : '#bfdbfe'}
          roughness={0.12}
          metalness={0.1}
          transmission={0.35}
          transparent
          opacity={0.85}
        />
      </mesh>
      {/* Kolom arsitektural */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 0.82, 0.48, Math.sin(a) * 0.82]} castShadow>
            <cylinderGeometry args={[0.04, 0.04, 0.76, 12]} />
            <meshStandardMaterial color="#ffffff" roughness={0.4} />
          </mesh>
        )
      })}
      {/* Atap kanopi melengkung */}
      <mesh position={[0, 0.92, 0]} castShadow>
        <coneGeometry args={[1.05, 0.28, 24]} />
        <meshStandardMaterial color="#2563eb" roughness={0.38} metalness={0.18} />
      </mesh>
    </group>
  )
}

function OrganicTree({ x, z, s = 1 }: { x: number; z: number; s?: number }) {
  return (
    <group position={[x, 0.02, z]} scale={s}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.055, 0.4, 10]} />
        <meshStandardMaterial color="#78553a" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.48, 0]} castShadow>
        <dodecahedronGeometry args={[0.26, 1]} />
        <meshStandardMaterial color="#10b981" roughness={0.72} />
      </mesh>
      <mesh position={[0.14, 0.42, 0.08]} castShadow>
        <dodecahedronGeometry args={[0.18, 1]} />
        <meshStandardMaterial color="#059669" roughness={0.72} />
      </mesh>
      <mesh position={[-0.12, 0.56, -0.06]} castShadow>
        <dodecahedronGeometry args={[0.17, 1]} />
        <meshStandardMaterial color="#34d399" roughness={0.72} />
      </mesh>
    </group>
  )
}

function DioramaScene({
  accentColor,
  mode,
  paused,
}: {
  accentColor: string
  mode: 'citizen' | 'admin'
  paused: boolean
}) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const { camera, pointer } = useThree()
  const rootRef = useRef<THREE.Group>(null)
  const beaconRef = useRef<THREE.Group>(null)
  const orbitRef = useRef<THREE.Mesh>(null)
  const carRef = useRef<THREE.Group>(null)

  useEffect(() => {
    if (!rootRef.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        rootRef.current!.scale,
        { x: 0.9, y: 0.72, z: 0.9 },
        { x: 1, y: 1, z: 1, duration: 0.85, ease: 'power3.out' },
      )
      gsap.fromTo(
        rootRef.current!.rotation,
        { y: -0.32 },
        { y: 0.06, duration: 1.05, ease: 'power3.out' },
      )
    })
    return () => ctx.revert()
  }, [mode])

  useFrame(({ clock }, dt) => {
    if (paused) return
    const t = clock.getElapsedTime()

    if (beaconRef.current) {
      beaconRef.current.position.y = 1.65 + Math.sin(t * 2.1) * 0.1
      beaconRef.current.rotation.y = t * 0.7
    }
    if (orbitRef.current) {
      const k = (t % 2.2) / 2.2
      orbitRef.current.scale.setScalar(0.8 + k * 1.5)
      ;(orbitRef.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k)
    }
    if (carRef.current) {
      const span = 2.3
      carRef.current.position.x = ((t * 0.85) % (span * 2)) - span
    }

    const tx = 5.9 + pointer.x * 0.65
    const ty = 4.6 + pointer.y * 0.35
    camera.position.x = THREE.MathUtils.damp(camera.position.x, tx, 4, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, ty, 4, dt)
    camera.lookAt(0, 0.55, 0)
  })

  return (
    <group ref={rootRef}>
      <SculptedTerrain isDark={isDark} />
      <BayWater isDark={isDark} paused={paused} />
      <ArchBridge accentColor={mode === 'admin' ? '#ea580c' : '#2563eb'} isDark={isDark} />
      <CivicPavilion isDark={isDark} />

      {/* Jalan pesisir melintang */}
      <mesh position={[0, 0.03, 0.45]} receiveShadow>
        <boxGeometry args={[8.6, 0.04, 0.65]} />
        <meshStandardMaterial color={isDark ? '#334155' : '#64748b'} roughness={0.8} />
      </mesh>

      {/* Kendaraan operasional di jalan pesisir */}
      <group ref={carRef} position={[0, 0.08, 0.45]}>
        <mesh position={[0, 0.07, 0]} castShadow>
          <boxGeometry args={[0.42, 0.12, 0.22]} />
          <meshStandardMaterial color={mode === 'admin' ? '#f59e0b' : '#ffffff'} roughness={0.35} />
        </mesh>
        <mesh position={[-0.03, 0.15, 0]} castShadow>
          <boxGeometry args={[0.22, 0.09, 0.18]} />
          <meshStandardMaterial color="#2563eb" roughness={0.25} />
        </mesh>
      </group>

      {/* Pepohonan organik */}
      <OrganicTree x={1.65} z={1.45} s={1.05} />
      <OrganicTree x={2.45} z={1.95} s={0.85} />
      <OrganicTree x={-2.95} z={1.25} s={0.95} />
      <OrganicTree x={0.45} z={2.25} s={0.9} />

      {/* Lampu jalan pesisir */}
      {[-2.2, 0.9, 2.6].map((lx, i) => (
        <group key={i} position={[lx, 0.04, 0.88]}>
          <mesh position={[0, 0.38, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.03, 0.76, 10]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <sphereGeometry args={[0.07, 14, 12]} />
            <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={isDark ? 1.5 : 0.65} />
          </mesh>
        </group>
      ))}

      {/* Suar Telemetri Laporan */}
      <group position={[1.45, 0.05, 0.45]}>
        <mesh position={[0, 0.78, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 1.5, 12]} />
          <meshBasicMaterial color={accentColor} transparent opacity={0.5} />
        </mesh>
        <group ref={beaconRef} position={[0, 1.65, 0]}>
          <mesh castShadow>
            <octahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={0.35}
              roughness={0.22}
              metalness={0.2}
            />
          </mesh>
        </group>
        <mesh ref={orbitRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.22, 0.34, 36]} />
          <meshBasicMaterial color={accentColor} transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

function StaticIsoFallback({ accentColor }: { accentColor: string }) {
  return (
    <svg
      viewBox="0 0 280 180"
      width="280"
      height="180"
      role="img"
      aria-label="Ilustrasi arsitektural Jembatan Teluk Palu LOKARA"
      className="h-full w-full"
    >
      <rect width="280" height="180" fill="none" />
      <path d="M0 112 Q140 94 280 112 L280 180 L0 180 Z" fill="#2a9d8f" opacity="0.22" />
      <path d="M40 124 Q140 34 240 124" fill="none" stroke="#0f766e" strokeWidth="6" strokeLinecap="round" />
      <line x1="25" y1="124" x2="255" y2="124" stroke="#334155" strokeWidth="5" strokeLinecap="round" />
      <circle cx="205" cy="72" r="11" fill={accentColor} />
      <circle cx="205" cy="72" r="4.5" fill="#ffffff" />
    </svg>
  )
}

export function CivicBeacon3D({
  accentColor = '#0f766e',
  mode = 'citizen',
  caption,
  className = '',
}: {
  accentColor?: string
  mode?: 'citizen' | 'admin'
  caption?: string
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

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-line border-b-2 bg-[#e8f0fe] shadow-soft dark:border-slate-800 dark:bg-[#0f1c36] ${className}`}
    >
      {gl ? (
        <Canvas
          shadows="soft"
          dpr={[1, 1.75]}
          frameloop={paused ? 'demand' : 'always'}
          camera={{ position: [5.9, 4.6, 5.9], fov: 34 }}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
        >
          <hemisphereLight
            args={[theme === 'dark' ? '#cbd5e1' : '#ffffff', theme === 'dark' ? '#1e293b' : '#b7ded8', 0.95]}
          />
          <directionalLight
            position={[6, 10, 5]}
            intensity={1.15}
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <DioramaScene accentColor={accentColor} mode={mode} paused={paused} />
        </Canvas>
      ) : (
        <StaticIsoFallback accentColor={accentColor} />
      )}

      {gl && !reduceMotion && (
        <button
          type="button"
          onClick={() => setUserPaused((p) => !p)}
          aria-pressed={userPaused}
          aria-label={userPaused ? 'Putar animasi diorama 3D' : 'Jeda animasi diorama 3D'}
          className="absolute top-2.5 right-2.5 inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-white/90 px-2.5 py-1 text-[11px] font-bold text-navy shadow-sm transition-colors hover:border-civic hover:text-civic dark:bg-slate-900/90"
        >
          {userPaused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
          <span>{userPaused ? 'Putar' : 'Jeda'}</span>
        </button>
      )}

      {caption && (
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-lg border border-white/70 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-navy shadow-sm dark:border-slate-700 dark:bg-slate-900/90">
          {caption}
        </div>
      )}
    </div>
  )
}
