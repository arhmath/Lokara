import { useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Compass, Layers3, MapPin, Pause, Play } from 'lucide-react'
import { statusHex } from '../../data'
import type { Report } from '../../lib/store'
import { useTheme } from '../../lib/theme'
import {
  buildAppleMap3dStyle,
  buildReportAurasGeoJson,
} from './appleMap3dStyle'
import { canWebGL, type CameraPreset } from './geometry'

export type { CameraPreset }

if (typeof window !== 'undefined' && !maplibregl.getWorkerUrl()) {
  maplibregl.setWorkerUrl(
    `https://unpkg.com/maplibre-gl@${maplibregl.getVersion()}/dist/maplibre-gl-worker.mjs`,
  )
}

/** Elemen DOM pin tetes air (teardrop) mungil, halus, dan proporsional. */
function createTeardropPinElement(report: Report, active: boolean, onClick: () => void): HTMLButtonElement {
  const color = statusHex[report.status]
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.setAttribute('aria-label', `${report.code}: ${report.title} (${report.status})`)
  btn.style.background = 'transparent'
  btn.style.border = 'none'
  btn.style.padding = '6px'
  btn.style.cursor = 'pointer'
  btn.style.display = 'grid'
  btn.style.placeItems = 'center'
  btn.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
  btn.style.transformOrigin = '50% 92%'
  btn.style.transform = active ? 'scale(1.3) translateY(-2px)' : 'scale(1)'
  btn.style.zIndex = active ? '30' : '10'

  const w = 20
  const h = 26
  btn.innerHTML = `
    <span style="position:relative;display:block;width:${w}px;height:${h}px;filter:drop-shadow(0 5px 8px rgba(15,23,42,0.42));">
      <svg viewBox="0 0 24 32" width="${w}" height="${h}" aria-hidden="true">
        <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 7.4 9.1 17.3 9.6 17.8.5.5 1.3.5 1.8 0 .5-.5 9.6-10.4 9.6-17.8 0-5.8-4.7-10.5-10.5-10.5Z" fill="${color}" stroke="#ffffff" stroke-width="1.8"/>
        <circle cx="12" cy="11.8" r="4" fill="#0f172a" fill-opacity="0.72"/>
        <circle cx="12" cy="11.8" r="1.8" fill="#ffffff"/>
      </svg>
    </span>
  `
  btn.addEventListener('click', (e) => {
    e.stopPropagation()
    onClick()
  })
  return btn
}

export default function PaluTwin3D({
  reports,
  selectedId,
  onSelect,
  preset = 'overview',
  className = '',
}: {
  reports: Report[]
  selectedId: string | null
  onSelect: (r: Report) => void
  preset?: CameraPreset
  className?: string
}) {
  const { theme } = useTheme()
  const [gl] = useState(canWebGL)
  const reduceMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  const [userPaused, setUserPaused] = useState(false)
  const [wideValley, setWideValley] = useState(false)
  const [bearingDeg, setBearingDeg] = useState(-24)
  const paused = reduceMotion || userPaused

  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<Map<string, { marker: maplibregl.Marker; btn: HTMLButtonElement }>>(new Map())
  const userInteractingRef = useRef(false)
  const themeRef = useRef(theme)

  const mappedReports = useMemo(
    () => reports.filter((r) => r.lat != null && r.lng != null),
    [reports],
  )
  const selected = useMemo(
    () => mappedReports.find((r) => r.id === selectedId) ?? null,
    [mappedReports, selectedId],
  )
  const aurasGeoJson = useMemo(
    () => buildReportAurasGeoJson(mappedReports, selectedId),
    [mappedReports, selectedId],
  )
  const aurasRef = useRef(aurasGeoJson)
  aurasRef.current = aurasGeoJson

  const counts = useMemo(() => {
    const active = mappedReports.filter(
      (r) => r.status === 'Terverifikasi' || r.status === 'Dalam Koordinasi' || r.status === 'Dalam Penanganan',
    ).length
    const done = mappedReports.filter((r) => r.status === 'Selesai').length
    return { total: mappedReports.length, active, done }
  }, [mappedReports])

  // Inisialisasi MapLibre 3D dengan kontur pegunungan DEM, langit horizon, & ekstrusi gedung 3D
  useEffect(() => {
    if (!gl || !containerRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildAppleMap3dStyle(themeRef.current, aurasRef.current),
      center: [119.8735, -0.8942],
      zoom: 14.0,
      pitch: 61,
      bearing: -24,
      maxPitch: 74,
      minZoom: 10.5,
      maxZoom: 18.4,
      cooperativeGestures: true,
      attributionControl: false,
    })

    const onInteractStart = () => {
      userInteractingRef.current = true
    }
    const onInteractEnd = () => {
      userInteractingRef.current = false
    }

    map.on('mousedown', onInteractStart)
    map.on('touchstart', onInteractStart)
    map.on('mouseup', onInteractEnd)
    map.on('touchend', onInteractEnd)
    map.on('dragstart', onInteractStart)
    map.on('dragend', onInteractEnd)

    map.on('rotate', () => {
      setBearingDeg(Math.round(map.getBearing()))
    })
    map.on('zoomend', () => {
      setWideValley(map.getZoom() < 13.1)
    })

    mapRef.current = map

    return () => {
      markersRef.current.forEach(({ marker }) => marker.remove())
      markersRef.current.clear()
      map.remove()
      mapRef.current = null
    }
  }, [gl])

  // Sinkronisasi tema terang/gelap
  useEffect(() => {
    themeRef.current = theme
    const map = mapRef.current
    if (!map) return
    map.setStyle(buildAppleMap3dStyle(theme, aurasRef.current))
  }, [theme])

  // Perbarui lingkaran aura 3D di bawah pin laporan
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const syncAuras = () => {
      const src = map.getSource('palu-auras') as maplibregl.GeoJSONSource | undefined
      if (src) src.setData(aurasGeoJson)
    }
    if (map.isStyleLoaded()) {
      syncAuras()
    } else {
      map.once('styledata', syncAuras)
    }
  }, [aurasGeoJson])

  // Rotasi orbit sinematik sangat halus agar volume gedung & pegunungan 3D terasa hidup tanpa kaku
  useEffect(() => {
    if (paused) return
    let raf = 0
    let last = performance.now()
    const orbit = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      const map = mapRef.current
      if (map && !userInteractingRef.current && !map.isMoving()) {
        map.setBearing(map.getBearing() + dt * 1.1)
      }
      raf = window.requestAnimationFrame(orbit)
    }
    raf = window.requestAnimationFrame(orbit)
    return () => window.cancelAnimationFrame(raf)
  }, [paused])

  // Sinkronisasi pin laporan
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach(({ marker }) => marker.remove())
    markersRef.current.clear()

    for (const r of mappedReports) {
      const isAct = r.id === selectedId
      const btn = createTeardropPinElement(r, isAct, () => {
        onSelect(r)
        map.flyTo({
          center: [r.lng!, r.lat!],
          zoom: Math.max(map.getZoom(), 15.9),
          pitch: 64,
          bearing: map.getBearing() + 14,
          duration: reduceMotion ? 0 : 1050,
          essential: true,
        })
      })
      const marker = new maplibregl.Marker({ element: btn, anchor: 'bottom' })
        .setLngLat([r.lng!, r.lat!])
        .addTo(map)
      markersRef.current.set(r.id, { marker, btn })
    }
  }, [mappedReports, selectedId, onSelect, reduceMotion])

  // Transisi kamera lembut mengikuti tombol preset atau perubahan pilihan pengguna
  const hasMountedCameraRef = useRef(false)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!hasMountedCameraRef.current) {
      hasMountedCameraRef.current = true
      return
    }
    const dur = reduceMotion ? 0 : 1150

    if (preset === 'bay') {
      map.flyTo({
        center: [119.873, -0.8835],
        zoom: 15.1,
        pitch: 63,
        bearing: -30,
        duration: dur,
      })
      return
    }

    if (preset === 'focus' && selected && selected.lng != null && selected.lat != null) {
      map.flyTo({
        center: [selected.lng, selected.lat],
        zoom: 16.2,
        pitch: 64,
        bearing: 22,
        duration: dur,
      })
      return
    }

    map.flyTo({
      center: [119.8735, -0.8942],
      zoom: 14.0,
      pitch: 61,
      bearing: -24,
      duration: dur,
    })
  }, [preset, selected, reduceMotion])

  const toggleValleyZoom = () => {
    const map = mapRef.current
    if (!map) return
    const dur = reduceMotion ? 0 : 1100
    if (wideValley) {
      const targetCenter: [number, number] =
        selected && selected.lng != null && selected.lat != null
          ? [selected.lng, selected.lat]
          : [119.8758, -0.8948]
      map.flyTo({
        center: targetCenter,
        zoom: 15.6,
        pitch: 63,
        bearing: -24,
        duration: dur,
      })
    } else {
      map.flyTo({
        center: [119.8707, -0.891],
        zoom: 12.35,
        pitch: 56,
        bearing: -16,
        duration: dur,
      })
    }
  }

  const resetNorth = () => {
    const map = mapRef.current
    if (!map) return
    map.easeTo({ bearing: 0, pitch: 60, duration: reduceMotion ? 0 : 650 })
  }

  if (!gl) {
    return (
      <div className={`grid place-items-center rounded-2xl border border-line bg-haze p-6 text-center text-sm text-muted ${className}`}>
        Pratinjau Kota 3D memerlukan WebGL aktif. Gunakan tampilan Peta 2D atau daftar di samping.
      </div>
    )
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-line border-b-2 bg-[#eff3f8] shadow-soft dark:border-slate-800 dark:bg-[#1b2436] ${className}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Baris HUD Atas: Kartu status di kiri & tombol kontrol di kanan tanpa bertabrakan di HP */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2">
        <div className="pointer-events-auto min-w-0 max-w-[265px] flex-1 rounded-2xl border border-line bg-white/95 px-3 py-2 text-navy shadow-lift sm:px-3.5 sm:py-2.5 dark:border-slate-700 dark:bg-slate-900/95 dark:text-white">
          {selected ? (
            <>
              <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold text-civic dark:text-blue-300">
                <span className="inline-flex min-w-0 items-center gap-1 truncate tabular-nums">
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{selected.code}</span>
                </span>
                <span className="hidden shrink-0 truncate rounded-full bg-cloud px-2 py-0.5 text-[10px] font-semibold text-muted sm:inline-block dark:bg-slate-800 dark:text-slate-300">
                  {selected.area}
                </span>
              </div>
              <p className="mt-0.5 truncate font-display text-xs font-extrabold leading-snug text-navy sm:mt-1 sm:text-sm dark:text-white">
                {selected.publicLocationLabel || selected.title}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] font-medium text-muted dark:text-slate-300">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: statusHex[selected.status] }}
                  aria-hidden="true"
                />
                <span className="truncate">{selected.status}</span>
              </p>
            </>
          ) : (
            <>
              <p className="flex items-center gap-1.5 truncate text-[11px] font-bold text-civic dark:text-blue-300">
                <Layers3 className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Kota Palu · 3D</span>
              </p>
              <p className="mt-0.5 truncate font-display text-xs font-extrabold leading-snug text-navy sm:text-sm dark:text-white">
                {wideValley ? 'Lembah & Teluk Palu' : 'Kawasan & Gedung 3D'}
              </p>
              <p className="mt-0.5 hidden truncate text-[11px] text-muted sm:block dark:text-slate-300">
                Geser bebas atau klik pin laporan
              </p>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleValleyZoom}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white/95 px-3 py-1 text-xs font-extrabold text-navy shadow-soft transition-colors hover:border-civic hover:text-civic sm:min-h-9 sm:px-3.5 dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
          >
            {wideValley ? 'Gedung 3D' : 'Satu Palu'}
          </button>

          <button
            type="button"
            onClick={resetNorth}
            aria-label="Arahkan peta ke Utara"
            title="Reset arah Utara"
            className="grid size-11 cursor-pointer place-items-center rounded-full border border-line bg-white/95 text-xs font-extrabold text-navy shadow-soft transition-colors hover:border-civic hover:text-civic sm:size-9 dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
          >
            <Compass
              className="size-4 transition-transform"
              style={{ transform: `rotate(${-bearingDeg}deg)` }}
              aria-hidden="true"
            />
          </button>

          {!reduceMotion && (
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-pressed={userPaused}
              aria-label={userPaused ? 'Putar rotasi kamera 3D' : 'Jeda rotasi kamera 3D'}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full border border-line bg-white/95 px-3 py-1 text-xs font-bold text-navy shadow-soft transition-colors hover:border-civic hover:text-civic sm:min-h-9 sm:px-3.5 dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
            >
              {userPaused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
              <span className="hidden sm:inline">{userPaused ? 'Putar' : 'Jeda'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Bar Telemetri Kiri Bawah */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-center gap-4 rounded-2xl border border-line bg-white/95 px-4 py-2 text-navy shadow-lift dark:border-slate-700 dark:bg-slate-900/95 dark:text-white">
        <div className="text-center">
          <p className="font-display text-sm font-extrabold tabular-nums">{counts.total}</p>
          <p className="text-[10px] font-semibold text-muted">titik</p>
        </div>
        <div className="text-center">
          <p className="font-display text-sm font-extrabold text-progress-deep tabular-nums dark:text-emerald-400">{counts.active}</p>
          <p className="text-[10px] font-semibold text-muted">aktif</p>
        </div>
        <div className="text-center">
          <p className="font-display text-sm font-extrabold text-civic tabular-nums dark:text-blue-300">{counts.done}</p>
          <p className="text-[10px] font-semibold text-muted">selesai</p>
        </div>
      </div>

      {/* Atribusi ringkas Kanan Bawah */}
      <div className="pointer-events-none absolute right-3 bottom-3 z-10 hidden rounded-lg border border-line/80 bg-white/90 px-2 py-0.5 text-[10px] font-medium text-muted sm:block dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-300">
        OpenStreetMap · 3D Terrain
      </div>
    </div>
  )
}
