import { Link } from 'react-router-dom'
import { statusHex, type Status } from '../../data'
import type { Report } from '../../lib/store'
import { StatusBadge } from '../ui'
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
      subtitle="Klik baris untuk memfokuskan peta & miniatur 3D"
      aside={<Link to={`${base}/reports`} className="font-semibold text-civic hover:underline">Lihat semua</Link>}
      className="lg:col-span-7"
    >
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Laporan yang belum selesai di Kota Palu</caption>
            <thead className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
              <tr>
                <th className="pb-3 font-semibold">Laporan</th>
                <th className="pb-3 font-semibold">Status</th>
                <th className="pb-3 text-right font-semibold">Usia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ r, age }) => {
                const active = r.id === selectedId
                return (
                  <tr
                    key={r.id}
                    onClick={() => onSelect(r)}
                    className={`group cursor-pointer transition-colors ${active ? 'bg-haze/75' : 'hover:bg-cloud/70 dark:hover:bg-slate-800/50'}`}
                  >
                    <td className="max-w-0 py-3.5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <span className="h-6 w-1 shrink-0 rounded-full transition-opacity" style={{ background: statusHex[r.status], opacity: active ? 1 : 0.35 }} aria-hidden="true" />
                        <div className="min-w-0">
                          <span className="block truncate font-semibold text-navy group-hover:text-civic">{r.title}</span>
                          <span className="font-mono text-xs text-muted">{r.code} · {r.area}</span>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className={`whitespace-nowrap py-3.5 text-right font-display font-bold tabular-nums ${age >= 7 ? 'text-amber-600 dark:text-amber-400' : 'text-navy'}`}>
                      {age} hari
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-6 text-center text-muted">Tidak ada laporan yang sedang menunggu.</p>
      )}
    </Panel>
  )
}
