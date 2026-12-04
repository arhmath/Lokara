import { Link } from 'react-router-dom'
import { statusHex, type Status } from '../../data'
import type { Report } from '../../lib/store'
import { Panel } from './Panel'

const DAY = 864e5
const belumSelesai: Status[] = ['Menunggu Verifikasi', 'Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan']

export function WaitingTable({
  items,
  selectedId,
  onSelect,
  base,
}: {
  items: Report[]
  selectedId: string | null
  onSelect: (r: Report) => void
  base: string
}) {
  const now = Date.now()
  const rows = items
    .filter((r) => belumSelesai.includes(r.status))
    .map((r) => ({ r, age: Math.max(0, Math.floor((now - new Date(r.createdAt).getTime()) / DAY)) }))
    .sort((a, b) => b.age - a.age)
    .slice(0, 6)

  return (
    <Panel
      title="Pantauan laporan aktif Kota Palu"
      aside={<Link to={`${base}/reports`} className="font-semibold text-civic hover:underline">Lihat semua</Link>}
      className="lg:col-span-7"
    >
      {rows.length ? (
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Laporan yang belum selesai di Kota Palu</caption>
          <thead className="text-xs text-muted">
            <tr>
              <th className="pb-2 font-medium">Laporan</th>
              <th className="pb-2 font-medium">Status</th>
              <th className="pb-2 text-right font-medium">Usia</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(({ r, age }) => {
              const active = r.id === selectedId
              return (
                <tr key={r.id} onClick={() => onSelect(r)} className={`group cursor-pointer transition-colors ${active ? 'bg-haze/70' : 'hover:bg-cloud'}`}>
                  <td className="max-w-0 py-3 pr-3">
                    <span className="block truncate font-semibold text-navy group-hover:text-civic">{r.title}</span>
                    <span className="text-xs text-muted">{r.code} · {r.area}</span>
                  </td>
                  <td className="whitespace-nowrap py-3 pr-3">
                    <span className="inline-flex items-center gap-2">
                      <span className="size-2 rounded-full" style={{ background: statusHex[r.status] }} aria-hidden="true" />
                      {r.status}
                    </span>
                  </td>
                  <td className={`whitespace-nowrap py-3 text-right font-semibold tabular-nums ${age >= 7 ? 'text-amber-700' : ''}`}>{age} hari</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      ) : (
        <p className="py-6 text-center text-muted">Tidak ada laporan yang sedang menunggu.</p>
      )}
    </Panel>
  )
}
