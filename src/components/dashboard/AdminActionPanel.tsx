import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { allStatuses, type Status } from '../../data'
import type { Report } from '../../lib/store'
import { StatusBadge, btnPrimary, inputCls } from '../ui'
import { Panel } from './Panel'

export function AdminActionPanel({
  selected,
  nextStatus,
  onChangeStatus,
  note,
  onChangeNote,
  savedMsg,
  onSave,
}: {
  selected: Report | null
  nextStatus: Status
  onChangeStatus: (s: Status) => void
  note: string
  onChangeNote: (v: string) => void
  savedMsg: string
  onSave: (e: FormEvent) => void
}) {
  return (
    <Panel title="Tindak lanjut laporan" className="lg:col-span-5">
      <AnimatePresence mode="wait">
        {selected ? (
          <motion.div
            key={selected.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-civic">{selected.code}</span>
              <StatusBadge status={selected.status} />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold leading-snug text-navy">{selected.title}</h3>
              <p className="mt-1 text-xs text-muted">{selected.area} · {selected.category}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{selected.description}</p>
            </div>

            {selected.photo && (
              <img src={selected.photo} alt={`Foto ${selected.title}`} className="h-36 w-full rounded-2xl object-cover" />
            )}

            <form onSubmit={onSave} className="space-y-3 border-t border-line pt-4">
              <div>
                <label htmlFor="next-status" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                  Ubah status
                </label>
                <select
                  id="next-status"
                  value={nextStatus}
                  onChange={(e) => onChangeStatus(e.target.value as Status)}
                  className={inputCls}
                >
                  {allStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="admin-note" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                  Catatan tindak lanjut
                </label>
                <textarea
                  id="admin-note"
                  rows={2}
                  value={note}
                  onChange={(e) => onChangeNote(e.target.value)}
                  placeholder="Mis. Tim PUPR Kota Palu dijadwalkan survei besok pagi."
                  className={inputCls}
                />
              </div>
              {savedMsg && (
                <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                  {savedMsg}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link to={`/reports/${selected.id}`} className="text-xs font-semibold text-civic hover:underline">
                  Buka halaman detail →
                </Link>
                <motion.button whileTap={{ scale: 0.97 }} type="submit" className={btnPrimary}>
                  Simpan tindak lanjut
                </motion.button>
              </div>
            </form>
          </motion.div>
        ) : (
          <p className="py-8 text-center text-sm text-muted">Pilih laporan dari tabel atau peta untuk menindaklanjuti.</p>
        )}
      </AnimatePresence>
    </Panel>
  )
}
