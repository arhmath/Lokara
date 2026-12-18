import { useState } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react'
import { statusHex } from '../../data'
import { fmt, type Report } from '../../lib/store'
import { EmptyCityArt } from './CivicIllustrations'
import { PriorityBadge, StatusBadge, inputCls } from '../ui'
import { Panel } from './Panel'

const PAGE_SIZE = 10

function buildPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages: Array<number | 'ellipsis'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push('ellipsis')
  for (let p = start; p <= end; p++) pages.push(p)
  if (end < total - 1) pages.push('ellipsis')
  pages.push(total)
  return pages
}

export function AdminQueueTable({
  reports,
  pendingCount,
  selectedId,
  onSelect,
  onResetFilters,
}: {
  reports: Report[]
  pendingCount?: number
  selectedId: string | null
  onSelect: (r: Report) => void
  onResetFilters?: () => void
}) {
  const [page, setPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(reports.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const startIdx = (currentPage - 1) * PAGE_SIZE
  const endIdx = Math.min(startIdx + PAGE_SIZE, reports.length)
  const visibleReports = reports.slice(startIdx, endIdx)
  const waitingCount = pendingCount ?? reports.filter((r) => r.status === 'Menunggu Verifikasi').length
  return (
    <Panel
      title={
        <span className="inline-flex flex-wrap items-center gap-2">
          <AlertCircle className="size-4 shrink-0 text-coral" aria-hidden="true" />
          <span>Antrean Laporan Masuk</span>
          {waitingCount > 0 && (
            <span
              title={`${waitingCount} laporan berstatus Menunggu Verifikasi`}
              className="inline-flex items-center rounded-full bg-coral px-2 py-0.5 text-[11px] font-extrabold text-white tabular-nums"
            >
              {waitingCount} menunggu verifikasi
            </span>
          )}
        </span>
      }
      subtitle="Pilih laporan untuk diperiksa pada meja verifikasi"
      accentTop="coral"
      aside={<span className="font-bold text-navy tabular-nums">{reports.length} laporan</span>}
      className="min-w-0 xl:col-span-7"
    >
      {reports.length ? (
        <>
          {/* Di HP/tablet (< xl), tampilkan 1 dropdown ringkas agar meja verifikasi di bawah langsung terjangkau tanpa scroll panjang */}
          <div className="xl:hidden">
            <label htmlFor="adm-queue-select" className="mb-1.5 block text-xs font-bold text-navy">
              Pilih laporan untuk diverifikasi ({reports.length})
            </label>
            <select
              id="adm-queue-select"
              value={selectedId ?? ''}
              onChange={(e) => {
                const target = reports.find((r) => r.id === e.target.value)
                if (target) onSelect(target)
              }}
              className={`${inputCls} text-xs font-semibold`}
            >
              {reports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.status} · {r.title} ({r.area})
                </option>
              ))}
            </select>
          </div>

          <ul className="hidden space-y-3 xl:block" aria-label="Daftar antrean laporan masuk">
            {visibleReports.map((r) => {
              const active = r.id === selectedId
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(r)}
                    aria-pressed={active}
                    className={`group flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                      active
                        ? 'border-orange-300 bg-orange-50/85 shadow-sm dark:border-orange-700/70 dark:bg-orange-950/35'
                        : 'border-line/80 bg-cloud/35 hover:border-civic/45 hover:bg-white dark:border-slate-800 dark:bg-slate-900/50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span
                      className="mt-1 h-10 w-1.5 shrink-0 rounded-full transition-opacity"
                      style={{ background: statusHex[r.status], opacity: active ? 1 : 0.55 }}
                      aria-hidden="true"
                    />

                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <h3 className="font-display text-[15px] font-bold leading-snug text-navy group-hover:text-civic">
                          {r.title}
                        </h3>
                        <span className="shrink-0 text-xs font-semibold text-muted tabular-nums">
                          {fmt(r.createdAt)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
                        <strong className="font-extrabold text-civic tabular-nums">{r.code}</strong>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-navy">{r.area}</span>
                        <span aria-hidden="true">·</span>
                        <span>{r.category}</span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={r.status} />
                          <PriorityBadge priority={r.priority} />
                        </div>
                        {r.responsibleParty && (
                          <span className="text-[11px] font-medium text-muted">
                            Unit: {r.responsibleParty}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>

          {totalPages > 1 && (
            <nav
              aria-label="Navigasi halaman antrean laporan"
              className="mt-4 hidden items-center justify-between gap-3 border-t border-line/80 pt-4 xl:flex dark:border-slate-800"
            >
              <p className="text-xs font-medium text-muted tabular-nums">
                Menampilkan <strong className="font-bold text-navy">{startIdx + 1}-{endIdx}</strong> dari{' '}
                <strong className="font-bold text-navy">{reports.length}</strong> laporan
              </p>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, Math.min(p, totalPages) - 1))}
                  disabled={currentPage <= 1}
                  aria-label="Halaman sebelumnya"
                  className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-xl border border-line bg-white px-2 text-navy transition-colors hover:border-civic hover:text-civic disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>

                {buildPageNumbers(currentPage, totalPages).map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span key={`e-${idx}`} className="px-1.5 text-xs font-bold text-muted" aria-hidden="true">
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPage(item)}
                      aria-current={item === currentPage ? 'page' : undefined}
                      aria-label={`Halaman ${item}`}
                      className={`inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-xl border px-2.5 text-xs font-bold tabular-nums transition-colors ${
                        item === currentPage
                          ? 'border-civic bg-civic text-white shadow-sm'
                          : 'border-line bg-white text-navy hover:border-civic hover:text-civic dark:border-slate-700 dark:bg-slate-900'
                      }`}
                    >
                      {item}
                    </button>
                  ),
                )}

                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, Math.min(p, totalPages) + 1))}
                  disabled={currentPage >= totalPages}
                  aria-label="Halaman berikutnya"
                  className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-xl border border-line bg-white px-2 text-navy transition-colors hover:border-civic hover:text-civic disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
        </>
      ) : (
        <div className="py-6 text-center">
          <EmptyCityArt />
          <p className="mt-3 font-display text-base font-bold text-navy">
            Tidak ada laporan yang cocok dengan penyaring
          </p>
          <p className="mt-1 text-xs text-muted">
            Ubah pilihan kecamatan, kategori, prioritas, atau status untuk menampilkan kembali antrean.
          </p>
          {onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 min-h-11 rounded-xl border border-line bg-cloud px-4 py-2 text-xs font-bold text-navy hover:border-civic hover:text-civic sm:min-h-10 dark:bg-slate-800"
            >
              Reset Semua Penyaring
            </button>
          )}
        </div>
      )}
    </Panel>
  )
}
