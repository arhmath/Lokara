import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { MapMouseEvent } from 'maplibre-gl'
import {
  Map,
  MapControls,
  MapMarker,
  MarkerContent,
  MarkerPopup,
  MarkerTooltip,
  useMap,
} from '@/components/ui/map'
import { statusHex } from '../data'
import type { Report } from '../lib/store'
import { useTheme } from '../lib/theme'

export const PALU: [number, number] = [-0.8917, 119.8707]

function FlyToSelected({
  reports,
  selectedId,
  center,
  zoom,
}: {
  reports: Report[]
  selectedId: string | null
  center: [number, number]
  zoom: number
}) {
  const { map, isLoaded } = useMap()
  const prevSelectedRef = useRef<string | null>(selectedId)

  useEffect(() => {
    if (!map || !isLoaded) return
    if (prevSelectedRef.current === selectedId) return
    prevSelectedRef.current = selectedId
    const sel = reports.find((r) => r.id === selectedId)
    if (sel && sel.lat != null && sel.lng != null) {
      map.flyTo({ center: [sel.lng, sel.lat], zoom: Math.max(zoom, 14), pitch: 30, duration: 750 })
    } else {
      map.flyTo({ center: [center[1], center[0]], zoom, pitch: 24, duration: 650 })
    }
  }, [map, isLoaded, selectedId, center, zoom, reports])

  return null
}

function ClickToPick({ onPick, value }: { onPick: (p: [number, number]) => void; value: [number, number] | null }) {
  const { map, isLoaded } = useMap()
  const onPickRef = useRef(onPick)
  onPickRef.current = onPick

  useEffect(() => {
    if (!map || !isLoaded) return
    map.getCanvas().style.cursor = 'crosshair'
    const handler = (e: MapMouseEvent) => {
      onPickRef.current([e.lngLat.lat, e.lngLat.lng])
    }
    map.on('click', handler)
    return () => {
      map.off('click', handler)
    }
  }, [map, isLoaded])

  useEffect(() => {
    if (!map || !isLoaded || !value) return
    map.flyTo({ center: [value[1], value[0]], zoom: Math.max(map.getZoom(), 15), duration: 600 })
  }, [map, isLoaded, value])

  return null
}

export function ReportMap({
  reports,
  className = '',
  zoom = 12,
  center = PALU,
  selectedId = null,
  onSelect,
  detailBase = '/reports',
}: {
  reports: Report[]
  className?: string
  zoom?: number
  center?: [number, number]
  selectedId?: string | null
  onSelect?: (r: Report) => void
  detailBase?: string
}) {
  const { theme } = useTheme()
  const geoReports = reports.filter((r): r is Report & { lat: number; lng: number } => r.lat != null && r.lng != null)
  return (
    <div className={`overflow-hidden rounded-2xl border border-line shadow-soft ${className}`}>
      <Map theme={theme} center={[center[1], center[0]]} zoom={zoom} pitch={24} cooperativeGestures>
        <MapControls position="top-right" showZoom showCompass />
        <FlyToSelected reports={geoReports} selectedId={selectedId} center={center} zoom={zoom} />
        {geoReports.map((r) => {
          const active = r.id === selectedId
          return (
            <MapMarker
              key={r.id}
              longitude={r.lng}
              latitude={r.lat}
              onClick={() => onSelect?.(r)}
            >
              <MarkerContent>
                <div
                  className="rounded-full border-2 border-white transition-transform duration-150 hover:scale-110"
                  style={{
                    width: active ? 22 : 16,
                    height: active ? 22 : 16,
                    background: statusHex[r.status],
                    boxShadow: active
                      ? '0 0 0 5px rgba(37,99,235,0.32), 0 4px 12px rgba(23,43,77,0.45)'
                      : '0 2px 8px rgba(23,43,77,0.4)',
                  }}
                />
              </MarkerContent>
              <MarkerTooltip>
                <span className="font-semibold">{r.code}</span> · {r.area}
              </MarkerTooltip>
              <MarkerPopup>
                <div className="min-w-[175px] space-y-1">
                  <p className="text-xs font-bold text-navy">{r.code} · {r.title}</p>
                  <p className="text-xs text-muted">{r.area} · {r.status}</p>
                  <Link to={`${detailBase}/${r.id}`} className="inline-block pt-1 text-xs font-semibold text-civic hover:underline">
                    Buka rincian laporan
                  </Link>
                </div>
              </MarkerPopup>
            </MapMarker>
          )
        })}
      </Map>
    </div>
  )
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
  const { theme } = useTheme()
  const init = value ?? PALU
  return (
    <div className={`overflow-hidden rounded-2xl border border-line shadow-soft ${className}`}>
      <Map theme={theme} center={[init[1], init[0]]} zoom={value ? 15.5 : 13} pitch={18} cooperativeGestures>
        <MapControls position="top-right" showZoom showLocate onLocate={(c) => onChange([c.latitude, c.longitude])} />
        <ClickToPick onPick={onChange} value={value} />
        {value && (
          <MapMarker longitude={value[1]} latitude={value[0]}>
            <MarkerContent>
              <div
                className="size-6 rounded-full border-2 border-white"
                style={{
                  background: '#35b779',
                  boxShadow: '0 0 0 5px rgba(53,183,121,0.3), 0 4px 12px rgba(23,43,77,0.4)',
                }}
              />
            </MarkerContent>
          </MapMarker>
        )}
      </Map>
    </div>
  )
}
