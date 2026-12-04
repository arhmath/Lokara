import { statusHex } from '../../data'
import { fmt, type Report } from '../../lib/store'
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
      aside={<span className="tabular-nums">{reports.length} laporan ditampilkan</span>}
      className="lg:col-span-7"
    >
      {reports.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="pb-2 font-medium">Kode &amp; Lokasi</th>
                <th className="pb-2 font-medium">Kecamatan</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 text-right font-medium">Tanggal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {reports.map((r) => {
                const active = r.id === selectedId
                return (
                  <tr
                    key={r.id}
                    onClick={() => onSelect(r)}
                    className={`cursor-pointer transition-colors ${active ? 'bg-haze' : 'hover:bg-cloud'}`}
                  >
                    <td className="max-w-0 py-3 pr-3">
                      <span className="block truncate font-semibold text-navy">{r.title}</span>
                      <span className="font-mono text-xs text-muted">{r.code} · {r.category}</span>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 text-xs font-medium text-muted">{r.area}</td>
                    <td className="whitespace-nowrap py-3 pr-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <span className="size-2 rounded-full" style={{ background: statusHex[r.status] }} aria-hidden="true" />
                        {r.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-3 text-right text-xs text-muted tabular-nums">{fmt(r.createdAt)}</td>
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
