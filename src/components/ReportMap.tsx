import { useEffect, useRef } from 'react'
import { Map, Marker, NavigationControl, Popup, type MapMouseEvent, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { statusHex } from '../data'
import type { Report } from '../lib/store'

export const PALU: [number, number] = [-0.8917, 119.8707]

const CARTO_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    basemap: {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
      ],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    },
  },
  layers: [{ id: 'basemap-layer', type: 'raster', source: 'basemap' }],
}

const OSM_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'osm-layer', type: 'raster', source: 'osm' }],
}

function makePin(color: string, size = 18, active = false): HTMLButtonElement {
  const el = document.createElement('button')
  el.type = 'button'
  el.style.width = `${size}px`
  el.style.height = `${size}px`
  el.style.borderRadius = '9999px'
  el.style.background = color
  el.style.border = '3px solid #ffffff'
  el.style.cursor = 'pointer'
  el.style.boxShadow = active
    ? '0 0 0 5px rgba(37,99,235,0.32), 0 4px 12px rgba(23,43,77,0.45)'
    : '0 2px 8px rgba(23,43,77,0.4)'
  el.style.transition = 'transform 160ms ease, box-shadow 160ms ease'
  return el
}

export function ReportMap({
  reports,
  className = '',
  zoom = 12,
  center = PALU,
  selectedId = null,
  onSelect,
}: {
  reports: Report[]
  className?: string
  zoom?: number
  center?: [number, number]
  selectedId?: string | null
  onSelect?: (r: Report) => void
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<Map | null>(null)
  const markersRef = useRef<Marker[]>([])
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect

  useEffect(() => {
    if (!boxRef.current) return
    const map = new Map({
      container: boxRef.current,
      style: CARTO_STYLE,
      center: [center[1], center[0]],
      zoom,
      pitch: 24,
      attributionControl: {},
    })
    let fellBack = false
    map.on('error', () => {
      if (!fellBack) {
        fellBack = true
        map.setStyle(OSM_STYLE)
      }
    })
    map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right')
    mapRef.current = map
    return () => {
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((m) => m.remove())
    markersRef.current = reports.map((r) => {
      const active = r.id === selectedId
      const el = makePin(statusHex[r.status], active ? 24 : 18, active)
      el.setAttribute('aria-label', `${r.code} · ${r.title}`)

      const popup = new Popup({ offset: 14, closeButton: false }).setHTML(
        `<div style="font-family:var(--font-sans);min-width:170px">
          <p style="font-weight:700;margin:0;color:#172b4d">${r.code} · ${r.title}</p>
          <p style="margin:4px 0;font-size:12px;color:#475569">${r.area} · ${r.status}</p>
          <a href="/reports/${r.id}" style="font-size:12px;font-weight:600;color:#2563eb;text-decoration:none">Lihat detail →</a>
        </div>`,
      )

      el.addEventListener('click', () => {
        onSelectRef.current?.(r)
      })

      return new Marker({ element: el })
        .setLngLat([r.lng, r.lat])
        .setPopup(popup)
        .addTo(map)
    })
  }, [reports, selectedId])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const sel = reports.find((r) => r.id === selectedId)
    if (sel) {
      map.flyTo({ center: [sel.lng, sel.lat], zoom: Math.max(zoom, 14), pitch: 30, duration: 750 })
    } else {
      map.flyTo({ center: [center[1], center[0]], zoom, pitch: 24, duration: 650 })
    }
  }, [selectedId, center, zoom, reports])

  return <div ref={boxRef} className={`overflow-hidden rounded-2xl border border-line shadow-soft ${className}`} />
}

export function LocationPicker({
  value,
  onChange,
  className = '',
}: {
  value: [number, number] | null
  onChange: (p: [number, number]) => void
  className?: string
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<Map | null>(null)
  const markerRef = useRef<Marker | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    if (!boxRef.current) return
    const init = value ?? PALU
    const map = new Map({
      container: boxRef.current,
      style: CARTO_STYLE,
      center: [init[1], init[0]],
      zoom: value ? 15.5 : 13,
      pitch: 18,
    })
    let fellBack = false
    map.on('error', () => {
      if (!fellBack) {
        fellBack = true
        map.setStyle(OSM_STYLE)
      }
    })
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    map.getCanvas().style.cursor = 'crosshair'
    map.on('click', (e: MapMouseEvent) => {
      onChangeRef.current([e.lngLat.lat, e.lngLat.lng])
    })
    mapRef.current = map
    return () => {
      markerRef.current?.remove()
      markerRef.current = null
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!value) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    if (!markerRef.current) {
      markerRef.current = new Marker({ element: makePin('#35b779', 24, true) })
        .setLngLat([value[1], value[0]])
        .addTo(map)
    } else {
      markerRef.current.setLngLat([value[1], value[0]])
    }
    map.flyTo({ center: [value[1], value[0]], zoom: Math.max(map.getZoom(), 15), duration: 600 })
  }, [value])

  return <div ref={boxRef} className={`overflow-hidden rounded-2xl border border-line shadow-soft ${className}`} />
}
