import { statusHex } from '../../data'
import { fmt, type Report } from '../../lib/store'
import { StatusBadge } from '../ui'
import { Panel } from './Panel'

export function AdminQueueTable({
  reports,
  selectedId,
  onSelect,
}: {
  reports: Report[]
  selectedId: string | null
  onSelect: (r: Report) => void
}) {
  return (
    <Panel
      title="Antrean laporan masuk"
      subtitle="Pilih baris untuk menindaklanjuti atau mengubah status"
      aside={<span className="font-mono font-semibold text-navy tabular-nums">{reports.length} laporan</span>}
      className="lg:col-span-7"
    >
      {reports.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
              <tr>
                <th className="pb-3 font-semibold">Kode &amp; Lokasi</th>
                <th className="pb-3 font-semibold">Kecamatan</th>
                <th className="pb-3 font-semibold">Status</th>
                <th className="pb-3 text-right font-semibold">Tanggal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {reports.map((r) => {
                const active = r.id === selectedId
                return (
                  <tr
                    key={r.id}
                    onClick={() => onSelect(r)}
                    className={`cursor-pointer transition-colors ${active ? 'bg-haze/80' : 'hover:bg-cloud/70 dark:hover:bg-slate-800/50'}`}
                  >
                    <td className="max-w-0 py-3.5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <span className="h-6 w-1 shrink-0 rounded-full" style={{ background: statusHex[r.status], opacity: active ? 1 : 0.35 }} aria-hidden="true" />
                        <div className="min-w-0">
                          <span className="block truncate font-semibold text-navy">{r.title}</span>
                          <span className="font-mono text-xs text-muted">{r.code} · {r.category}</span>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-3 text-xs font-medium text-muted">{r.area}</td>
                    <td className="whitespace-nowrap py-3.5 pr-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="whitespace-nowrap py-3.5 text-right font-mono text-xs text-muted tabular-nums">{fmt(r.createdAt)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-8 text-center text-sm text-muted">Tidak ada laporan yang cocok dengan filter.</p>
      )}
    </Panel>
  )
}
