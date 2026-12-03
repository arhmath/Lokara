import { MapContainer, Marker, Popup, TileLayer, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { Link } from 'react-router-dom'
import 'leaflet/dist/leaflet.css'
import { statusHex } from '../data'
import type { Report } from '../lib/store'

const DIY: [number, number] = [-7.797, 110.37]
const dot = (c: string, s = 18) =>
  L.divIcon({ className: '', iconSize: [s, s], iconAnchor: [s / 2, s / 2],
    html: `<span style="display:block;width:${s}px;height:${s}px;border-radius:50%;background:${c};border:3px solid #fff;box-shadow:0 2px 8px rgba(23,43,77,.45);animation:pop .55s cubic-bezier(.34,1.56,.64,1) both"></span>` })

export function ReportMap({ reports, className = '', zoom = 11, center = DIY }: { reports: Report[]; className?: string; zoom?: number; center?: [number, number] }) {
  return (
    <MapContainer center={center} zoom={zoom} className={`rounded-2xl border border-line shadow-soft ${className}`} scrollWheelZoom>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {reports.map((r) => (
        <Marker key={r.id} position={[r.lat, r.lng]} icon={dot(statusHex[r.status])} title={`${r.code} · ${r.status}`}>
          <Popup>
            <p className="font-bold">{r.code} · {r.title}</p>
            <p className="my-1">{r.status}</p>
            <Link to={`/reports/${r.id}`} className="font-semibold text-civic">Lihat detail</Link>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}

function Clicker({ onPick }: { onPick: (p: [number, number]) => void }) {
  useMapEvents({ click: (e) => onPick([e.latlng.lat, e.latlng.lng]) })
  return null
}

export function LocationPicker({ value, onChange, className = '' }: { value: [number, number] | null; onChange: (p: [number, number]) => void; className?: string }) {
  return (
    <MapContainer center={value ?? DIY} zoom={value ? 16 : 12} className={`rounded-2xl border border-line shadow-soft ${className}`} key={value ? 'set' : 'unset'}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Clicker onPick={onChange} />
      {value && <Marker position={value} icon={dot('#35b779', 24)} />}
    </MapContainer>
  )
}
