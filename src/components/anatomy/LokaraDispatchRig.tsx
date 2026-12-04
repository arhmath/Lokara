import { useEffect, useMemo, useRef, useState } from 'react'
import '../../lib/anatomy/iso.css'
import {
  cylinder,
  fitProjection,
  iso,
  pathOf,
  slabOf,
  type Flat,
  type LegendKey,
  type Point3,
  type Projection,
} from '../../lib/anatomy/iso-kit'
import { Dots, IsoFigure, Line, Plate, Solid } from '../../lib/anatomy/react/draw'
import { follow, useInView, useLoop, useStillness } from '../../lib/anatomy/react/live'
import { useTheme } from '../../lib/theme'
import { flow } from '../../data'

const W = 720
const H = 420

const STAGE_PCT = [15, 35, 60, 85, 100]

// 5 titik distrik Kota Palu yang merepresentasikan alur 5 tahap laporan
const DISTRICTS: { x: number; y: number; w: number; d: number; h: number }[] = [
  { x: -115, y: 48, w: 46, d: 42, h: 28 },
  { x: -58, y: -26, w: 44, d: 44, h: 42 },
  { x: 0, y: 42, w: 50, d: 44, h: 52 },
  { x: 58, y: -24, w: 46, d: 42, h: 38 },
  { x: 115, y: 38, w: 50, d: 46, h: 58 },
]

const LEGEND: LegendKey[] = [
  { mark: 'raised', label: 'Kawasan & gedung Kota Palu' },
  { mark: 'lit', label: 'Distrik aktif & unit tindak lanjut' },
  { mark: 'blue', label: 'Jalur koordinasi & Teluk Palu' },
]

function buildCity(P: Projection) {
  // Alas Lembah Palu + 4 kaki sudut
  const base = slabOf({ x: -175, y: -115, w: 350, d: 230, r: 18 }, 0, 16, P)
  const feet: [number, number][] = [
    [-154, -94],
    [154, -94],
    [-154, 94],
    [154, 94],
  ]
  const footCyls = feet.map(([fx, fy]) => cylinder(fx, fy, 12, -10, 10, P, 24))
  const screws: Flat[] = [
    iso([-162, -102, 16.2], P),
    iso([162, -102, 16.2], P),
    iso([-162, 102, 16.2], P),
    iso([162, 102, 16.2], P),
  ]

  // Teluk Palu (utara) & Sungai Palu (tengah)
  const bay = slabOf({ x: -165, y: -108, w: 330, d: 44, r: 10 }, 16, 3, P)
  const river = slabOf({ x: -20, y: -68, w: 28, d: 170, r: 6 }, 16, 3, P)

  // Jembatan Lengkung Palu di atas Sungai Palu
  const bridgeDeck = slabOf({ x: -34, y: -48, w: 56, d: 14, r: 3 }, 22, 5, P)
  const bridgePillarL = cylinder(-24, -41, 4, 16, 16, P, 16)
  const bridgePillarR = cylinder(12, -41, 4, 16, 16, P, 16)

  // Taman Vatulemo + pepohonan
  const park = slabOf({ x: 36, y: 24, w: 46, d: 38, r: 8 }, 16, 3, P)
  const trees = [
    [48, 36],
    [68, 48],
    [-88, -52],
    [94, -50],
  ].map(([tx, ty]) => ({
    trunk: cylinder(tx, ty, 2.5, 18, 9, P, 12),
    crown: cylinder(tx, ty, 8, 26, 12, P, 18),
  }))

  // Gedung-gedung pendukung kota
  const supportBuildings = [
    slabOf({ x: -148, y: -52, w: 32, d: 30, r: 6 }, 16, 24, P),
    slabOf({ x: -92, y: 12, w: 28, d: 28, r: 5 }, 16, 20, P),
    slabOf({ x: 108, y: -56, w: 34, d: 30, r: 6 }, 16, 30, P),
    slabOf({ x: -56, y: 66, w: 30, d: 26, r: 5 }, 16, 22, P),
  ]

  // 5 Distrik utama + suar atap
  const districts = DISTRICTS.map((d) => ({
    body: slabOf({ x: d.x - d.w / 2, y: d.y - d.d / 2, w: d.w, d: d.d, r: 7 }, 16, d.h, P),
    cap: slabOf({ x: d.x - d.w * 0.34, y: d.y - d.d * 0.34, w: d.w * 0.68, d: d.d * 0.68, r: 5 }, 16 + d.h, 6, P),
    beacon: cylinder(d.x, d.y, 7, 22 + d.h, 8, P, 24),
  }))

  // Jalur koordinasi antar-distrik di atas kota
  const routePts = DISTRICTS.map((d) => iso([d.x, d.y, 18], P))
  const routePath = pathOf(routePts)

  return {
    base,
    footCyls,
    screws,
    bay,
    river,
    bridgeDeck,
    bridgePillarL,
    bridgePillarR,
    park,
    trees,
    supportBuildings,
    districts,
    routePath,
  }
}

export default function LokaraDispatchRig() {
  const { theme } = useTheme()
  const [stage, setStage] = useState(0)
  const [paused, setPaused] = useState(false)
  const [readout, setReadout] = useState(`${flow[0].name} · ${STAGE_PCT[0]}%`)
  const stageRef = useRef(0)
  const posRef = useRef<{ x: number; y: number }>({ x: DISTRICTS[0].x, y: DISTRICTS[0].y })

  const droneGroupRef = useRef<SVGGElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  const inView = useInView(wrapRef)
  const still = useStillness()

  const P = useMemo<Projection>(() => {
    const pts: Point3[] = []
    for (const x of [-180, 180]) {
      for (const y of [-120, 120]) {
        for (const z of [-12, 98]) {
          pts.push([x, y, z])
        }
      }
    }
    return fitProjection(pts, W, H, { pad: 34 })
  }, [])

  const C = useMemo(() => buildCity(P), [P])

  // Unit drone/kendaraan patroli kota di titik [0, 0, 82]
  const drone = useMemo(() => {
    const body = slabOf({ x: -12, y: -12, w: 24, d: 24, r: 6 }, 78, 8, P)
    const dome = cylinder(0, 0, 7, 86, 6, P, 20)
    const origin = iso([0, 0, 0], P)
    return { body, dome, origin }
  }, [P])

  const selectStage = (next: number, manual = true) => {
    const idx = ((next % flow.length) + flow.length) % flow.length
    setStage(idx)
    stageRef.current = idx
    setReadout(`${flow[idx].name} · ${STAGE_PCT[idx]}%`)
    if (manual) setPaused(true)
  }

  useEffect(() => {
    if (paused || still || !inView) return
    const id = window.setInterval(() => {
      const next = (stageRef.current + 1) % flow.length
      stageRef.current = next
      setStage(next)
      setReadout(`${flow[next].name} · ${STAGE_PCT[next]}%`)
    }, 3200)
    return () => window.clearInterval(id)
  }, [paused, still, inView])

  useLoop(
    (dt) => {
      const target = DISTRICTS[stageRef.current]
      posRef.current.x = still ? target.x : follow(posRef.current.x, target.x, dt, 0.14)
      posRef.current.y = still ? target.y : follow(posRef.current.y, target.y, dt, 0.14)

      if (droneGroupRef.current) {
        const cur = iso([posRef.current.x, posRef.current.y, 0], P)
        const dx = cur[0] - drone.origin[0]
        const dy = cur[1] - drone.origin[1]
        droneGroupRef.current.setAttribute('transform', `translate(${dx.toFixed(2)}, ${dy.toFixed(2)})`)
      }
      return true
    },
    inView,
  )

  return (
    <div ref={wrapRef} className="iso" data-theme={theme}>
      <Plate
        fig="Fig 1"
        title="Peta Isometrik Alur Kota Palu"
        hint="Klik kota atau pilih tahap 1–5"
        readout={readout}
        keys={LEGEND}
        caption="Unit pemantau bergerak melintasi 5 zona Kota Palu—dari pelaporan warga di pemukiman hingga penyelesaian di lapangan."
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => selectStage(stage + 1)}
          onKeyDown={(e) => {
            if (e.key >= '1' && e.key <= '5') selectStage(Number(e.key) - 1)
            if (e.key === 'ArrowRight') selectStage(stage + 1)
            if (e.key === 'ArrowLeft') selectStage(stage - 1)
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              selectStage(stage + 1)
            }
          }}
          className="cursor-pointer outline-none"
          aria-label="Ilustrasi isometrik interaktif Kota Palu untuk alur pelaporan LOKARA"
        >
          <IsoFigure width={W} height={H} label="Miniatur Kota Palu Isometrik LOKARA">
            {C.footCyls.map((f, i) => (
              <Solid key={i} paths={f} tone="lo" />
            ))}

            <Solid paths={C.base} tone="hi" />
            <Dots points={C.screws} size={2} tone="lo" />

            {/* Teluk Palu, Sungai Palu & Taman Vatulemo */}
            <Solid paths={C.bay} tone="mid" flat />
            <Solid paths={C.river} tone="mid" flat />
            <Solid paths={C.park} tone="hi" flat />

            {/* Jalur koordinasi antar distrik */}
            <Line d={C.routePath} tone="blue" dashed flow />

            {/* Jembatan Lengkung Palu */}
            <Solid paths={C.bridgePillarL} tone="lo" />
            <Solid paths={C.bridgePillarR} tone="lo" />
            <Solid paths={C.bridgeDeck} tone="hi" />

            {/* Gedung pendukung */}
            {C.supportBuildings.map((b, i) => (
              <Solid key={i} paths={b} tone="mid" />
            ))}

            {/* Pepohonan */}
            {C.trees.map((t, i) => (
              <g key={i}>
                <Solid paths={t.trunk} tone="lo" />
                <Solid paths={t.crown} tone="mid" />
              </g>
            ))}

            {/* 5 Distrik utama alur laporan */}
            {C.districts.map((d, i) => {
              const active = i === stage
              return (
                <g key={i}>
                  <Solid paths={d.body} tone={active ? 'hi' : 'mid'} />
                  <Solid paths={d.cap} tone={active ? 'hi' : 'lo'} />
                  <Solid paths={d.beacon} tone={active ? 'hi' : 'lo'} lit={active} />
                </g>
              )
            })}

            {/* Unit pemantau bergerak di atas distrik aktif */}
            <g ref={droneGroupRef}>
              <Solid paths={drone.body} tone="hi" lit />
              <Solid paths={drone.dome} tone="mid" lit />
            </g>
          </IsoFigure>
        </div>
      </Plate>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {flow.map((s, i) => (
          <button
            key={s.name}
            type="button"
            onClick={() => selectStage(i)}
            className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              stage === i
                ? 'border-civic bg-civic text-white shadow-sm'
                : 'border-line bg-white text-muted hover:border-civic/40 hover:text-navy dark:bg-slate-900'
            }`}
          >
            {i + 1}. {s.name}
          </button>
        ))}
        {paused && (
          <button
            type="button"
            onClick={() => setPaused(false)}
            className="ml-auto cursor-pointer text-xs font-semibold text-civic hover:underline"
          >
            Putar otomatis
          </button>
        )}
      </div>
    </div>
  )
}
