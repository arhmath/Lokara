import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import type { Report } from '../../lib/store'
import type { ThemeMode } from '../../lib/theme'
import {
  BOARD_SIZE,
  riverCenterXAt,
  toWorld,
  toWorldUnclamped,
  valleyElevationAt,
} from './geometry'
import {
  PALU_BUILDINGS,
  PALU_MAJOR_ROADS,
  PALU_TREES,
  type PlayfulBuildingSpec,
} from './paluGeoData'
import { ReportPin3D } from './ReportPin3D'

/** Prisma segitiga untuk atap pelana (gable roof) dengan tritisan rapi. */
function useGableRoofGeometry() {
  return useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-0.5, 0)
    shape.lineTo(0.5, 0)
    shape.lineTo(0, 0.5)
    shape.closePath()
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false })
    geo.translate(0, 0, -0.5)
    geo.computeVertexNormals()
    return geo
  }, [])
}

/** Kontur Lembah Palu berwarna vertex halus: pantai pasir, lembah pastel, taman, dan pegunungan Gawalise-Timur. */
function SculptedPaluTerrain({ isDark }: { isDark: boolean }) {
  const terrainGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(BOARD_SIZE, BOARD_SIZE, 104, 104)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const colors = new Float32Array(pos.count * 3)

    const cSeabed = new THREE.Color(isDark ? '#0f294a' : '#7dd3fc')
    const cSand = new THREE.Color(isDark ? '#475569' : '#f6e2b3')
    const cValley = new THREE.Color(isDark ? '#1e293b' : '#d9f0df')
    const cPlaza = new THREE.Color(isDark ? '#273549' : '#eef3fb')
    const cPark = new THREE.Color(isDark ? '#164e35' : '#a7e8bd')
    const cHillLow = new THREE.Color(isDark ? '#1c3d38' : '#7fd49e')
    const cHillHigh = new THREE.Color(isDark ? '#2d5a52' : '#4cae78')
    const cPeak = new THREE.Color(isDark ? '#3f6f66' : '#9be3b5')
    const tmp = new THREE.Color()

    const [vatX, vatZ] = toWorld(-0.8992, 119.885)

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const y = valleyElevationAt(x, z)
      pos.setY(i, y)

      if (y < -0.03) {
        tmp.copy(cSeabed)
      } else if (y < 0.032) {
        const t = (y + 0.03) / 0.062
        tmp.copy(cSeabed).lerp(cSand, Math.min(1, t * 1.3))
      } else if (y < 0.12) {
        const t = (y - 0.032) / 0.088
        tmp.copy(cSand).lerp(cValley, Math.min(1, t * 1.8))

        // Zona perkotaan di sekitar pusat lembah diberi rona plaza pastel lembut
        const cityDist = Math.hypot(x * 0.72, (z - 0.6) * 0.55)
        if (cityDist < 2.6 && Math.abs(x - riverCenterXAt(z)) > 0.52) {
          tmp.lerp(cPlaza, (1 - cityDist / 2.6) * 0.65)
        }
        // Rumput hijau Taman Vatulemo
        const vatDist = Math.hypot(x - vatX, z - vatZ)
        if (vatDist < 0.95) {
          tmp.lerp(cPark, (1 - vatDist / 0.95) * 0.85)
        }
      } else if (y < 0.95) {
        const t = (y - 0.12) / 0.83
        tmp.copy(cValley).lerp(cHillLow, Math.min(1, t * 1.4)).lerp(cHillHigh, t * 0.75)
      } else {
        const t = Math.min(1, (y - 0.95) / 0.95)
        tmp.copy(cHillHigh).lerp(cPeak, t * 0.65)
      }

      colors[i * 3] = tmp.r
      colors[i * 3 + 1] = tmp.g
      colors[i * 3 + 2] = tmp.b
    }

    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.computeVertexNormals()
    return g
  }, [isDark])

  return (
    <group>
      {/* Meja podium maket arsitektur */}
      <mesh position={[0, -0.34, 0]} receiveShadow>
        <boxGeometry args={[BOARD_SIZE + 0.36, 0.36, BOARD_SIZE + 0.36]} />
        <meshStandardMaterial color={isDark ? '#0f172a' : '#bfd2ec'} roughness={0.78} />
      </mesh>
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[BOARD_SIZE + 0.08, 0.08, BOARD_SIZE + 0.08]} />
        <meshStandardMaterial color={isDark ? '#1e293b' : '#e2ecf9'} roughness={0.7} />
      </mesh>
      {/* Kontur tanah Lembah Palu */}
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.86} metalness={0.02} />
      </mesh>
    </group>
  )
}

/** Perairan Teluk Palu & Sungai Palu transparan berkilau + perahu layar kecil. */
function WaterAndBoats({ isDark, paused }: { isDark: boolean; paused: boolean }) {
  const waterRef = useRef<THREE.Mesh>(null)
  const boat1Ref = useRef<THREE.Group>(null)
  const boat2Ref = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    if (paused) return
    const t = clock.getElapsedTime()
    if (waterRef.current) {
      waterRef.current.position.y = -0.014 + Math.sin(t * 1.4) * 0.004
    }
    if (boat1Ref.current) {
      boat1Ref.current.position.y = -0.005 + Math.sin(t * 2.1) * 0.012
      boat1Ref.current.rotation.z = Math.sin(t * 1.7) * 0.05
      boat1Ref.current.position.x = -1.2 + Math.sin(t * 0.25) * 0.45
    }
    if (boat2Ref.current) {
      boat2Ref.current.position.y = -0.005 + Math.cos(t * 1.9) * 0.012
      boat2Ref.current.rotation.z = Math.cos(t * 1.5) * 0.05
      boat2Ref.current.position.z = -4.3 + Math.cos(t * 0.22) * 0.35
    }
  })

  return (
    <group>
      <mesh ref={waterRef} position={[0, -0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[BOARD_SIZE - 0.04, BOARD_SIZE - 0.04]} />
        <meshPhysicalMaterial
          color={isDark ? '#1d4ed8' : '#38bdf8'}
          roughness={0.12}
          metalness={0.15}
          clearcoat={0.85}
          clearcoatRoughness={0.1}
          transparent
          opacity={0.82}
        />
      </mesh>

      {/* Perahu layar playful di Teluk Palu */}
      <group ref={boat1Ref} position={[-1.2, -0.005, -3.7]} rotation={[0, 0.4, 0]}>
        <mesh position={[0, 0.03, 0]} castShadow>
          <boxGeometry args={[0.14, 0.05, 0.32]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.16, 0]} castShadow>
          <coneGeometry args={[0.1, 0.22, 3]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.45} />
        </mesh>
      </group>

      <group ref={boat2Ref} position={[0.85, -0.005, -4.3]} rotation={[0, -0.65, 0]}>
        <mesh position={[0, 0.03, 0]} castShadow>
          <boxGeometry args={[0.13, 0.048, 0.28]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.15, 0]} castShadow>
          <coneGeometry args={[0.09, 0.2, 3]} />
          <meshStandardMaterial color="#ef4444" roughness={0.45} />
        </mesh>
      </group>
    </group>
  )
}

/** Jaringan jalan utama Kota Palu mengikuti permukaan lembah & melintasi jembatan sungai. */
function PlayfulRoadNetwork({ isDark }: { isDark: boolean }) {
  const segments = useMemo(() => {
    const out: { x: number; y: number; z: number; len: number; angle: number; width: number }[] = []
    for (const road of PALU_MAJOR_ROADS) {
      const pts = road.coords.map(([lat, lng]) => {
        const [wx, wz] = toWorldUnclamped(lat, lng)
        const wy = Math.max(0.056, valleyElevationAt(wx, wz) + 0.012)
        return new THREE.Vector3(wx, wy, wz)
      })
      const curve = new THREE.CatmullRomCurve3(pts)
      const steps = 34
      const sampled = curve.getPoints(steps)
      for (let i = 0; i < sampled.length - 1; i++) {
        const p1 = sampled[i]
        const p2 = sampled[i + 1]
        const dx = p2.x - p1.x
        const dz = p2.z - p1.z
        const len = Math.hypot(dx, dz)
        if (len < 0.02) continue
        out.push({
          x: (p1.x + p2.x) / 2,
          y: (p1.y + p2.y) / 2,
          z: (p1.z + p2.z) / 2,
          len: len + 0.035,
          angle: Math.atan2(dx, dz),
          width: road.width,
        })
      }
    }
    return out
  }, [])

  return (
    <group>
      {segments.map((s, idx) => (
        <group key={idx} position={[s.x, s.y, s.z]} rotation={[0, s.angle, 0]}>
          <mesh receiveShadow>
            <boxGeometry args={[s.width, 0.018, s.len]} />
            <meshStandardMaterial color={isDark ? '#334155' : '#8da2c4'} roughness={0.75} />
          </mesh>
          {idx % 2 === 0 && (
            <mesh position={[0, 0.011, 0]}>
              <boxGeometry args={[0.022, 0.004, s.len * 0.58]} />
              <meshStandardMaterial color="#ffffff" roughness={0.5} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  )
}

/** Mobil miniatur 3D (bodi + kabin) yang melaju halus di koridor utama Kota Palu. */
function PlayfulTraffic({ paused }: { paused: boolean }) {
  const carRefs = useRef<(THREE.Group | null)[]>([])

  const routes = useMemo(
    () =>
      [0, 1, 2, 3].map((idx) => {
        const road = PALU_MAJOR_ROADS[idx % PALU_MAJOR_ROADS.length]
        const pts = road.coords.map(([lat, lng]) => {
          const [wx, wz] = toWorldUnclamped(lat, lng)
          const wy = Math.max(0.068, valleyElevationAt(wx, wz) + 0.024)
          return new THREE.Vector3(wx, wy, wz)
        })
        const colors = ['#f59e0b', '#2563eb', '#10b981', '#ea580c']
        return {
          curve: new THREE.CatmullRomCurve3(pts),
          speed: 0.026 + idx * 0.005,
          offset: idx * 0.24,
          color: colors[idx % colors.length],
        }
      }),
    [],
  )

  useFrame(({ clock }) => {
    if (paused) return
    const t = clock.getElapsedTime()
    routes.forEach((r, idx) => {
      const g = carRefs.current[idx]
      if (!g) return
      const u = (t * r.speed + r.offset) % 1
      const pos = r.curve.getPointAt(u)
      const tan = r.curve.getTangentAt(u)
      g.position.copy(pos)
      g.rotation.y = Math.atan2(tan.x, tan.z)
    })
  })

  return (
    <group>
      {routes.map((r, idx) => (
        <group
          key={idx}
          ref={(el) => {
            carRefs.current[idx] = el
          }}
        >
          <mesh position={[0, 0.025, 0]} castShadow>
            <boxGeometry args={[0.09, 0.04, 0.16]} />
            <meshStandardMaterial color={r.color} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.055, -0.01]} castShadow>
            <boxGeometry args={[0.074, 0.032, 0.09]} />
            <meshStandardMaterial color="#ffffff" roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Landmark ikonik Kota Palu: Jembatan Palu IV, Jembatan Lalove, Balai Kota Vatulemo, Masjid Pesisir Talise, Tugu Perdamaian, RSUD & Kampus. */
function PaluLandmarks({ isDark, gableGeo }: { isDark: boolean; gableGeo: THREE.ExtrudeGeometry }) {
  const { archGeo, cables } = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.56, 0.08, 0),
      new THREE.Vector3(0, 0.48, 0),
      new THREE.Vector3(0.56, 0.08, 0),
    )
    const arch = new THREE.TubeGeometry(curve, 24, 0.024, 10, false)
    const cab: { x: number; h: number }[] = []
    for (let i = -3; i <= 3; i++) {
      const t = (i + 4) / 8
      const pt = curve.getPoint(t)
      cab.push({ x: pt.x, h: Math.max(0.05, pt.y - 0.08) })
    }
    return { archGeo: arch, cables: cab }
  }, [])

  // Posisi landmark utama
  const bridgeMouthZ = -1.95
  const bridgeMouthX = riverCenterXAt(bridgeMouthZ)
  const bridgeMidZ = 0.45
  const bridgeMidX = riverCenterXAt(bridgeMidZ)
  const bridgeSouthZ = 2.2
  const bridgeSouthX = riverCenterXAt(bridgeSouthZ)

  const [vatX, vatZ] = toWorld(-0.8992, 119.885)
  const vatY = valleyElevationAt(vatX, vatZ)

  const [talX, talZ] = toWorld(-0.8832, 119.8695)

  const peaceX = 4.35
  const peaceZ = -1.1
  const peaceY = valleyElevationAt(peaceX, peaceZ)

  const [untadX, untadZ] = toWorld(-0.878, 119.8945)
  const untadY = valleyElevationAt(untadX, untadZ)

  const [rsX, rsZ] = toWorld(-0.8935, 119.8515)
  const rsY = valleyElevationAt(rsX, rsZ)

  return (
    <group>
      {/* 1. Jembatan Lengkung Kuning Teluk Palu (Ponulele) */}
      <group position={[bridgeMouthX, 0.02, bridgeMouthZ]}>
        <mesh position={[-0.48, -0.06, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.065, 0.22, 12]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        <mesh position={[0.48, -0.06, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.065, 0.22, 12]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.28, 0.045, 0.28]} />
          <meshStandardMaterial color={isDark ? '#475569' : '#64748b'} roughness={0.6} />
        </mesh>
        {[-0.12, 0.12].map((zOff, idx) => (
          <group key={idx} position={[0, 0, zOff]}>
            <mesh geometry={archGeo} castShadow>
              <meshStandardMaterial color="#f59e0b" roughness={0.32} metalness={0.18} />
            </mesh>
            {cables.map((c, j) => (
              <mesh key={j} position={[c.x, 0.08 + c.h / 2, 0]}>
                <cylinderGeometry args={[0.006, 0.006, c.h, 6]} />
                <meshStandardMaterial color="#ffffff" />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* 2. Jembatan Tengah (Sudirman) & Jembatan Lalove (Selatan) */}
      <group position={[bridgeMidX, 0.055, bridgeMidZ]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.1, 0.04, 0.26]} />
          <meshStandardMaterial color={isDark ? '#475569' : '#94a3b8'} />
        </mesh>
        {[-0.11, 0.11].map((zOff, i) => (
          <mesh key={i} position={[0, 0.045, zOff]} castShadow>
            <boxGeometry args={[1.06, 0.045, 0.025]} />
            <meshStandardMaterial color="#2563eb" />
          </mesh>
        ))}
      </group>

      <group position={[bridgeSouthX, 0.055, bridgeSouthZ]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.08, 0.04, 0.24]} />
          <meshStandardMaterial color={isDark ? '#475569' : '#94a3b8'} />
        </mesh>
        {[-0.1, 0.1].map((zOff, i) => (
          <mesh key={i} position={[0, 0.05, zOff]} castShadow>
            <boxGeometry args={[1.02, 0.055, 0.025]} />
            <meshStandardMaterial color="#ea580c" />
          </mesh>
        ))}
      </group>

      {/* 3. Balai Kota & Taman Vatulemo (atap limas bertingkat + kolam air mancur) */}
      <group position={[vatX, vatY, vatZ]}>
        {/* Kolam bundar Taman Vatulemo */}
        <mesh position={[-0.42, 0.018, 0.22]} receiveShadow>
          <cylinderGeometry args={[0.24, 0.26, 0.036, 24]} />
          <meshStandardMaterial color="#e2e8f0" />
        </mesh>
        <mesh position={[-0.42, 0.038, 0.22]}>
          <cylinderGeometry args={[0.2, 0.2, 0.01, 24]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.2} />
        </mesh>
        {/* Gedung Balai Kota berkolom & beratap limas dua tingkat */}
        <group position={[0.18, 0, -0.1]}>
          <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.88, 0.08, 0.56]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.76, 0.28, 0.44]} />
            <meshStandardMaterial color="#ffffff" roughness={0.5} />
          </mesh>
          {[-0.26, -0.09, 0.09, 0.26].map((cx, idx) => (
            <mesh key={idx} position={[cx, 0.22, 0.24]} castShadow>
              <cylinderGeometry args={[0.02, 0.02, 0.28, 8]} />
              <meshStandardMaterial color="#cbd5e1" />
            </mesh>
          ))}
          <mesh position={[0, 0.44, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.35, 1, 0.9]} castShadow>
            <coneGeometry args={[0.48, 0.18, 4]} />
            <meshStandardMaterial color="#2563eb" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.56, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.25, 1, 0.85]} castShadow>
            <coneGeometry args={[0.28, 0.15, 4]} />
            <meshStandardMaterial color="#1d4ed8" roughness={0.4} />
          </mesh>
        </group>
      </group>

      {/* 4. Masjid / Anjungan Kubah Pesisir Talise */}
      <group position={[talX, 0.03, talZ]}>
        <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.52, 0.06, 0.52]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0, 0.17, 0]} castShadow>
          <boxGeometry args={[0.38, 0.22, 0.38]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.28, 0]} castShadow>
          <sphereGeometry args={[0.18, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#10b981" roughness={0.35} metalness={0.12} />
        </mesh>
        {/* Menara ramping */}
        <mesh position={[0.21, 0.28, 0.21]} castShadow>
          <cylinderGeometry args={[0.026, 0.034, 0.46, 10]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.21, 0.53, 0.21]} castShadow>
          <coneGeometry args={[0.04, 0.1, 10]} />
          <meshStandardMaterial color="#f59e0b" />
        </mesh>
      </group>

      {/* 5. Tugu Perdamaian Nosarara Nosabatutu di lereng bukit timur */}
      <group position={[peaceX, peaceY, peaceZ]}>
        <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.34, 0.4, 0.08, 20]} />
          <meshStandardMaterial color="#f1f5f9" />
        </mesh>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 0.09, 0.36, Math.sin(a) * 0.09]} castShadow>
              <cylinderGeometry args={[0.025, 0.042, 0.58, 10]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
          )
        })}
        <mesh position={[0, 0.72, 0]} castShadow>
          <torusGeometry args={[0.11, 0.028, 12, 24]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.25} />
        </mesh>
      </group>

      {/* 6. Kompleks Kampus Untad (sayap U beratap pelana terakota) */}
      <group position={[untadX, untadY, untadZ]} rotation={[0, -0.18, 0]}>
        {[-0.26, 0.26].map((ox, i) => (
          <group key={i} position={[ox, 0, 0]}>
            <mesh position={[0, 0.14, 0]} castShadow>
              <boxGeometry args={[0.18, 0.28, 0.48]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
            <mesh
              geometry={gableGeo}
              position={[0, 0.28, 0]}
              rotation={[0, Math.PI / 2, 0]}
              scale={[0.52, 0.14, 0.22]}
              castShadow
            >
              <meshStandardMaterial color="#ea580c" roughness={0.55} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.22, -0.18]} castShadow>
          <boxGeometry args={[0.38, 0.44, 0.18]} />
          <meshStandardMaterial color="#fef3c7" />
        </mesh>
        <mesh position={[0, 0.5, -0.18]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[0.2, 0.16, 4]} />
          <meshStandardMaterial color="#c2410c" />
        </mesh>
      </group>

      {/* 7. RSUD Palu Barat (gedung sayap L dengan aksen palang kesehatan) */}
      <group position={[rsX, rsY, rsZ]} rotation={[0, 0.1, 0]}>
        <mesh position={[0, 0.18, 0]} castShadow>
          <boxGeometry args={[0.54, 0.36, 0.24]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.16, 0.16, 0.18]} castShadow>
          <boxGeometry args={[0.22, 0.32, 0.28]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0, 0.37, 0]} castShadow>
          <boxGeometry args={[0.58, 0.03, 0.28]} />
          <meshStandardMaterial color="#0284c7" />
        </mesh>
        <mesh position={[-0.08, 0.24, 0.13]}>
          <boxGeometry args={[0.12, 0.04, 0.015]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
        <mesh position={[-0.08, 0.24, 0.13]}>
          <boxGeometry args={[0.04, 0.12, 0.015]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
      </group>
    </group>
  )
}

/** Bangunan miniatur bervariasi: rumah pelana, atap limas, deretan ruko, menara silinder, dan kantor berundak. */
function PlayfulBuilding({
  b,
  isDark,
  gableGeo,
}: {
  b: PlayfulBuildingSpec
  isDark: boolean
  gableGeo: THREE.ExtrudeGeometry
}) {
  const [x, z] = useMemo(() => toWorld(b.lat, b.lng), [b.lat, b.lng])
  const y = useMemo(() => Math.max(0.05, valleyElevationAt(x, z)), [x, z])
  const wallColor = isDark ? '#cbd5e1' : b.wall
  const winGlow = isDark ? '#fde68a' : b.accent

  if (b.kind === 'gable') {
    return (
      <group position={[x, y, z]} rotation={[0, b.rot ?? 0, 0]}>
        <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color={wallColor} roughness={0.65} />
        </mesh>
        <mesh
          geometry={gableGeo}
          position={[0, b.h, 0]}
          scale={[b.w * 1.14, b.h * 0.55, b.d * 1.12]}
          castShadow
        >
          <meshStandardMaterial color={b.roof} roughness={0.55} />
        </mesh>
        {/* Jendela depan */}
        {[-0.1, 0.1].map((wx, i) => (
          <mesh key={i} position={[wx, b.h * 0.55, b.d / 2 + 0.006]}>
            <boxGeometry args={[0.08, 0.09, 0.01]} />
            <meshStandardMaterial color={winGlow} emissive={isDark ? winGlow : '#000000'} emissiveIntensity={isDark ? 0.5 : 0} />
          </mesh>
        ))}
      </group>
    )
  }

  if (b.kind === 'hip') {
    return (
      <group position={[x, y, z]} rotation={[0, b.rot ?? 0, 0]}>
        <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color={wallColor} roughness={0.65} />
        </mesh>
        <mesh
          position={[0, b.h + 0.1, 0]}
          rotation={[0, Math.PI / 4, 0]}
          scale={[b.w * 1.65, 1, b.d * 1.65]}
          castShadow
        >
          <coneGeometry args={[0.5, 0.2, 4]} />
          <meshStandardMaterial color={b.roof} roughness={0.5} />
        </mesh>
        <mesh position={[0, b.h * 0.52, b.d / 2 + 0.006]}>
          <boxGeometry args={[b.w * 0.65, 0.08, 0.01]} />
          <meshStandardMaterial color={winGlow} emissive={isDark ? winGlow : '#000000'} emissiveIntensity={isDark ? 0.45 : 0} />
        </mesh>
      </group>
    )
  }

  if (b.kind === 'shophouse') {
    const unitW = b.w / 3
    return (
      <group position={[x, y, z]} rotation={[0, b.rot ?? 0, 0]}>
        {[-1, 0, 1].map((slot, idx) => (
          <group key={idx} position={[slot * unitW, 0, 0]}>
            <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[unitW * 0.94, b.h, b.d]} />
              <meshStandardMaterial color={idx === 1 ? '#ffffff' : wallColor} roughness={0.65} />
            </mesh>
            <mesh
              geometry={gableGeo}
              position={[0, b.h, 0]}
              scale={[unitW * 1.02, 0.14, b.d * 1.08]}
              castShadow
            >
              <meshStandardMaterial color={b.roof} roughness={0.55} />
            </mesh>
            {/* Kanopi etalase ruko */}
            <mesh position={[0, b.h * 0.36, b.d / 2 + 0.04]} rotation={[0.25, 0, 0]} castShadow>
              <boxGeometry args={[unitW * 0.9, 0.02, 0.09]} />
              <meshStandardMaterial color={b.roof} />
            </mesh>
          </group>
        ))}
      </group>
    )
  }

  if (b.kind === 'cylinder') {
    const r = b.w * 0.48
    return (
      <group position={[x, y, z]}>
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r * 1.22, r * 1.28, 0.1, 20]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        <mesh position={[0, 0.1 + b.h / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r, r * 1.04, b.h, 20]} />
          <meshStandardMaterial color={wallColor} roughness={0.45} />
        </mesh>
        {[0.28, 0.55, 0.82].map((f, idx) => (
          <mesh key={idx} position={[0, 0.1 + b.h * f, 0]}>
            <cylinderGeometry args={[r * 1.04, r * 1.04, 0.045, 20]} />
            <meshStandardMaterial
              color={winGlow}
              emissive={isDark ? winGlow : '#000000'}
              emissiveIntensity={isDark ? 0.4 : 0}
            />
          </mesh>
        ))}
        <mesh position={[0, 0.1 + b.h + 0.06, 0]} castShadow>
          <coneGeometry args={[r * 0.92, 0.14, 20]} />
          <meshStandardMaterial color={b.roof} roughness={0.4} />
        </mesh>
      </group>
    )
  }

  // 'stepped': gedung bertingkat berundak dengan pita balkon & kaca
  return (
    <group position={[x, y, z]} rotation={[0, b.rot ?? 0, 0]}>
      <mesh position={[0, b.h * 0.32, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w, b.h * 0.64, b.d]} />
        <meshStandardMaterial color={wallColor} roughness={0.55} />
      </mesh>
      <mesh position={[0, b.h * 0.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w * 0.76, b.h * 0.34, b.d * 0.76]} />
        <meshStandardMaterial color={wallColor} roughness={0.55} />
      </mesh>
      {[0.22, 0.46].map((f, idx) => (
        <mesh key={idx} position={[0, b.h * f, 0]}>
          <boxGeometry args={[b.w * 1.03, 0.055, b.d * 1.03]} />
          <meshStandardMaterial
            color={winGlow}
            emissive={isDark ? winGlow : '#000000'}
            emissiveIntensity={isDark ? 0.42 : 0}
            roughness={0.25}
          />
        </mesh>
      ))}
      <mesh position={[0, b.h * 0.99, 0]} castShadow>
        <boxGeometry args={[b.w * 0.82, 0.045, b.d * 0.82]} />
        <meshStandardMaterial color={b.roof} roughness={0.4} />
      </mesh>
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
  const gableGeo = useGableRoofGeometry()

  useEffect(() => {
    return () => gableGeo.dispose()
  }, [gableGeo])

  useEffect(() => {
    if (!cityRef.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.fromTo(
      cityRef.current.scale,
      { y: 0.8 },
      { y: 1, duration: 0.85, ease: 'power3.out' },
    )
  }, [])

  return (
    <group ref={cityRef}>
      <SculptedPaluTerrain isDark={isDark} />
      <WaterAndBoats isDark={isDark} paused={paused} />
      <PlayfulRoadNetwork isDark={isDark} />
      <PaluLandmarks isDark={isDark} gableGeo={gableGeo} />
      <PlayfulTraffic paused={paused} />

      {/* Pepohonan taman, bantaran sungai, dan cemara lereng bukit */}
      {PALU_TREES.map(([lat, lng, s, kind], i) => {
        const [tx, tz] = toWorld(lat, lng)
        const ty = Math.max(0.04, valleyElevationAt(tx, tz))
        if (kind === 'pine') {
          return (
            <group key={i} position={[tx, ty, tz]} scale={s}>
              <mesh position={[0, 0.08, 0]} castShadow>
                <cylinderGeometry args={[0.025, 0.035, 0.16, 8]} />
                <meshStandardMaterial color="#8d6546" />
              </mesh>
              <mesh position={[0, 0.25, 0]} castShadow>
                <coneGeometry args={[0.17, 0.28, 10]} />
                <meshStandardMaterial color="#2d9d6a" roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.4, 0]} castShadow>
                <coneGeometry args={[0.12, 0.22, 10]} />
                <meshStandardMaterial color="#35b779" roughness={0.75} />
              </mesh>
            </group>
          )
        }
        return (
          <group key={i} position={[tx, ty, tz]} scale={s}>
            <mesh position={[0, 0.09, 0]} castShadow>
              <cylinderGeometry args={[0.024, 0.032, 0.18, 8]} />
              <meshStandardMaterial color="#8d6546" />
            </mesh>
            <mesh position={[0, 0.24, 0]} castShadow>
              <dodecahedronGeometry args={[0.14, 1]} />
              <meshStandardMaterial color="#34d399" roughness={0.72} />
            </mesh>
            <mesh position={[0.07, 0.21, 0.04]} castShadow>
              <dodecahedronGeometry args={[0.095, 1]} />
              <meshStandardMaterial color="#10b981" roughness={0.72} />
            </mesh>
          </group>
        )
      })}

      {/* Bangunan miniatur di 8 kecamatan Kota Palu */}
      {PALU_BUILDINGS.map((b, i) => (
        <PlayfulBuilding key={i} b={b} isDark={isDark} gableGeo={gableGeo} />
      ))}

      {/* Pin titik laporan warga yang proporsional */}
      {reports
        .filter((r) => r.lat != null && r.lng != null)
        .map((r) => (
          <ReportPin3D key={r.id} report={r} active={r.id === selectedId} onSelect={onSelect} />
        ))}
    </group>
  )
}
