import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, Building2, CheckCircle2 } from 'lucide-react'
import { DashboardShell } from '../components/dashboard/DashboardShell'
import { CategoryIsoArt } from '../components/dashboard/CivicIllustrations'
import { Tilt } from '../components/fx'
import { Page, PriorityBadge, Stepper, StatusBadge, btnGhost, card } from '../components/ui'
import { ReportMap } from '../components/ReportMap'
import { fmt, fmtDateTime, loadReports, subscribeReports } from '../lib/store'

export default function Detail() {
  const { id } = useParams()
  const loc = useLocation()
  const created = (loc.state as { created?: boolean } | null)?.created
  const inCitizenShell = loc.pathname.startsWith('/dashboard/')
  const inAdminShell = loc.pathname.startsWith('/admin/')

  const [, setTick] = useState(0)
  useEffect(() => subscribeReports(() => setTick((t) => t + 1)), [])

  const r = loadReports().find((x) => x.id === id)

  if (!r) {
    const missingBody = (
      <div className={`${card} p-6`}>
        <p className="text-sm text-muted">Kode laporan mungkin salah atau data demo baru saja direset.</p>
        <Link
          to={inAdminShell ? '/admin/reports' : inCitizenShell ? '/dashboard/reports' : '/reports'}
          className={`${btnGhost} mt-4 !px-4 !py-2.5 text-sm`}
        >
          Kembali ke Daftar Laporan
        </Link>
      </div>
    )

    if (inCitizenShell || inAdminShell) {
      return (
        <DashboardShell role={inAdminShell ? 'admin' : 'citizen'} title="Laporan Tidak Ditemukan">
          {missingBody}
        </DashboardShell>
      )
    }

    return (
      <Page title="Laporan tidak ditemukan" intro="Kode laporan mungkin salah atau laporan sudah dihapus.">
        <Link to="/reports" className={btnGhost}>
          Lihat semua laporan
        </Link>
      </Page>
    )
  }

  const content = (
    <>
      {created && (
        <motion.div
          role="status"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-7 grid overflow-hidden rounded-3xl border border-emerald-200 bg-[#f2fbf6] shadow-sm dark:border-emerald-900/60 dark:bg-slate-900 sm:grid-cols-2"
        >
          <div className="p-6 sm:p-8">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-progress-deep">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Laporan Berhasil Diterima Sistem
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold tracking-tight text-navy tabular-nums sm:text-4xl">
              {r.code}
            </p>
            <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-muted">
              Simpan kode ini untuk pelacakan. Admin akan memeriksa kelengkapan awal sebelum berkoordinasi dengan unit terkait.
            </p>
          </div>
          <div className="flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-[290px] overflow-hidden rounded-2xl border border-emerald-200/80 bg-[#f2fbf6] shadow-soft dark:border-slate-700"
            >
              <motion.img
                src="/report-confirmed-3d.jpg"
                alt="Ilustrasi 3D laporan fasilitas publik terverifikasi sistem"
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                className="aspect-[4/3] w-full object-cover"
              />
            </motion.div>
          </div>
        </motion.div>
      )}

      <div className="mb-6">
        <Stepper status={r.status} />
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <StatusBadge status={r.status} />
            <PriorityBadge priority={r.priority} />
            {r.demo && (
              <span className="rounded-full border border-line bg-cloud px-3 py-1 text-xs font-bold text-muted dark:bg-slate-800">
                Data simulasi Kota Palu
              </span>
            )}
            {r.duplicateOf && (
              <span className="rounded-full border border-line bg-cloud px-3 py-1 text-xs font-bold text-navy dark:bg-slate-800">
                Acuan duplikat: {r.duplicateOf}
              </span>
            )}
          </div>

          {r.photo ? (
            <Tilt>
              <img
                src={r.photo}
                alt={`Foto bukti awal: ${r.title}`}
                width={720}
                height={384}
                className="max-h-96 w-full rounded-2xl border border-line object-cover shadow-soft"
              />
            </Tilt>
          ) : (
            <div className={`${card} flex items-center gap-4 p-5`}>
              <CategoryIsoArt categoryName={r.category} className="h-20 w-28 shrink-0" />
              <div>
                <p className="text-xs font-bold text-muted">Ilustrasi Kategori Laporan</p>
                <p className="mt-0.5 font-display text-base font-bold text-navy">{r.category}</p>
                <p className="mt-1 text-xs text-muted">
                  Contoh laporan simulasi ini menggunakan ilustrasi kategori sebagai pengganti foto lapangan.
                </p>
              </div>
            </div>
          )}

          <div className={`${card} space-y-3 p-5 sm:p-6`}>
            <h2 className="font-display text-lg font-bold text-navy">Uraian Kerusakan</h2>
            <p className="text-sm leading-relaxed text-navy">{r.description}</p>
            {r.responsibleParty && (
              <div className="flex items-start gap-2.5 rounded-xl border border-line bg-cloud/70 p-3.5 text-xs dark:bg-slate-800/70">
                <Building2 className="mt-0.5 size-4 shrink-0 text-civic" aria-hidden="true" />
                <div>
                  <p className="font-bold text-navy">Unit / Pihak Terkait yang Dihubungi</p>
                  <p className="mt-0.5 text-muted">{r.responsibleParty}</p>
                  {r.confirmationSource && (
                    <p className="mt-1 font-medium text-navy">Sumber konfirmasi: {r.confirmationSource}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bukti tindak lanjut sebelum/sesudah (PRD FR-10) */}
          {r.completionPhoto && (
            <div className={`${card} space-y-3 border-t-4 border-t-progress p-5 sm:p-6`}>
              <h2 className="font-display text-lg font-bold text-navy">Bukti Tindak Lanjut / Penyelesaian</h2>
              <img
                src={r.completionPhoto}
                alt={`Foto bukti tindak lanjut: ${r.title}`}
                width={720}
                height={340}
                loading="lazy"
                className="max-h-80 w-full rounded-xl border border-line object-cover"
              />
              {r.confirmationSource && (
                <p className="text-xs text-muted">Keterangan verifikasi: {r.confirmationSource}</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <h2 className="font-display text-base font-bold text-navy">Area Lokasi Publik ({r.area})</h2>
            <ReportMap reports={[r]} center={[r.lat, r.lng]} zoom={15} className="z-0 h-64" />
            <p className="text-xs text-muted">
              Demi menjaga privasi warga, alamat rumah pribadi tidak dicantumkan pada peta publik.
            </p>
          </div>
        </div>

        <section className={`${card} self-start p-5 sm:p-6 lg:sticky lg:top-8 lg:col-span-5`} aria-labelledby="riwayat">
          <h2 id="riwayat" className="font-display text-xl font-extrabold text-navy">
            Riwayat Perubahan Status
          </h2>
          <p className="mt-1 text-xs text-muted">Mencatat waktu, status, aktor pembaru, dan keterangan tindak lanjut.</p>

          <ol className="relative mt-5 space-y-5 border-l-2 border-line pl-6">
            {r.history.map((h, i) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, x: -12 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06 }}
                className="relative"
              >
                <span
                  className={`absolute -left-[33px] top-1 size-4 rounded-full border-2 border-white dark:border-slate-900 ${
                    i === r.history.length - 1 ? 'bg-progress ring-4 ring-progress/20' : 'bg-civic'
                  }`}
                  aria-hidden="true"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={h.status} />
                  {h.oldStatus && h.oldStatus !== h.status && (
                    <span className="text-[11px] font-medium text-muted">dari {h.oldStatus}</span>
                  )}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-navy">{h.note}</p>
                <p className="mt-0.5 text-xs text-muted tabular-nums">
                  {fmtDateTime(h.at)}
                  {h.actor ? ` · ${h.actor}` : ''}
                </p>
              </motion.li>
            ))}
          </ol>
        </section>
      </div>
    </>
  )

  if (inCitizenShell || inAdminShell) {
    return (
      <DashboardShell
        role={inAdminShell ? 'admin' : 'citizen'}
        title={r.title}
        subtitle={`${r.code} · ${r.category} · Kecamatan ${r.area} · Dilaporkan ${fmt(r.createdAt)}`}
        headerActions={
          <Link
            to={inAdminShell ? '/admin/reports' : '/dashboard/reports'}
            className={`${btnGhost} !px-4 !py-2.5 text-sm`}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali ke Daftar
          </Link>
        }
      >
        {content}
      </DashboardShell>
    )
  }

  return (
    <Page wide title={r.title} intro={`${r.code} · ${r.category} · ${r.area} · ${fmt(r.createdAt)}`}>
      {content}
    </Page>
  )
}
