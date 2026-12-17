import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, Building2, CheckCircle2, Loader2, MapPin, Trash2 } from 'lucide-react'
import { DashboardShell } from '../components/dashboard/DashboardShell'
import { CategoryIsoArt } from '../components/dashboard/CivicIllustrations'
import { Tilt } from '../components/fx'
import { AuthImg, Page, PriorityBadge, Stepper, StatusBadge, btnGhost, card } from '../components/ui'
import { ReportMap } from '../components/ReportMap'
import { deleteMyReportApi, fetchReportDetailApi, fmt, fmtDateTime, type Report } from '../lib/store'

export default function Detail() {
  const { id } = useParams()
  const loc = useLocation()
  const nav = useNavigate()
  const created = (loc.state as { created?: boolean } | null)?.created
  const inCitizenShell = loc.pathname.startsWith('/dashboard/')
  const inAdminShell = loc.pathname.startsWith('/admin/')
  const scope = inAdminShell ? 'admin' : inCitizenShell ? 'my' : 'public'

  const [r, setR] = useState<Report | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!id) return
    let active = true
    setLoading(true)
    setErr('')
    fetchReportDetailApi(id, scope)
      .then((detail) => {
        if (active) setR(detail)
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : 'Laporan tidak ditemukan.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, scope])

  const handleDeleteOwn = async () => {
    if (!r) return
    setDeleting(true)
    try {
      await deleteMyReportApi(r.id)
      nav('/dashboard/reports', { replace: true, state: { deletedCode: r.code } })
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menghapus laporan.')
      setDeleting(false)
    }
  }

  if (loading) {
    const skel = (
      <div role="status" aria-label="Memuat rincian laporan" className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="space-y-3 rounded-2xl border border-line bg-white p-6 dark:bg-slate-900">
            <div className="flex gap-2">
              <div className="h-5 w-24 animate-pulse rounded-full bg-line dark:bg-slate-800" />
              <div className="h-5 w-28 animate-pulse rounded-full bg-line dark:bg-slate-800" />
            </div>
            <div className="h-7 w-3/4 animate-pulse rounded-xl bg-line dark:bg-slate-800" />
            <div className="h-56 w-full animate-pulse rounded-2xl bg-line/80 dark:bg-slate-800" />
            <div className="space-y-2 pt-2">
              <div className="h-4 w-full animate-pulse rounded-full bg-line/80 dark:bg-slate-800" />
              <div className="h-4 w-5/6 animate-pulse rounded-full bg-line/80 dark:bg-slate-800" />
            </div>
          </div>
        </div>
        <div className="space-y-4 lg:col-span-4">
          <div className="h-48 animate-pulse rounded-2xl border border-line bg-white dark:bg-slate-900" />
          <div className="h-32 animate-pulse rounded-2xl border border-line bg-white dark:bg-slate-900" />
        </div>
      </div>
    )
    if (inCitizenShell || inAdminShell) {
      return (
        <DashboardShell role={inAdminShell ? 'admin' : 'citizen'} title="Memuat Rincian Laporan...">
          {skel}
        </DashboardShell>
      )
    }
    return <Page wide title="Memuat laporan...">{skel}</Page>
  }

  if (!r) {
    const missingBody = (
      <div className={`${card} p-6`}>
        <p className="text-sm text-muted">{err || 'Kode laporan mungkin salah atau akses dibatasi.'}</p>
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

  const canDeleteOwn = inCitizenShell && (r.status === 'Menunggu Verifikasi' || r.status === 'Ditolak')
  const visibleImages = r.images ?? []
  const initialImg = visibleImages.find((i) => i.imageType === 'INITIAL') ?? visibleImages[0]
  const completionImgs = visibleImages.filter((i) => i.imageType === 'COMPLETION' || i.imageType === 'PROGRESS')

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

      {err && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
          {err}
        </p>
      )}

      <div className="mb-6">
        <Stepper status={r.status} />
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status={r.status} />
              <PriorityBadge priority={r.priority} />
              {r.demo && (
                <span className="rounded-full border border-line bg-cloud px-3 py-1 text-xs font-bold text-muted dark:bg-slate-800">
                  Data simulasi Kota Palu
                </span>
              )}
              {r.locationGeneralized && (
                <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-civic dark:border-blue-900 dark:bg-blue-950/60">
                  Koordinat digeneralisasi
                </span>
              )}
              {r.duplicateOf && (
                <span className="rounded-full border border-line bg-cloud px-3 py-1 text-xs font-bold text-navy dark:bg-slate-800">
                  Acuan duplikat: {r.duplicateOf}
                </span>
              )}
            </div>

            {canDeleteOwn && (
              confirmDelete ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDeleteOwn()}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50 sm:min-h-9"
                  >
                    {deleting ? (
                      <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    ) : (
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    )}
                    {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold text-navy hover:border-civic sm:min-h-9 dark:bg-slate-900"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-900 hover:bg-red-100 disabled:opacity-50 sm:min-h-9 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Hapus Laporan
                </button>
              )
            )}
          </div>

          {initialImg ? (
            <Tilt>
              <div className="relative">
                <AuthImg
                  src={initialImg.url}
                  alt={`Foto bukti awal: ${r.title}`}
                  width={720}
                  height={384}
                  className="max-h-96 w-full rounded-2xl border border-line object-cover shadow-soft"
                />
                {(inCitizenShell || inAdminShell) && initialImg.moderationStatus !== 'APPROVED' && (
                  <span className="absolute top-3 left-3 rounded-full bg-slate-900/80 px-3 py-1 text-[11px] font-bold text-white">
                    Moderasi foto: {initialImg.moderationStatus}
                  </span>
                )}
              </div>
            </Tilt>
          ) : (
            <div className={`${card} flex items-center gap-4 p-5`}>
              <CategoryIsoArt categoryName={r.category} className="h-20 w-28 shrink-0" />
              <div>
                <p className="text-xs font-bold text-muted">Ilustrasi Kategori Laporan</p>
                <p className="mt-0.5 font-display text-base font-bold text-navy">{r.category}</p>
                <p className="mt-1 text-xs text-muted">
                  Belum ada foto publik yang disetujui atau laporan ini menggunakan ilustrasi kategori.
                </p>
              </div>
            </div>
          )}

          <div className={`${card} space-y-3 p-5 sm:p-6`}>
            <h2 className="font-display text-lg font-bold text-navy">Uraian Kerusakan</h2>
            <p className="text-sm leading-relaxed text-navy">{r.description}</p>
            {r.publicLocationLabel && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                <MapPin className="size-3.5 text-civic" aria-hidden="true" />
                Patokan publik: {r.publicLocationLabel} ({r.area})
              </p>
            )}
            {(r.followUps ?? []).length > 0 && (
              <div className="space-y-2 pt-1">
                {r.followUps!.map((fu) => (
                  <div key={fu.id} className="flex items-start gap-2.5 rounded-xl border border-line bg-cloud/70 p-3.5 text-xs dark:bg-slate-800/70">
                    <Building2 className="mt-0.5 size-4 shrink-0 text-civic" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-navy">{fu.responsibleParty} · {fu.coordinationStatus}</p>
                      <p className="mt-0.5 text-muted">{fu.description}</p>
                      {fu.confirmationSource && (
                        <p className="mt-1 font-medium text-navy">Sumber konfirmasi: {fu.confirmationSource}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {(inCitizenShell || inAdminShell) &&
            r.aiAnalysis &&
            (r.aiAnalysis.suggestedCategory || (r.aiAnalysis.duplicateCandidates ?? []).length > 0) && (() => {
              const pct =
                r.aiAnalysis.confidence != null
                  ? Math.max(0, Math.min(100, Math.round(r.aiAnalysis.confidence * 100)))
                  : 0
              const rad = 20
              const circ = 2 * Math.PI * rad
              const offset = circ - (pct / 100) * circ
              return (
                <div className={`${card} space-y-2.5 p-5 text-xs`}>
                  {r.aiAnalysis.suggestedCategory && (
                    <div className="flex items-center gap-3.5">
                      <div className="relative grid size-14 shrink-0 place-items-center">
                        <svg className="size-14 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
                          <circle
                            cx="24"
                            cy="24"
                            r={rad}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="4.5"
                            className="text-line dark:text-slate-700"
                          />
                          <circle
                            cx="24"
                            cy="24"
                            r={rad}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                            strokeDasharray={circ}
                            strokeDashoffset={offset}
                            className="text-civic transition-all duration-500"
                          />
                        </svg>
                        <span className="absolute text-xs font-extrabold tabular-nums text-navy">{pct}%</span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                          Kecocokan Kategori AI
                        </p>
                        <p className="truncate font-display text-sm font-extrabold text-navy">
                          {r.aiAnalysis.suggestedCategory}
                        </p>
                      </div>
                    </div>
                  )}
                  {(r.aiAnalysis.duplicateCandidates ?? []).length > 0 && (
                    <p className="text-amber-900 dark:text-amber-200">
                      Kandidat duplikat:{' '}
                      {r.aiAnalysis.duplicateCandidates!
                        .map((d) => `${d.report_code} (${Math.round(d.score * 100)}%)`)
                        .join(', ')}
                    </p>
                  )}
                </div>
              )
            })()}

          {completionImgs.length > 0 && (
            <div className={`${card} space-y-3 border-t-4 border-t-progress p-5 sm:p-6`}>
              <h2 className="font-display text-lg font-bold text-navy">Bukti Tindak Lanjut / Penyelesaian</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {completionImgs.map((img) => (
                  <AuthImg
                    key={img.id}
                    src={img.url}
                    alt={`Foto bukti ${img.imageType}: ${r.title}`}
                    width={480}
                    height={280}
                    loading="lazy"
                    className="max-h-64 w-full rounded-xl border border-line object-cover"
                  />
                ))}
              </div>
              {r.confirmationSource && (
                <p className="text-xs text-muted">Keterangan verifikasi: {r.confirmationSource}</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <h2 className="font-display text-base font-bold text-navy">Area Lokasi Publik ({r.area})</h2>
            {r.lat != null && r.lng != null ? (
              <ReportMap
                reports={[r]}
                center={[r.lat, r.lng]}
                zoom={r.locationGeneralized ? 13 : 15}
                detailBase={inAdminShell ? '/admin/reports' : inCitizenShell ? '/dashboard/reports' : '/reports'}
                className="z-0 h-64"
              />
            ) : (
              <div className={`${card} p-5 text-xs text-muted`}>
                Laporan dikirim menggunakan patokan wilayah manual ({r.publicLocationLabel || r.area}) tanpa koordinat peta presisi.
              </div>
            )}
            <p className="text-xs text-muted">
              Demi menjaga privasi warga, alamat rumah pribadi tidak dicantumkan pada peta publik.
            </p>
          </div>
        </div>

        <section className={`${card} min-w-0 self-start p-5 sm:p-6 lg:sticky lg:top-8 lg:col-span-5`} aria-labelledby="riwayat">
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
