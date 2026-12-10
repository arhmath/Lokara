import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import type { Report } from '../../lib/store'
import type { ThemeMode } from '../../lib/theme'
import { BOARD_HALF, BOARD_SIZE, tileGeoBounds, toWorld, toWorldUnclamped } from './geometry'
import {
  PALU_BAY_COAST_COORDS,
  PALU_BRIDGES,
  PALU_BUILDINGS,
  PALU_MAJOR_ROADS,
  PALU_RIVER_COORDS,
  PALU_TREES,
  type OsmBuildingSpec,
} from './paluGeoData'
import { ReportPin3D } from './ReportPin3D'

/**
 * Tekstur dasar Lembah Palu dari Esri World Imagery (citra satelit tanpa API key, CORS *)
 * dengan peta vektor prosedural sebagai fallback instan sebelum tile selesai dimuat.
 */
function useSatelliteGroundTexture(theme: ThemeMode): THREE.CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 1024
    const ctx = canvas.getContext('2d')!

    // Fallback awal: warna tanah lembah + blok kota halus agar tidak blank/hitam
    ctx.fillStyle = theme === 'dark' ? '#1e293b' : '#cbd5c0'
    ctx.fillRect(0, 0, 1024, 1024)
    ctx.strokeStyle = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(71,85,105,0.12)'
    ctx.lineWidth = 1
    for (let i = 0; i <= 1024; i += 32) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, 1024)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, i)
      ctx.lineTo(1024, i)
      ctx.stroke()
    }

    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    return tex
  }, [theme])

  useEffect(() => {
    let active = true
    const canvas = texture.image as HTMLCanvasElement
    const ctx = canvas.getContext('2d')!
    const z = 13
    const txRange = [6823, 6824, 6825]
    const tyRange = [4115, 4116, 4117]

    const toPx = (wx: number, wz: number): [number, number] => [
      ((wx + BOARD_HALF) / BOARD_SIZE) * canvas.width,
      ((wz + BOARD_HALF) / BOARD_SIZE) * canvas.height,
    ]

    for (const tx of txRange) {
      for (const ty of tyRange) {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
          if (!active) return
          const b = tileGeoBounds(z, tx, ty)
          const [wx1, wz1] = toWorldUnclamped(b.latTop, b.lngLeft)
          const [wx2, wz2] = toWorldUnclamped(b.latBottom, b.lngRight)
          const [px1, py1] = toPx(wx1, wz1)
          const [px2, py2] = toPx(wx2, wz2)
          ctx.drawImage(img, px1, py1, px2 - px1, py2 - py1)
          if (theme === 'dark') {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.34)'
            ctx.fillRect(px1, py1, px2 - px1, py2 - py1)
          }
          texture.needsUpdate = true
        }
        // Esri World Imagery: gratis, tanpa API key, urutan URL /{z}/{y}/{x}
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`
      }
    }

    return () => {
      active = false
      texture.dispose()
    }
  }, [texture, theme])

  return texture
}

/** Tekstur fasad jendela & beton bangunan agar tidak berupa balok polos. */
function createFacadeTexture(baseHex: string, isDark: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')!

  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, 256, 256)

  // Garis lantai horizontal
  ctx.fillStyle = isDark ? 'rgba(15,23,42,0.45)' : 'rgba(100,116,139,0.22)'
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 4)
  }

  // Kisi jendela bertingkat
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      const lit = isDark && (row * 7 + col * 3) % 5 !== 0
      ctx.fillStyle = lit
        ? '#fde68a'
        : isDark
          ? '#1e3a5f'
          : '#60a5fa'
      ctx.fillRect(14 + col * 40, 8 + row * 32, 24, 18)
      ctx.strokeStyle = isDark ? '#0f172a' : '#e2e8f0'
      ctx.lineWidth = 1.5
      ctx.strokeRect(14 + col * 40, 8 + row * 32, 24, 18)
    }
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Tekstur atap genteng / seng bergelombang. */
function createRoofTexture(baseHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')!
  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, 128, 128)
  ctx.fillStyle = 'rgba(0,0,0,0.16)'
  for (let x = 0; x < 128; x += 8) {
    ctx.fillRect(x, 0, 3, 128)
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(0, y, 128, 2)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 2)
  return tex
}

/** Tekstur aspal jalan dengan marka putus-putus. */
function createRoadTexture(isDark: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = isDark ? '#1e293b' : '#334155'
  ctx.fillRect(0, 0, 128, 256)

  // Butiran aspal halus
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)'
    ctx.fillRect((i * 37) % 128, (i * 53) % 256, 2, 2)
  }

  // Garis tepi & marka tengah putus-putus
  ctx.fillStyle = 'rgba(248,250,252,0.55)'
  ctx.fillRect(8, 0, 4, 256)
  ctx.fillRect(116, 0, 4, 256)
  ctx.fillStyle = '#fbbf24'
  for (let y = 8; y < 256; y += 36) {
    ctx.fillRect(62, y, 4, 20)
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

function TerrainBase({ theme }: { theme: ThemeMode }) {
  const groundTex = useSatelliteGroundTexture(theme)

  const terrainGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(BOARD_SIZE, BOARD_SIZE, 56, 56)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const westSlope = x < -4.2 ? Math.pow((-4.2 - x) / 2.6, 1.5) * 0.72 : 0
      const eastSlope = x > 4.2 ? Math.pow((x - 4.2) / 2.6, 1.5) * 0.65 : 0
      const bayDip = z < -2.35 ? -0.08 * Math.min(1, (-2.35 - z) / 1.4) : 0
      pos.setY(i, Math.max(-0.08, westSlope + eastSlope + bayDip))
    }
    g.computeVertexNormals()
    return g
  }, [])

  return (
    <group>
      <mesh position={[0, -0.26, 0]} receiveShadow>
        <boxGeometry args={[BOARD_SIZE, 0.44, BOARD_SIZE]} />
        <meshStandardMaterial color={theme === 'dark' ? '#0f172a' : '#cbd5e1'} roughness={0.85} />
      </mesh>
      <mesh geometry={terrainGeo} position={[0, 0.005, 0]} receiveShadow>
        <meshStandardMaterial map={groundTex} roughness={0.9} metalness={0.04} />
      </mesh>
    </group>
  )
}

function WaterLayer({ theme, paused }: { theme: ThemeMode; paused: boolean }) {
  const bayRef = useRef<THREE.Mesh>(null)
  const riverRef = useRef<THREE.Mesh>(null)

  const { bayGeo, riverGeo } = useMemo(() => {
    const coastPts = PALU_BAY_COAST_COORDS.map(([lat, lng]) => toWorldUnclamped(lat, lng))
    const bayShape = new THREE.Shape()
    bayShape.moveTo(-BOARD_HALF, BOARD_HALF)
    for (const [wx, wz] of coastPts) {
      bayShape.lineTo(THREE.MathUtils.clamp(wx, -BOARD_HALF, BOARD_HALF), -wz)
    }
    bayShape.lineTo(BOARD_HALF, BOARD_HALF)
    bayShape.closePath()
    const bGeo = new THREE.ShapeGeometry(bayShape)
    bGeo.rotateX(-Math.PI / 2)

    const riverPts = PALU_RIVER_COORDS.map(([lat, lng]) => {
      const [wx, wz] = toWorldUnclamped(lat, lng)
      return new THREE.Vector3(wx, 0.022, wz)
    })
    const riverCurve = new THREE.CatmullRomCurve3(riverPts)
    const rGeo = new THREE.TubeGeometry(riverCurve, 44, 0.22, 8, false)
    rGeo.scale(1, 0.12, 1)

    return { bayGeo: bGeo, riverGeo: rGeo }
  }, [])

  useFrame(({ clock }) => {
    if (paused) return
    const t = clock.getElapsedTime()
    const wave = Math.sin(t * 1.45) * 0.005
    if (bayRef.current) bayRef.current.position.y = 0.015 + wave
    if (riverRef.current) riverRef.current.position.y = 0.02 + wave * 0.6
  })

  return (
    <group>
      <mesh ref={bayRef} geometry={bayGeo} position={[0, 0.015, 0]} receiveShadow>
        <meshPhysicalMaterial
          color={theme === 'dark' ? '#1e40af' : '#0284c7'}
          roughness={0.14}
          metalness={0.22}
          clearcoat={0.8}
          clearcoatRoughness={0.1}
          transparent
          opacity={0.76}
        />
      </mesh>
      <mesh ref={riverRef} geometry={riverGeo} position={[0, 0.02, 0]} receiveShadow>
        <meshPhysicalMaterial
          color={theme === 'dark' ? '#2563eb' : '#0ea5e9'}
          roughness={0.16}
          metalness={0.18}
          clearcoat={0.7}
          transparent
          opacity={0.82}
        />
      </mesh>
    </group>
  )
}

function RoadNetwork({ theme }: { theme: ThemeMode }) {
  const roadTex = useMemo(() => createRoadTexture(theme === 'dark'), [theme])
  useEffect(() => () => roadTex.dispose(), [roadTex])

  const segments = useMemo(() => {
    const list: { x: number; z: number; len: number; angle: number; width: number }[] = []
    for (const road of PALU_MAJOR_ROADS) {
      for (let i = 0; i < road.coords.length - 1; i++) {
        const [lat1, lng1] = road.coords[i]
        const [lat2, lng2] = road.coords[i + 1]
        const [x1, z1] = toWorldUnclamped(lat1, lng1)
        const [x2, z2] = toWorldUnclamped(lat2, lng2)
        const dx = x2 - x1
        const dz = z2 - z1
        const len = Math.hypot(dx, dz)
        if (len < 0.05) continue
        list.push({
          x: (x1 + x2) / 2,
          z: (z1 + z2) / 2,
          len: len + 0.04,
          angle: Math.atan2(dx, dz),
          width: road.width,
        })
      }
    }
    return list
  }, [])

  return (
    <group>
      {segments.map((seg, idx) => (
        <mesh key={idx} position={[seg.x, 0.026, seg.z]} rotation={[0, seg.angle, 0]} receiveShadow>
          <boxGeometry args={[seg.width, 0.018, seg.len]} />
          <meshStandardMaterial map={roadTex} roughness={0.82} />
        </mesh>
      ))}
    </group>
  )
}

function TrafficVehicles({ paused }: { paused: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([])

  const routes = useMemo(
    () =>
      [0, 1, 2, 3].map((idx) => {
        const road = PALU_MAJOR_ROADS[idx % PALU_MAJOR_ROADS.length]
        const pts = road.coords.map(([lat, lng]) => {
          const [wx, wz] = toWorldUnclamped(lat, lng)
          return new THREE.Vector3(wx, 0.055, wz)
        })
        return {
          curve: new THREE.CatmullRomCurve3(pts),
          speed: 0.032 + idx * 0.008,
          offset: idx * 0.27,
          color: idx % 2 === 0 ? '#f59e0b' : '#38bdf8',
        }
      }),
    [],
  )

  useFrame(({ clock }) => {
    if (paused) return
    const t = clock.getElapsedTime()
    routes.forEach((r, idx) => {
      const mesh = refs.current[idx]
      if (!mesh) return
      const u = (t * r.speed + r.offset) % 1
      const pos = r.curve.getPointAt(u)
      const tan = r.curve.getTangentAt(u)
      mesh.position.copy(pos)
      mesh.rotation.y = Math.atan2(tan.x, tan.z)
    })
  })

  return (
    <group>
      {routes.map((r, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            refs.current[idx] = el
          }}
          castShadow
        >
          <boxGeometry args={[0.06, 0.038, 0.11]} />
          <meshStandardMaterial color={r.color} emissive={r.color} emissiveIntensity={0.45} roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

function ArchitecturalBuilding({
  b,
  isDark,
  facadeTex,
  roofTex,
}: {
  b: OsmBuildingSpec
  isDark: boolean
  facadeTex: THREE.CanvasTexture
  roofTex: THREE.CanvasTexture
}) {
  const [x, z] = useMemo(() => toWorld(b.lat, b.lng), [b.lat, b.lng])

  return (
    <group position={[x, 0.01, z]} rotation={[0, b.rot ?? 0, 0]}>
      {/* Podium lantai dasar */}
      <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w * 1.06, 0.09, b.d * 1.06]} />
        <meshStandardMaterial color={isDark ? '#334155' : '#94a3b8'} roughness={0.85} />
      </mesh>
      {/* Badan bangunan bertekstur jendela */}
      <mesh position={[0, 0.09 + b.h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w, b.h, b.d]} />
        <meshStandardMaterial
          map={facadeTex}
          color={isDark ? '#cbd5e1' : b.body}
          roughness={0.55}
          metalness={0.08}
        />
      </mesh>
      {/* Atap limas bertekstur untuk landmark / gedung rendah, atau mahkota bertingkat */}
      {b.landmark || b.h < 0.78 ? (
        <mesh position={[0, 0.09 + b.h + 0.11, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[Math.max(b.w, b.d) * 0.74, 0.22, 4]} />
          <meshStandardMaterial map={roofTex} color={b.roof} roughness={0.5} metalness={0.12} />
        </mesh>
      ) : (
        <group position={[0, 0.09 + b.h, 0]}>
          <mesh position={[0, 0.03, 0]} castShadow>
            <boxGeometry args={[b.w * 0.88, 0.06, b.d * 0.88]} />
            <meshStandardMaterial map={roofTex} color={b.roof} roughness={0.45} />
          </mesh>
          <mesh position={[b.w * 0.16, 0.085, -b.d * 0.12]} castShadow>
            <boxGeometry args={[b.w * 0.26, 0.05, b.d * 0.26]} />
            <meshStandardMaterial color={isDark ? '#64748b' : '#cbd5e1'} roughness={0.6} />
          </mesh>
        </group>
      )}
    </group>
  )
}

function PaluBridges() {
  const { archGeo, cables } = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.62, 0.12, 0),
      new THREE.Vector3(0, 0.52, 0),
      new THREE.Vector3(0.62, 0.12, 0),
    )
    const arch = new THREE.TubeGeometry(curve, 24, 0.022, 8, false)
    const cab: { x: number; h: number }[] = []
    for (let i = -3; i <= 3; i++) {
      const t = (i + 4) / 8
      const pt = curve.getPoint(t)
      cab.push({ x: pt.x, h: Math.max(0.05, pt.y - 0.12) })
    }
    return { archGeo: arch, cables: cab }
  }, [])

  return (
    <group>
      {PALU_BRIDGES.map((br, idx) => {
        const [bx, bz] = toWorld(br.lat, br.lng)
        return (
          <group key={idx} position={[bx, 0.03, bz]} rotation={[0, br.rot, 0]}>
            <mesh position={[0, 0.08, 0]} castShadow>
              <boxGeometry args={[1.3, 0.05, 0.3]} />
              <meshStandardMaterial color="#475569" roughness={0.65} />
            </mesh>
            {br.arch &&
              [-0.12, 0.12].map((zOff, j) => (
                <group key={j} position={[0, 0, zOff]}>
                  <mesh geometry={archGeo} castShadow>
                    <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.2} />
                  </mesh>
                  {cables.map((c, k) => (
                    <mesh key={k} position={[c.x, 0.1 + c.h / 2, 0]}>
                      <cylinderGeometry args={[0.006, 0.006, c.h, 6]} />
                      <meshStandardMaterial color="#f8fafc" />
                    </mesh>
                  ))}
                </group>
              ))}
          </group>
        )
      })}
    </group>
  )
}

export function PaluCityMesh({
  reports,
  selectedId,
  onSelect,
  theme = 'light',
  paused = false,
}: {
  reports: Report[]
  selectedId: string | null
  onSelect: (r: Report) => void
  theme?: ThemeMode
  paused?: boolean
}) {
  const cityRef = useRef<THREE.Group>(null)
  const isDark = theme === 'dark'

  const facadeTex = useMemo(() => createFacadeTexture(isDark ? '#334155' : '#e2e8f0', isDark), [isDark])
  const roofTex = useMemo(() => createRoofTexture('#ffffff'), [])

  useEffect(() => {
    return () => {
      facadeTex.dispose()
    }
  }, [facadeTex])

  useEffect(() => {
    return () => {
      roofTex.dispose()
    }
  }, [roofTex])

  useEffect(() => {
    if (!cityRef.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.fromTo(
      cityRef.current.scale,
      { y: 0.78 },
      { y: 1, duration: 0.85, ease: 'power3.out' },
    )
  }, [])

  return (
    <group ref={cityRef}>
      <TerrainBase theme={theme} />
      <WaterLayer theme={theme} paused={paused} />
      <RoadNetwork theme={theme} />
      <PaluBridges />
      <TrafficVehicles paused={paused} />

      {/* Pepohonan hijau di taman & bantaran sungai */}
      {PALU_TREES.map(([lat, lng, s], i) => {
        const [tx, tz] = toWorld(lat, lng)
        return (
          <group key={i} position={[tx, 0.02, tz]} scale={s}>
            <mesh position={[0, 0.1, 0]} castShadow>
              <cylinderGeometry args={[0.028, 0.036, 0.2, 10]} />
              <meshStandardMaterial color="#785333" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.28, 0]} castShadow>
              <dodecahedronGeometry args={[0.15, 1]} />
              <meshStandardMaterial color="#16a34a" roughness={0.75} />
            </mesh>
            <mesh position={[0.08, 0.24, 0.04]} castShadow>
              <dodecahedronGeometry args={[0.1, 1]} />
              <meshStandardMaterial color="#15803d" roughness={0.75} />
            </mesh>
          </group>
        )
      })}

      {/* Bangunan bertekstur Kota Palu */}
      {PALU_BUILDINGS.map((b, i) => (
        <ArchitecturalBuilding
          key={i}
          b={b}
          isDark={isDark}
          facadeTex={facadeTex}
          roofTex={roofTex}
        />
      ))}

      {/* Pin laporan warga */}
      {reports
        .filter((r) => r.lat != null && r.lng != null)
        .map((r) => (
          <ReportPin3D key={r.id} report={r} active={r.id === selectedId} onSelect={onSelect} />
        ))}
    </group>
  )
}
