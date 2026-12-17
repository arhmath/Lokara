import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, CopyCheck, ImagePlus, Loader2, ShieldCheck } from 'lucide-react'
import {
  allPriorities,
  allStatuses,
  categories,
  operationalUnits,
  type Priority,
  type Status,
} from '../../data'
import {
  fetchReportDetailApi,
  findDuplicateCandidates,
  fmtDateTime,
  moderateImageApi,
  submitAdminDecisionApi,
  type Report,
  type Visibility,
} from '../../lib/store'
import { CategoryIsoArt, makeSimulatedPhotoDataUrl } from './CivicIllustrations'
import { AuthImg, PriorityBadge, StatusBadge, btnPrimary, inputCls } from '../ui'
import { Panel } from './Panel'

async function shrinkEvidenceToBlob(source: File | string): Promise<{ preview: string; blob: Blob }> {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source)
  try {
    const img = new Image()
    img.src = url
    await new Promise<void>((res, rej) => {
      img.onload = () => res()
      img.onerror = () => rej(new Error('Gagal memproses foto bukti'))
    })
    const k = Math.min(1, 800 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.max(200, Math.round(img.width * k))
    c.height = Math.max(200, Math.round(img.height * k))
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    const preview = c.toDataURL('image/jpeg', 0.8)
    const blob = await new Promise<Blob>((res, rej) =>
      c.toBlob((b) => (b ? res(b) : rej(new Error('Gagal menyimpan foto'))), 'image/jpeg', 0.8),
    )
    return { preview, blob }
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(url)
  }
}

export function AdminActionPanel({
  selected,
  allReports,
  onUpdated,
}: {
  selected: Report | null
  allReports: Report[]
  onUpdated: () => void
}) {
  const [detail, setDetail] = useState<Report | null>(selected)
  const [nextStatus, setNextStatus] = useState<Status>('Terverifikasi')
  const [priority, setPriority] = useState<Priority | ''>('')
  const [category, setCategory] = useState('')
  const [unit, setUnit] = useState('')
  const [confirmSource, setConfirmSource] = useState('')
  const [duplicateOf, setDuplicateOf] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('PUBLIC')
  const [evidencePreview, setEvidencePreview] = useState<string | undefined>(undefined)
  const [evidenceBlob, setEvidenceBlob] = useState<Blob | null>(null)
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [saving, setSaving] = useState(false)
  const [moderating, setModerating] = useState<{ id: string; status: 'APPROVED' | 'REJECTED' } | null>(null)
  const [moderationAlert, setModerationAlert] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    if (!selected) {
      setDetail(null)
      return
    }
    setDetail(selected)
    setNextStatus(selected.status)
    setPriority(selected.priority ?? '')
    setCategory(selected.category)
    const defaultCatUnit = categories.find((c) => c.name === selected.category)?.unit ?? ''
    setUnit(selected.responsibleParty ?? defaultCatUnit)
    setConfirmSource(selected.confirmationSource ?? '')
    setDuplicateOf(selected.duplicateOf ?? '')
    setVisibility(selected.visibility ?? 'PUBLIC')
    setEvidencePreview(selected.completionPhoto)
    setEvidenceBlob(null)
    setNote('')
    setErr('')
    setSavedMsg('')
    setModerationAlert(null)

    let active = true
    fetchReportDetailApi(selected.id, 'admin')
      .then((full) => {
        if (!active) return
        setDetail(full)
        setUnit(full.responsibleParty ?? defaultCatUnit)
        setConfirmSource(full.confirmationSource ?? '')
        setEvidencePreview(full.completionPhoto)
      })
      .catch(() => {
        /* keep summary view */
      })
    return () => {
      active = false
    }
  }, [selected])

  const duplicateCandidates = useMemo(() => {
    if (!detail) return []
    return findDuplicateCandidates(
      {
        id: detail.id,
        category: detail.category,
        area: detail.area,
        lat: detail.lat,
        lng: detail.lng,
      },
      allReports,
    ).slice(0, 2)
  }, [detail, allReports])

  const handleEvidenceUpload = async (file?: File) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErr('Foto bukti harus berformat JPG, PNG, atau WebP.')
      return
    }
    setErr('')
    const { preview, blob } = await shrinkEvidenceToBlob(file)
    setEvidencePreview(preview)
    setEvidenceBlob(blob)
  }

  const handleSimulatedEvidence = async () => {
    setErr('')
    const { preview, blob } = await shrinkEvidenceToBlob(makeSimulatedPhotoDataUrl('after'))
    setEvidencePreview(preview)
    setEvidenceBlob(blob)
  }

  const handleModerate = async (imageId: string, status: 'APPROVED' | 'REJECTED') => {
    if (!detail) return
    setModerating({ id: imageId, status })
    setModerationAlert(null)
    setErr('')
    try {
      await moderateImageApi(imageId, status)
      const refreshed = await fetchReportDetailApi(detail.id, 'admin')
      setDetail(refreshed)
      onUpdated()
      const okText =
        status === 'APPROVED'
          ? 'Foto disetujui untuk publik. Tombol aksi moderasi telah ditutup.'
          : 'Foto ditolak dan disembunyikan dari publik. Tombol aksi moderasi telah ditutup.'
      setModerationAlert({ tone: 'ok', text: okText })
      setSavedMsg(okText)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal memoderasi foto.'
      setModerationAlert({ tone: 'err', text: msg })
      setErr(msg)
    } finally {
      setModerating(null)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!detail) return

    if (nextStatus === 'Ditolak' && note.trim().length < 5) {
      setErr('Penolakan laporan wajib disertai alasan yang jelas pada kolom catatan.')
      setSavedMsg('')
      return
    }
    if (nextStatus === 'Duplikat' && (!duplicateOf.trim() || note.trim().length < 5)) {
      setErr('Status Duplikat mewajibkan kode laporan acuan utama dan catatan minimal 5 karakter.')
      setSavedMsg('')
      return
    }
    if (nextStatus === 'Dalam Penanganan' && (!unit.trim() || !confirmSource.trim() || note.trim().length < 5)) {
      setErr('Status Dalam Penanganan memerlukan unit terkait, sumber konfirmasi, dan catatan minimal 5 karakter.')
      setSavedMsg('')
      return
    }
    if (nextStatus === 'Selesai' && !confirmSource.trim() && !evidenceBlob && !detail.completionPhoto) {
      setErr('Status Selesai mewajibkan sumber konfirmasi atau foto bukti penyelesaian terverifikasi.')
      setSavedMsg('')
      return
    }

    setErr('')
    setSaving(true)
    try {
      const updated = await submitAdminDecisionApi({
        report: detail,
        status: nextStatus,
        priority,
        categoryName: category || detail.category,
        responsibleParty: unit,
        confirmationSource: confirmSource,
        visibility,
        duplicateOf: duplicateOf || undefined,
        note,
        evidenceBlob,
      })
      setDetail(updated)
      setEvidenceBlob(null)
      setNote('')
      onUpdated()
      setSavedMsg(`Pembaruan ${updated.code} (${nextStatus}) berhasil disimpan ke server.`)
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Gagal menyimpan pembaruan laporan.')
    } finally {
      setSaving(false)
    }
  }

  const activeImg = detail?.images?.find((i) => i.imageType === 'INITIAL') ?? detail?.images?.[0]

  return (
    <Panel
      title="Meja Verifikasi & Tindak Lanjut"
      subtitle="Tetapkan prioritas, moderasi foto, catat unit pelaksana, dan unggah bukti"
      accentTop="civic"
      className="min-w-0 xl:col-span-5"
    >
      <AnimatePresence mode="wait">
        {detail ? (
          <motion.div
            key={detail.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-civic/10 px-2.5 py-0.5 text-xs font-extrabold text-civic tabular-nums dark:bg-civic/20 dark:text-blue-200">
                  {detail.code}
                </span>
                <StatusBadge status={detail.status} />
                <PriorityBadge priority={detail.priority} />
              </div>
              <Link
                to={`/admin/reports/${detail.id}`}
                className="text-xs font-bold text-civic hover:underline"
              >
                Halaman Detail
              </Link>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-line bg-cloud/55 p-3.5 dark:bg-slate-800/60">
              {activeImg ? (
                <AuthImg
                  src={activeImg.url}
                  alt={`Foto ${detail.title}`}
                  width={96}
                  height={76}
                  className="h-[76px] w-24 shrink-0 rounded-xl border border-line object-cover"
                />
              ) : (
                <div className="grid h-[76px] w-24 shrink-0 place-items-center rounded-xl border border-line bg-white dark:bg-slate-900">
                  <CategoryIsoArt categoryName={detail.category} className="h-14 w-20" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-base font-bold leading-snug text-navy">{detail.title}</h3>
                <p className="mt-0.5 text-xs font-medium text-muted">
                  Kecamatan {detail.area} ·{' '}
                  {detail.lat != null && detail.lng != null
                    ? `Koordinat ${detail.lat.toFixed(4)}, ${detail.lng.toFixed(4)}`
                    : 'Lokasi manual (tanpa koordinat)'}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-navy">{detail.description}</p>
              </div>
            </div>

            {/* Moderasi foto masuk (PRD 12.3 & FR-06) */}
            {detail.status !== 'Selesai' &&
              detail.status !== 'Ditolak' &&
              detail.status !== 'Duplikat' &&
              nextStatus !== 'Selesai' &&
              nextStatus !== 'Ditolak' &&
              (detail.images ?? []).length > 0 && (
              <div className="space-y-2 rounded-2xl border border-line bg-cloud/40 p-3 text-xs dark:bg-slate-800/40">
                <p className="font-bold text-navy">Moderasi Foto Laporan ({detail.images!.length})</p>
                {moderationAlert && (
                  <div
                    role={moderationAlert.tone === 'err' ? 'alert' : 'status'}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-bold ${
                      moderationAlert.tone === 'err'
                        ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                    }`}
                  >
                    {moderationAlert.tone === 'err' ? (
                      <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{moderationAlert.text}</span>
                  </div>
                )}
                {detail.images!.map((img) => {
                  const isPending = img.moderationStatus === 'PENDING'
                  const isApproving = moderating?.id === img.id && moderating.status === 'APPROVED'
                  const isRejecting = moderating?.id === img.id && moderating.status === 'REJECTED'
                  return (
                    <div key={img.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 dark:bg-slate-900">
                      <span>
                        <strong>{img.imageType}</strong> · Status: <strong>{img.moderationStatus}</strong>
                      </span>
                      {isPending ? (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={moderating !== null}
                            onClick={() => void handleModerate(img.id, 'APPROVED')}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-950 hover:bg-emerald-200 disabled:opacity-60 sm:min-h-8 sm:px-2.5 sm:py-1 sm:text-[11px] dark:bg-emerald-950/70 dark:text-emerald-200 dark:hover:bg-emerald-900"
                          >
                            {isApproving && <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                            {isApproving ? 'Menyetujui...' : 'Setujui'}
                          </button>
                          <button
                            type="button"
                            disabled={moderating !== null}
                            onClick={() => void handleModerate(img.id, 'REJECTED')}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-red-100 px-3 py-1.5 text-xs font-bold text-red-900 hover:bg-red-200 disabled:opacity-60 sm:min-h-8 sm:px-2.5 sm:py-1 sm:text-[11px] dark:bg-red-950/70 dark:text-red-200 dark:hover:bg-red-900"
                          >
                            {isRejecting && <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                            {isRejecting ? 'Menolak...' : 'Tolak'}
                          </button>
                        </div>
                      ) : (
                        <span
                          role="status"
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            img.moderationStatus === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-950 dark:bg-emerald-950/70 dark:text-emerald-200'
                              : 'bg-red-100 text-red-900 dark:bg-red-950/70 dark:text-red-200'
                          }`}
                        >
                          {img.moderationStatus === 'APPROVED' ? (
                            <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="size-3.5" aria-hidden="true" />
                          )}
                          {img.moderationStatus === 'APPROVED' ? 'Disetujui' : 'Ditolak'}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {/* Kandidat duplikat */}
            {duplicateCandidates.length > 0 &&
              detail.status !== 'Duplikat' &&
              detail.status !== 'Selesai' &&
              detail.status !== 'Ditolak' &&
              nextStatus !== 'Selesai' &&
              nextStatus !== 'Ditolak' && (
              <div className="rounded-2xl border border-amber-300/80 bg-amber-50/90 p-3.5 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200">
                <p className="flex items-center gap-1.5 font-bold">
                  <CopyCheck className="size-4 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                  Kandidat Duplikat Terdeteksi di Area/Kategori Sama
                </p>
                <div className="mt-2 space-y-1.5">
                  {duplicateCandidates.map((dup) => (
                    <div key={dup.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/85 px-2.5 py-1.5 dark:bg-slate-900/85">
                      <span className="truncate">
                        <strong>{dup.code}</strong> · {dup.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNextStatus('Duplikat')
                          setDuplicateOf(dup.code)
                          setNote(`Ditandai duplikat karena merujuk pada titik laporan ${dup.code}.`)
                        }}
                        className="inline-flex min-h-11 items-center rounded-lg bg-amber-200/80 px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-300 sm:min-h-8 sm:px-2 sm:py-1 sm:text-[11px] dark:bg-amber-800 dark:text-amber-100"
                      >
                        Tandai Duplikat
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detail.status === 'Menunggu Verifikasi' && nextStatus === 'Menunggu Verifikasi' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNextStatus('Terverifikasi')
                    if (!priority) setPriority('Sedang')
                    if (!note) setNote('Bukti foto dan titik lokasi lengkap; laporan dinyatakan terverifikasi.')
                  }}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-civic/35 bg-haze px-3 py-1.5 text-xs font-bold text-civic hover:bg-civic hover:text-white sm:min-h-9 dark:bg-blue-950/60 dark:text-blue-200"
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  Siapkan Verifikasi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNextStatus('Ditolak')
                    setPriority('Rendah')
                  }}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-900 hover:bg-red-100 sm:min-h-9 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
                >
                  Tolak Laporan
                </button>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 border-t border-line pt-4" noValidate>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="adm-status" className="mb-1 block text-xs font-bold text-navy">
                    Status laporan
                  </label>
                  <select
                    id="adm-status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as Status)}
                    className={`${inputCls} text-xs font-semibold`}
                  >
                    {allStatuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="adm-priority" className="mb-1 block text-xs font-bold text-navy">
                    Prioritas tinjauan
                  </label>
                  <select
                    id="adm-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority | '')}
                    className={`${inputCls} text-xs font-semibold`}
                  >
                    <option value="">Belum ditetapkan</option>
                    {allPriorities.map((p) => (
                      <option key={p} value={p}>
                        Prioritas {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="adm-cat" className="mb-1 block text-xs font-bold text-navy">
                    Koreksi kategori
                  </label>
                  <select
                    id="adm-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`${inputCls} text-xs`}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.shortName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="adm-vis" className="mb-1 block text-xs font-bold text-navy">
                    Visibilitas peta publik
                  </label>
                  <select
                    id="adm-vis"
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as Visibility)}
                    className={`${inputCls} text-xs`}
                  >
                    <option value="PUBLIC">Publik (Koordinat penuh)</option>
                    <option value="GENERALIZED">Digeneralisasi (Koordinat dibulatkan)</option>
                    <option value="RESTRICTED">Dibatasi (Area sensitif/privat)</option>
                  </select>
                </div>
              </div>

              {nextStatus === 'Duplikat' && (
                <div>
                  <label htmlFor="adm-dup" className="mb-1 block text-xs font-bold text-navy">
                    Kode laporan utama acuan duplikat
                  </label>
                  <input
                    id="adm-dup"
                    value={duplicateOf}
                    onChange={(e) => setDuplicateOf(e.target.value)}
                    placeholder="Contoh: LKR-20261207-XXXXXX"
                    className={`${inputCls} text-xs`}
                  />
                </div>
              )}

              <div>
                <label htmlFor="adm-unit" className="mb-1 block text-xs font-bold text-navy">
                  Unit / pihak terkait yang dihubungi
                </label>
                <input
                  id="adm-unit"
                  list="palu-units"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="Pilih atau ketik nama dinas/tim pelaksana"
                  className={`${inputCls} text-xs`}
                />
                <datalist id="palu-units">
                  {operationalUnits.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="adm-source" className="mb-1 block text-xs font-bold text-navy">
                  Sumber konfirmasi tindak lanjut
                </label>
                <input
                  id="adm-source"
                  value={confirmSource}
                  onChange={(e) => setConfirmSource(e.target.value)}
                  placeholder="Mis. Jadwal survei diterima dari operator Bina Marga"
                  className={`${inputCls} text-xs`}
                />
              </div>

              <div className="rounded-xl border border-line bg-cloud/50 p-3 text-xs dark:bg-slate-800/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="adm-evidence" className="flex items-center gap-1.5 font-bold text-navy">
                    <ImagePlus className="size-4 text-progress-deep" aria-hidden="true" />
                    Foto Bukti Tindak Lanjut / Selesai
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleSimulatedEvidence()}
                    className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-bold text-navy hover:border-civic hover:text-civic sm:min-h-8 sm:px-2.5 sm:py-1 sm:text-[11px] dark:bg-slate-900"
                  >
                    Isi Contoh Bukti Simulasi
                  </button>
                </div>
                <input
                  id="adm-evidence"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleEvidenceUpload(e.target.files?.[0])}
                  className="mt-2 w-full text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-civic/10 file:px-2.5 file:py-1 file:font-bold file:text-civic"
                />
                {evidencePreview && (
                  <AuthImg
                    src={evidencePreview}
                    alt="Pratinjau bukti penyelesaian"
                    width={320}
                    height={112}
                    className="mt-2.5 h-28 w-full rounded-lg border border-line object-cover"
                  />
                )}
              </div>

              <div>
                <label htmlFor="adm-note" className="mb-1 block text-xs font-bold text-navy">
                  Catatan publik tindak lanjut {nextStatus === 'Ditolak' ? '(Wajib alasan penolakan)' : ''}
                </label>
                <textarea
                  id="adm-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Tulis dasar perubahan status atau perkembangan koordinasi lapangan..."
                  className={`${inputCls} text-xs`}
                />
              </div>

              {err && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{err}</span>
                </div>
              )}

              {savedMsg && (
                <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                  <span>{savedMsg}</span>
                </div>
              )}

              <motion.button whileTap={{ scale: 0.98 }} disabled={saving} type="submit" className={`${btnPrimary} w-full !py-3 text-sm`}>
                {saving && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                {saving ? 'Menyimpan...' : 'Simpan Keputusan & Catat Riwayat'}
              </motion.button>
            </form>

            <div className="border-t border-line pt-3">
              <p className="text-xs font-bold text-muted">Riwayat Terakhir ({detail.history.length} catatan)</p>
              <ul className="mt-2 space-y-2 text-xs">
                {[...detail.history].reverse().slice(0, 3).map((h, i) => (
                  <li key={i} className="rounded-xl bg-cloud/60 px-3 py-2 dark:bg-slate-800/60">
                    <div className="flex items-center justify-between font-bold text-navy">
                      <span>{h.status}</span>
                      <span className="text-[11px] font-medium text-muted tabular-nums">{fmtDateTime(h.at)}</span>
                    </div>
                    <p className="mt-0.5 text-muted">{h.note}</p>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        ) : (
          <p className="py-10 text-center text-sm text-muted">
            Pilih salah satu baris laporan pada tabel antrean untuk memverifikasi dan memperbarui status.
          </p>
        )}
      </AnimatePresence>
    </Panel>
  )
}
