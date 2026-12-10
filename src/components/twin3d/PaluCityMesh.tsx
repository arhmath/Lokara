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
 * Membuat CanvasTexture dasar Lembah Palu dari tile OpenStreetMap (CartoDB Voyager / Dark)
 * yang dipetakan tepat ke koordinat `toWorldUnclamped` sehingga jalan dan pin laporan sinkron.
 */
function useOsmGroundTexture(theme: ThemeMode): THREE.CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 1024
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = theme === 'dark' ? '#16233b' : '#dce8e5'
    ctx.fillRect(0, 0, 1024, 1024)

    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }, [theme])

  useEffect(() => {
    let active = true
    const canvas = texture.image as HTMLCanvasElement
    const ctx = canvas.getContext('2d')!
    const z = 13
    // Tile grid z=13 yang mencakup wilayah Kota Palu (lng ~119.82..119.92, lat ~-0.95..-0.83)
    const txRange = [6823, 6824, 6825]
    const tyRange = [4115, 4116, 4117]
    const style = theme === 'dark' ? 'dark_all' : 'rastertiles/voyager'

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
          texture.needsUpdate = true
        }
        img.src = `https://basemaps.cartocdn.com/${style}/${z}/${tx}/${ty}.png`
      }
    }

    return () => {
      active = false
      texture.dispose()
    }
  }, [texture, theme])

  return texture
}

function TerrainBase({ theme }: { theme: ThemeMode }) {
  const groundTex = useOsmGroundTexture(theme)

  const terrainGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(BOARD_SIZE, BOARD_SIZE, 56, 56)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      // Lembah Palu datar di tengah; naik perlahan ke perbukitan Gawalise (barat) & Mantikulore (timur)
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
      {/* Alas tebal papan maket */}
      <mesh position={[0, -0.26, 0]} receiveShadow>
        <boxGeometry args={[BOARD_SIZE, 0.44, BOARD_SIZE]} />
        <meshStandardMaterial color={theme === 'dark' ? '#0f172a' : '#cbd5e1'} roughness={0.85} />
      </mesh>
      {/* Permukaan peta OSM + kontur lembah */}
      <mesh geometry={terrainGeo} position={[0, 0.005, 0]} receiveShadow>
        <meshStandardMaterial map={groundTex} roughness={0.88} metalness={0.04} />
      </mesh>
    </group>
  )
}

function WaterLayer({ theme, paused }: { theme: ThemeMode; paused: boolean }) {
  const bayRef = useRef<THREE.Mesh>(null)
  const riverRef = useRef<THREE.Mesh>(null)

  const { bayGeo, riverGeo } = useMemo(() => {
    // 1. Poligon Teluk Palu dari garis pantai OSM sampai batas utara papan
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

    // 2. Sungai Palu mengikuti alur sungai OSM
    const riverPts = PALU_RIVER_COORDS.map(([lat, lng]) => {
      const [wx, wz] = toWorldUnclamped(lat, lng)
      return new THREE.Vector3(wx, 0.022, wz)
    })
    const riverCurve = new THREE.CatmullRomCurve3(riverPts)
    const rGeo = new THREE.TubeGeometry(riverCurve, 44, 0.24, 8, false)
    rGeo.scale(1, 0.12, 1)

    return { bayGeo: bGeo, riverGeo: rGeo }
  }, [])

  useFrame(({ clock }) => {
    if (paused) return
    const t = clock.getElapsedTime()
    const wave = Math.sin(t * 1.45) * 0.006
    if (bayRef.current) bayRef.current.position.y = 0.015 + wave
    if (riverRef.current) riverRef.current.position.y = 0.02 + wave * 0.6
  })

  return (
    <group>
      <mesh ref={bayRef} geometry={bayGeo} position={[0, 0.015, 0]} receiveShadow>
        <meshPhysicalMaterial
          color={theme === 'dark' ? '#1d4ed8' : '#3b82f6'}
          roughness={0.14}
          metalness={0.22}
          clearcoat={0.75}
          clearcoatRoughness={0.12}
          transparent
          opacity={0.86}
        />
      </mesh>
      <mesh ref={riverRef} geometry={riverGeo} position={[0, 0.02, 0]} receiveShadow>
        <meshPhysicalMaterial
          color={theme === 'dark' ? '#2563eb' : '#60a5fa'}
          roughness={0.16}
          metalness={0.18}
          clearcoat={0.65}
          transparent
          opacity={0.88}
        />
      </mesh>
    </group>
  )
}

function RoadNetwork({ theme }: { theme: ThemeMode }) {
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
        <group key={idx} position={[seg.x, 0.028, seg.z]} rotation={[0, seg.angle, 0]}>
          <mesh receiveShadow>
            <boxGeometry args={[seg.width, 0.024, seg.len]} />
            <meshStandardMaterial color={theme === 'dark' ? '#1e293b' : '#334155'} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.014, 0]}>
            <boxGeometry args={[0.018, 0.004, seg.len * 0.88]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
        </group>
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
          return new THREE.Vector3(wx, 0.065, wz)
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
          <boxGeometry args={[0.07, 0.045, 0.13]} />
          <meshStandardMaterial color={r.color} emissive={r.color} emissiveIntensity={0.45} roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

function ArchitecturalBuilding({ b, isDark }: { b: OsmBuildingSpec; isDark: boolean }) {
  const [x, z] = useMemo(() => toWorld(b.lat, b.lng), [b.lat, b.lng])
  return (
    <group position={[x, 0.01, z]} rotation={[0, b.rot ?? 0, 0]}>
      {/* Podium lantai dasar */}
      <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w * 1.08, 0.14, b.d * 1.08]} />
        <meshStandardMaterial color={isDark ? '#334155' : '#cbd5e1'} roughness={0.75} />
      </mesh>
      {/* Badan bangunan utama */}
      <mesh position={[0, 0.14 + b.h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w, b.h, b.d]} />
        <meshStandardMaterial color={isDark ? '#475569' : b.body} roughness={0.55} />
      </mesh>
      {/* Fasad kaca bertingkat */}
      <mesh position={[0, 0.14 + b.h * 0.54, 0]}>
        <boxGeometry args={[b.w * 1.02, b.h * 0.58, b.d * 0.82]} />
        <meshPhysicalMaterial
          color={b.glass}
          emissive={isDark ? '#38bdf8' : '#000000'}
          emissiveIntensity={isDark ? 0.22 : 0}
          roughness={0.18}
          metalness={0.12}
          transparent
          opacity={0.88}
        />
      </mesh>
      {/* Mahkota atap */}
      <mesh position={[0, 0.14 + b.h + 0.04, 0]} castShadow>
        <boxGeometry args={[b.w * 0.72, 0.08, b.d * 0.72]} />
        <meshStandardMaterial color={b.roof} roughness={0.35} metalness={0.15} />
      </mesh>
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
            <mesh position={[0, 0.1, 0]} castShadow>
              <boxGeometry args={[1.3, 0.06, 0.34]} />
              <meshStandardMaterial color="#475569" roughness={0.65} />
            </mesh>
            {br.arch &&
              [-0.14, 0.14].map((zOff, j) => (
                <group key={j} position={[0, 0, zOff]}>
                  <mesh geometry={archGeo} castShadow>
                    <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.2} />
                  </mesh>
                  {cables.map((c, k) => (
                    <mesh key={k} position={[c.x, 0.11 + c.h / 2, 0]}>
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
            <mesh position={[0, 0.12, 0]} castShadow>
              <cylinderGeometry args={[0.032, 0.04, 0.24, 10]} />
              <meshStandardMaterial color="#855f3c" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.34, 0]} castShadow>
              <dodecahedronGeometry args={[0.18, 1]} />
              <meshStandardMaterial color="#10b981" roughness={0.7} />
            </mesh>
            <mesh position={[0.09, 0.29, 0.04]} castShadow>
              <dodecahedronGeometry args={[0.12, 1]} />
              <meshStandardMaterial color="#059669" roughness={0.7} />
            </mesh>
          </group>
        )
      })}

      {/* Bangunan arsitektural Kota Palu */}
      {PALU_BUILDINGS.map((b, i) => (
        <ArchitecturalBuilding key={i} b={b} isDark={theme === 'dark'} />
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
