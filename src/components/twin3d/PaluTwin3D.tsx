import { useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Compass, Layers3, MapPin, Pause, Play } from 'lucide-react'
import { statusHex } from '../../data'
import type { Report } from '../../lib/store'
import { useTheme } from '../../lib/theme'
import {
  buildAppleMap3dStyle,
  buildCorridorGeoJson,
  PALU_CIVIC_CORRIDOR,
} from './appleMap3dStyle'
import { canWebGL, type CameraPreset } from './geometry'

export type { CameraPreset }

if (typeof window !== 'undefined' && !maplibregl.getWorkerUrl()) {
  maplibregl.setWorkerUrl(
    `https://unpkg.com/maplibre-gl@${maplibregl.getVersion()}/dist/maplibre-gl-worker.mjs`,
  )
}

/** Interpolasi posisi & arah (bearing derajat) sepanjang rute pemantauan Kota Palu. */
function sampleCorridor(coords: [number, number][], tNorm: number): { lng: number; lat: number; bearing: number } {
  if (coords.length < 2) return { lng: 119.8765, lat: -0.8942, bearing: 0 }
  const totalSegs = coords.length - 1
  const scaled = (((tNorm % 1) + 1) % 1) * totalSegs
  const idx = Math.min(totalSegs - 1, Math.floor(scaled))
  const frac = scaled - idx
  const [lng1, lat1] = coords[idx]
  const [lng2, lat2] = coords[idx + 1]
  const lng = lng1 + (lng2 - lng1) * frac
  const lat = lat1 + (lat2 - lat1) * frac
  const dLng = lng2 - lng1
  const dLat = lat2 - lat1
  const bearing = (Math.atan2(dLng, dLat) * 180) / Math.PI
  return { lng, lat, bearing }
}

/** Elemen DOM mobil pemantau 3D top-angle (bergaya navigasi 3D). */
function createPatrolCarElement(): HTMLDivElement {
  const el = document.createElement('div')
  el.style.width = '28px'
  el.style.height = '44px'
  el.style.pointerEvents = 'none'
  el.style.filter = 'drop-shadow(0 6px 8px rgba(15, 23, 42, 0.55))'
  el.innerHTML = `
    <svg viewBox="0 0 32 52" width="28" height="44" aria-hidden="true">
      <rect x="4" y="4" width="24" height="44" rx="9" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
      <path d="M7 16 Q16 12 25 16 L23 24 L9 24 Z" fill="#1e293b"/>
      <rect x="8.5" y="24" width="15" height="12" rx="3" fill="#ffffff"/>
      <path d="M9 37 L23 37 L24 42 Q16 44 8 42 Z" fill="#334155"/>
      <rect x="6" y="44" width="6" height="2.6" rx="1" fill="#ef4444"/>
      <rect x="20" y="44" width="6" height="2.6" rx="1" fill="#ef4444"/>
      <rect x="6.5" y="4.5" width="5" height="2.2" rx="1" fill="#bae6fd"/>
      <rect x="20.5" y="4.5" width="5" height="2.2" rx="1" fill="#bae6fd"/>
    </svg>
  `
  return el
}

/** Elemen DOM pin tetes air (teardrop) mungil & tajam sesuai referensi peta 3D. */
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
  btn.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)'
  btn.style.transformOrigin = '50% 90%'
  btn.style.transform = active ? 'scale(1.32) translateY(-3px)' : 'scale(1)'
  btn.style.zIndex = active ? '30' : '10'

  const w = 22
  const h = 28
  btn.innerHTML = `
    <span style="position:relative;display:block;width:${w}px;height:${h}px;filter:drop-shadow(0 4px 6px rgba(15,23,42,0.45));">
      ${
        active
          ? `<span style="position:absolute;left:50%;bottom:-3px;width:18px;height:18px;transform:translateX(-50%);border-radius:9999px;background:${color};opacity:0.35;"></span>`
          : ''
      }
      <svg viewBox="0 0 24 32" width="${w}" height="${h}" aria-hidden="true">
        <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 7.4 9.1 17.3 9.6 17.8.5.5 1.3.5 1.8 0 .5-.5 9.6-10.4 9.6-17.8 0-5.8-4.7-10.5-10.5-10.5Z" fill="${color}" stroke="#ffffff" stroke-width="1.8"/>
        <circle cx="12" cy="11.8" r="4.1" fill="#0f172a" fill-opacity="0.78"/>
        <circle cx="12" cy="11.8" r="1.9" fill="#ffffff"/>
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
  const [streetLevel, setStreetLevel] = useState(false)
  const [bearingDeg, setBearingDeg] = useState(-18)
  const paused = reduceMotion || userPaused

  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<Map<string, { marker: maplibregl.Marker; btn: HTMLButtonElement }>>(new Map())
  const carMarkerRef = useRef<maplibregl.Marker | null>(null)
  const themeRef = useRef(theme)

  const mappedReports = useMemo(
    () => reports.filter((r) => r.lat != null && r.lng != null),
    [reports],
  )
  const selected = useMemo(
    () => mappedReports.find((r) => r.id === selectedId) ?? null,
    [mappedReports, selectedId],
  )

  const counts = useMemo(() => {
    const active = mappedReports.filter(
      (r) => r.status === 'Terverifikasi' || r.status === 'Dalam Koordinasi' || r.status === 'Dalam Penanganan',
    ).length
    const done = mappedReports.filter((r) => r.status === 'Selesai').length
    return { total: mappedReports.length, active, done }
  }, [mappedReports])

  // Rute cyan menghubungkan koridor kota atau mengarah ke titik laporan terpilih
  const activeCorridor = useMemo<[number, number][]>(() => {
    if (!selected || selected.lng == null || selected.lat == null) return PALU_CIVIC_CORRIDOR
    return [
      [119.8768, -0.8885],
      [119.8764, -0.8955],
      [(119.8764 + selected.lng) / 2, (-0.8955 + selected.lat) / 2],
      [selected.lng, selected.lat],
    ]
  }, [selected])

  // Inisialisasi MapLibre 3D
  useEffect(() => {
    if (!gl || !containerRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildAppleMap3dStyle(themeRef.current, PALU_CIVIC_CORRIDOR),
      center: [119.8715, -0.894],
      zoom: 12.6,
      pitch: 54,
      bearing: -18,
      maxPitch: 70,
      minZoom: 10.5,
      maxZoom: 18.2,
      attributionControl: false,
    })

    map.on('rotate', () => {
      setBearingDeg(Math.round(map.getBearing()))
    })
    map.on('zoomend', () => {
      setStreetLevel(map.getZoom() >= 14.8)
    })

    const carEl = createPatrolCarElement()
    const carMarker = new maplibregl.Marker({
      element: carEl,
      rotationAlignment: 'map',
      pitchAlignment: 'map',
    })
      .setLngLat(PALU_CIVIC_CORRIDOR[0])
      .addTo(map)

    mapRef.current = map
    carMarkerRef.current = carMarker

    return () => {
      markersRef.current.forEach(({ marker }) => marker.remove())
      markersRef.current.clear()
      carMarker.remove()
      carMarkerRef.current = null
      map.remove()
      mapRef.current = null
    }
  }, [gl])

  // Sinkronisasi tema terang/gelap tanpa kehilangan posisi kamera
  useEffect(() => {
    themeRef.current = theme
    const map = mapRef.current
    if (!map) return
    map.setStyle(buildAppleMap3dStyle(theme, activeCorridor))
  }, [theme]) // eslint-disable-line react-hooks/exhaustive-deps

  // Perbarui geometri pita rute cyan saat laporan terpilih berubah
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const updateSrc = () => {
      const src = map.getSource('palu-corridor') as maplibregl.GeoJSONSource | undefined
      if (src) src.setData(buildCorridorGeoJson(activeCorridor))
    }
    if (map.isStyleLoaded()) {
      updateSrc()
    } else {
      map.once('styledata', updateSrc)
    }
  }, [activeCorridor])

  // Animasi mobil pemantau pada pita rute cyan
  useEffect(() => {
    if (paused) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const marker = carMarkerRef.current
      if (marker) {
        const progress = ((now - start) * 0.000045) % 1
        const { lng, lat, bearing } = sampleCorridor(activeCorridor, progress)
        marker.setLngLat([lng, lat])
        marker.setRotation(bearing)
      }
      raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [paused, activeCorridor])

  // Sinkronisasi marker pin tetes air laporan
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
          zoom: Math.max(map.getZoom(), 15.8),
          pitch: 62,
          bearing: 20,
          duration: reduceMotion ? 0 : 950,
        })
      })
      const marker = new maplibregl.Marker({ element: btn, anchor: 'bottom' })
        .setLngLat([r.lng!, r.lat!])
        .addTo(map)
      markersRef.current.set(r.id, { marker, btn })
    }
  }, [mappedReports, selectedId, onSelect, reduceMotion])

  // Transisi kamera mengikuti tombol preset (Menyeluruh = Satu Palu, Teluk Palu, Fokus Titik)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const dur = reduceMotion ? 0 : 1050

    if (preset === 'bay') {
      map.flyTo({
        center: [119.8735, -0.8835],
        zoom: 15.1,
        pitch: 60,
        bearing: -28,
        duration: dur,
      })
      return
    }

    if (preset === 'focus' && selected && selected.lng != null && selected.lat != null) {
      map.flyTo({
        center: [selected.lng, selected.lat],
        zoom: 16.2,
        pitch: 62,
        bearing: 24,
        duration: dur,
      })
      return
    }

    // 'overview': Tampilkan Satu Kota Palu secara utuh dalam perspektif 3D
    map.flyTo({
      center: [119.8715, -0.894],
      zoom: 12.6,
      pitch: 54,
      bearing: -18,
      duration: dur,
    })
  }, [preset, selected, reduceMotion])

  const toggleZoomDepth = () => {
    const map = mapRef.current
    if (!map) return
    const dur = reduceMotion ? 0 : 950
    if (streetLevel) {
      map.flyTo({
        center: [119.8715, -0.894],
        zoom: 12.6,
        pitch: 54,
        bearing: -18,
        duration: dur,
      })
    } else {
      const targetCenter: [number, number] =
        selected && selected.lng != null && selected.lat != null
          ? [selected.lng, selected.lat]
          : [119.8768, -0.8952]
      map.flyTo({
        center: targetCenter,
        zoom: 16.1,
        pitch: 62,
        bearing: -24,
        duration: dur,
      })
    }
  }

  const resetNorth = () => {
    const map = mapRef.current
    if (!map) return
    map.easeTo({ bearing: 0, pitch: 56, duration: reduceMotion ? 0 : 600 })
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
      className={`relative overflow-hidden rounded-2xl border border-slate-700/50 bg-[#232e42] shadow-soft ${className}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Kartu HUD Kiri Atas bergaya navigasi 3D (transparan hijau-teal) */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-[240px] sm:max-w-[270px]">
        <div className="pointer-events-auto rounded-2xl border border-teal-300/30 bg-gradient-to-br from-teal-600/92 to-emerald-800/92 px-3.5 py-2.5 text-white shadow-lift backdrop-blur-md">
          {selected ? (
            <>
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-teal-100">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  {selected.code}
                </span>
                <span className="truncate rounded-full bg-black/25 px-2 py-0.5 text-[10px]">
                  {selected.area}
                </span>
              </div>
              <p className="mt-1 truncate font-display text-sm font-extrabold leading-snug">
                {selected.publicLocationLabel || selected.title}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-teal-100/90">{selected.status}</p>
            </>
          ) : (
            <>
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-teal-100">
                <Layers3 className="size-3.5 shrink-0" aria-hidden="true" />
                Kota Palu · Peta Vektor 3D
              </p>
              <p className="mt-0.5 font-display text-sm font-extrabold leading-snug">
                {streetLevel ? 'Tampilan Jalan & Gedung 3D' : 'Bentang Satu Kota Palu'}
              </p>
              <p className="mt-0.5 text-[11px] text-teal-100/90">
                Klik pin laporan untuk zoom ke gedung 3D
              </p>
            </>
          )}
        </div>
      </div>

      {/* Kontrol Kanan Atas: Satu Palu <-> Jalan 3D, Kompas N, dan Jeda */}
      <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleZoomDepth}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/80 px-3.5 py-1 text-xs font-extrabold text-white shadow-soft backdrop-blur-md transition-colors hover:bg-slate-900 sm:min-h-9"
          >
            {streetLevel ? 'Satu Palu' : 'Jalan 3D'}
          </button>

          <button
            type="button"
            onClick={resetNorth}
            aria-label="Arahkan peta ke Utara"
            title="Reset arah Utara"
            className="grid size-11 cursor-pointer place-items-center rounded-full border border-white/15 bg-slate-950/80 text-xs font-extrabold text-white shadow-soft backdrop-blur-md transition-colors hover:bg-slate-900 sm:size-9"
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
              aria-label={userPaused ? 'Putar animasi kendaraan 3D' : 'Jeda animasi kendaraan 3D'}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-slate-950/80 px-3.5 py-1 text-xs font-bold text-white shadow-soft backdrop-blur-md transition-colors hover:bg-slate-900 sm:min-h-9"
            >
              {userPaused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
              <span className="hidden sm:inline">{userPaused ? 'Putar' : 'Jeda'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Bar Telemetri Kiri Bawah bergaya frosted gelap */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-center gap-4 rounded-2xl border border-white/12 bg-slate-950/82 px-4 py-2 text-white shadow-lift backdrop-blur-md">
        <div className="text-center">
          <p className="font-display text-sm font-extrabold tabular-nums">{counts.total}</p>
          <p className="text-[10px] font-semibold text-slate-300">titik</p>
        </div>
        <div className="text-center">
          <p className="font-display text-sm font-extrabold text-emerald-400 tabular-nums">{counts.active}</p>
          <p className="text-[10px] font-semibold text-emerald-300/90">aktif</p>
        </div>
        <div className="text-center">
          <p className="font-display text-sm font-extrabold text-sky-300 tabular-nums">{counts.done}</p>
          <p className="text-[10px] font-semibold text-slate-300">selesai</p>
        </div>
      </div>

      {/* Atribusi ringkas OSM di Kanan Bawah */}
      <div className="pointer-events-none absolute right-3 bottom-3 z-10 rounded-lg bg-slate-950/65 px-2 py-0.5 text-[10px] font-medium text-slate-300 backdrop-blur-sm">
        OpenStreetMap 3D
      </div>
    </div>
  )
}
