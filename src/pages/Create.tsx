import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { AlertTriangle, Camera, CheckCircle2, LocateFixed, Sparkles } from 'lucide-react'
import { DashboardShell } from '../components/dashboard/DashboardShell'
import { CategoryIsoArt, makeSimulatedPhotoDataUrl } from '../components/dashboard/CivicIllustrations'
import { Tilt } from '../components/fx'
import { StatusBadge, btnGhost, btnPrimary, inputCls } from '../components/ui'
import { LocationPicker } from '../components/ReportMap'
import { categories, regions } from '../data'
import { loadPreferences } from '../lib/preferences'
import {
  analyzePhotoApi,
  createReportApi,
  findDuplicateCandidates,
  useReportsFeed,
  type PhotoAnalysisResult,
  type Visibility,
} from '../lib/store'

const AREA_COORDS: Record<string, [number, number]> = {
  'Palu Timur': [-0.8942, 119.8772],
  'Palu Barat': [-0.8915, 119.8595],
  'Palu Selatan': [-0.914, 119.873],
  'Palu Utara': [-0.789, 119.866],
  Mantikulore: [-0.8855, 119.8895],
  Tatanga: [-0.9185, 119.852],
  Ulujadi: [-0.8725, 119.8355],
  Tawaeli: [-0.722, 119.862],
}

// Mengecilkan foto lewat canvas sekaligus menghapus metadata EXIF (termasuk lokasi GPS).
async function shrinkToJpeg(source: Blob | string): Promise<{ dataUrl: string; blob: Blob }> {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source)
  try {
    const img = new Image()
    img.src = url
    await new Promise<void>((res, rej) => {
      img.onload = () => res()
      img.onerror = () => rej(new Error('Gagal memproses gambar'))
    })
    const k = Math.min(1, 900 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.max(200, Math.round(img.width * k))
    c.height = Math.max(200, Math.round(img.height * k))
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    const dataUrl = c.toDataURL('image/jpeg', 0.8)
    const blob = await new Promise<Blob>((res, rej) =>
      c.toBlob((b) => (b ? res(b) : rej(new Error('Gagal mengonversi gambar'))), 'image/jpeg', 0.8),
    )
    return { dataUrl, blob }
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(url)
  }
}

export default function Create() {
  const nav = useNavigate()
  const { reports: publicReports } = useReportsFeed('public', true)

  const [f, setF] = useState({
    title: '',
    category: '',
    description: '',
    area: '',
    publicLocationLabel: '',
  })
  const [visibility, setVisibility] = useState<Visibility>(() => loadPreferences().defaultVisibility)
  const [photo, setPhoto] = useState<string>()
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [photoCheck, setPhotoCheck] = useState<PhotoAnalysisResult | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [pos, setPos] = useState<[number, number] | null>(null)
  const [manualLocationOnly, setManualLocationOnly] = useState(false)
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [review, setReview] = useState(false)

  const done = [
    f.title.trim().length >= 5,
    !!f.category,
    f.description.trim().length >= 10,
    !!f.area && f.publicLocationLabel.trim().length >= 3,
    !!photoBlob,
    !!pos || manualLocationOnly,
  ].filter(Boolean).length

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const duplicates = useMemo(
    () =>
      findDuplicateCandidates(
        {
          category: f.category || undefined,
          area: f.area || undefined,
          lat: pos?.[0] ?? null,
          lng: pos?.[1] ?? null,
        },
        publicReports,
      ).slice(0, 2),
    [f.category, f.area, pos, publicReports],
  )

  const runAiAnalyze = async (blob: Blob, autoSelect: boolean) => {
    setAnalyzing(true)
    const result = await analyzePhotoApi(blob)
    setPhotoCheck(result)
    if (autoSelect && result.suggestedCategory) {
      setF((prev) => (prev.category ? prev : { ...prev, category: result.suggestedCategory! }))
    }
    setAnalyzing(false)
  }

  const onPhoto = async (file?: File) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErr('Foto harus berformat JPG, PNG, atau WebP.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setErr('Ukuran foto maksimal 5 MB.')
      return
    }
    setErr('')
    const { dataUrl, blob } = await shrinkToJpeg(file)
    setPhoto(dataUrl)
    setPhotoBlob(blob)
    await runAiAnalyze(blob, true)
  }

  const useSamplePhoto = async (preset: 'pothole' | 'sidewalk' | 'trash') => {
    setErr('')
    const url = makeSimulatedPhotoDataUrl(preset)
    const { dataUrl, blob } = await shrinkToJpeg(url)
    setPhoto(dataUrl)
    setPhotoBlob(blob)
    await runAiAnalyze(blob, true)
  }

  const gps = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        setManualLocationOnly(false)
        setPos([p.coords.latitude, p.coords.longitude])
      },
      () => setErr('Akses GPS ditolak browser. Klik peta, pilih titik kecamatan, atau aktifkan lokasi manual.'),
    )

  const applyAreaFallbackPoint = () => {
    const targetArea = f.area || 'Palu Timur'
    const coord = AREA_COORDS[targetArea] ?? AREA_COORDS['Palu Timur']
    setManualLocationOnly(false)
    setPos(coord)
    if (!f.area) setF((prev) => ({ ...prev, area: targetArea }))
  }

  const toReview = (e: FormEvent) => {
    e.preventDefault()
    if (!photoBlob) return setErr('Unggah foto bukti atau pilih contoh foto simulasi terlebih dahulu.')
    if (f.title.trim().length < 5) return setErr('Judul laporan minimal 5 karakter.')
    if (!f.category) return setErr('Pilih kategori kerusakan fasilitas.')
    if (!f.area) return setErr('Pilih kecamatan lokasi laporan.')
    if (f.publicLocationLabel.trim().length < 3) return setErr('Isi patokan lokasi publik minimal 3 karakter.')
    if (f.description.trim().length < 10) return setErr('Deskripsi minimal 10 karakter agar mudah diverifikasi.')
    if (!pos && !manualLocationOnly) {
      return setErr('Tandai titik di peta, pilih titik kecamatan, atau centang input lokasi manual.')
    }
    setErr('')
    setReview(true)
  }

  const send = async () => {
    setSubmitting(true)
    setErr('')
    try {
      const created = await createReportApi({
        title: f.title,
        description: f.description,
        categoryNameOrId: f.category,
        region: f.area,
        publicLocationLabel: f.publicLocationLabel,
        latitude: manualLocationOnly ? null : pos?.[0] ?? null,
        longitude: manualLocationOnly ? null : pos?.[1] ?? null,
        visibility,
        imageBlob: photoBlob,
      })
      nav(`/dashboard/reports/${created.id}`, { state: { created: true } })
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal mengirim laporan ke server.')
      setSubmitting(false)
    }
  }

  if (review) {
    return (
      <DashboardShell
        role="citizen"
        title="Tinjau Laporan Sebelum Dikirim"
        subtitle="Periksa kembali ketepatan foto, kategori, lokasi kecamatan, dan deskripsi."
      >
        <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-line bg-white p-6 shadow-soft dark:bg-slate-900">
          {photo && (
            <img
              src={photo}
              alt="Pratinjau foto bukti kerusakan"
              width={640}
              height={320}
              className="max-h-64 w-full rounded-xl border border-line object-cover"
            />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status="Menunggu Verifikasi" />
            <span className="text-xs font-semibold text-muted">{f.area}</span>
            <span className="rounded-full bg-cloud px-2.5 py-0.5 text-[11px] font-semibold text-muted dark:bg-slate-800">
              Visibilitas: {visibility}
            </span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-navy">{f.title}</h2>
          <p className="text-sm font-semibold text-civic">{f.category}</p>
          <p className="text-sm leading-relaxed text-navy">{f.description}</p>
          <p className="rounded-xl bg-cloud px-3.5 py-2 text-xs font-semibold text-muted tabular-nums dark:bg-slate-800">
            Patokan publik: {f.publicLocationLabel} ·{' '}
            {!manualLocationOnly && pos
              ? `Koordinat: ${pos[0].toFixed(5)}, ${pos[1].toFixed(5)}`
              : 'Tanpa koordinat peta (tampil di daftar saja)'}
          </p>

          {err && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-900">
              {err}
            </p>
          )}

          <div className="flex flex-wrap gap-3 border-t border-line pt-4">
            <button type="button" onClick={() => setReview(false)} disabled={submitting} className={btnGhost}>
              Kembali &amp; Ubah
            </button>
            <button type="button" onClick={() => void send()} disabled={submitting} className={btnPrimary}>
              {submitting ? 'Mengirim ke Server...' : 'Kirim Laporan Sekarang'}
            </button>
          </div>
        </div>
      </DashboardShell>
    )
  }

  return (
    <DashboardShell
      role="citizen"
      title="Buat Laporan Fasilitas Publik"
      subtitle="Unggah foto bukti untuk menerima saran kategori awal dari AI, tandai lokasi, dan tinjau sebelum dikirim."
    >
      <div className="grid gap-8 xl:grid-cols-12">
        <form
          onSubmit={toReview}
          className="min-w-0 space-y-6 rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6 xl:col-span-7 dark:bg-slate-900"
          noValidate
        >
          {/* 1. Foto Bukti + Pemeriksaan Kualitas & Saran Kategori Awal AI */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="photo" className="flex items-center gap-2 text-sm font-bold text-navy">
                <Camera className="size-4 text-civic" aria-hidden="true" />
                1. Foto Bukti Kerusakan
              </label>
              <span className="text-xs font-medium text-muted">JPG, PNG, atau WebP (maks. 5 MB)</span>
            </div>

            <input
              id="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void onPhoto(e.target.files?.[0])}
              className={`${inputCls} text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-civic/10 file:px-3.5 file:py-1.5 file:text-xs file:font-bold file:text-civic`}
            />

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-muted">Uji cepat dengan foto simulasi berlabel:</span>
              <button
                type="button"
                onClick={() => void useSamplePhoto('pothole')}
                className="min-h-11 rounded-lg border border-line bg-cloud px-3 py-1.5 font-bold text-navy hover:border-civic hover:text-civic sm:min-h-9 sm:px-2.5 sm:py-1 dark:bg-slate-800"
              >
                Simulasi Jalan Rusak
              </button>
              <button
                type="button"
                onClick={() => void useSamplePhoto('sidewalk')}
                className="min-h-11 rounded-lg border border-line bg-cloud px-3 py-1.5 font-bold text-navy hover:border-civic hover:text-civic sm:min-h-9 sm:px-2.5 sm:py-1 dark:bg-slate-800"
              >
                Simulasi Trotoar Rusak
              </button>
              <button
                type="button"
                onClick={() => void useSamplePhoto('trash')}
                className="min-h-11 rounded-lg border border-line bg-cloud px-3 py-1.5 font-bold text-navy hover:border-civic hover:text-civic sm:min-h-9 sm:px-2.5 sm:py-1 dark:bg-slate-800"
              >
                Simulasi Penumpukan Sampah
              </button>
            </div>

            {analyzing && (
              <p role="status" className="text-xs font-semibold text-civic">
                Menganalisis kualitas foto dan kategori awal melalui layanan AI...
              </p>
            )}

            {photoCheck && !analyzing && (
              <div className="space-y-2.5 rounded-2xl border border-line bg-cloud/65 p-4 text-xs dark:bg-slate-800/70">
                <div className="flex items-start gap-2">
                  {photoCheck.qualityStatus === 'good' ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-progress-deep" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                  )}
                  <div>
                    <p className="font-bold text-navy">
                      Pemeriksaan Kualitas Foto{' '}
                      {photoCheck.brightness != null ? `(Kecerahan ${photoCheck.brightness}/255)` : ''}
                    </p>
                    <p className="mt-0.5 leading-relaxed text-muted">{photoCheck.qualityLabel}</p>
                  </div>
                </div>

                {photoCheck.available && photoCheck.suggestedCategory && (
                  <div className="border-t border-line pt-2.5">
                    <p className="flex items-center gap-1.5 font-bold text-navy">
                      <Sparkles className="size-3.5 text-civic" aria-hidden="true" />
                      Saran Kategori AI ({photoCheck.modelVersion})
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {photoCheck.disclaimer || 'Rekomendasi awal AI; kamu tetap bisa mengubah kategori dan admin tetap memverifikasi.'}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setF((prev) => ({ ...prev, category: photoCheck.suggestedCategory! }))}
                        className={`min-h-11 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors sm:min-h-9 sm:py-1 ${
                          f.category === photoCheck.suggestedCategory
                            ? 'border-civic bg-civic text-white'
                            : 'border-civic/30 bg-white text-civic hover:bg-haze dark:bg-slate-900'
                        }`}
                      >
                        {photoCheck.suggestedCategory}
                        {photoCheck.confidence != null ? ` (${Math.round(photoCheck.confidence * 100)}%)` : ''}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <p className="text-xs text-muted">
              Privasi foto: metadata EXIF dibersihkan dan server menyimpan foto sebagai moderasi awal sebelum tampil publik.
            </p>
          </div>

          {/* 2. Judul, Kategori, Kecamatan */}
          <div>
            <label htmlFor="title" className="mb-1 block text-sm font-bold text-navy">
              2. Judul Laporan
            </label>
            <input
              id="title"
              value={f.title}
              onChange={set('title')}
              maxLength={150}
              className={`${inputCls} text-sm`}
              placeholder="Contoh: Lubang aspal di lajur kiri depan Pasar Masomba"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cat" className="mb-1 block text-sm font-bold text-navy">
                3. Kategori Kerusakan
              </label>
              <select id="cat" value={f.category} onChange={set('category')} className={`${inputCls} text-sm`}>
                <option value="">Pilih kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name} {c.ai ? '(Didukung saran AI)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="area" className="mb-1 block text-sm font-bold text-navy">
                4. Kecamatan di Kota Palu
              </label>
              <select id="area" value={f.area} onChange={set('area')} className={`${inputCls} text-sm`}>
                <option value="">Pilih kecamatan</option>
                {regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="publoc" className="mb-1 block text-sm font-bold text-navy">
                Patokan Lokasi Publik
              </label>
              <input
                id="publoc"
                value={f.publicLocationLabel}
                onChange={set('publicLocationLabel')}
                maxLength={200}
                className={`${inputCls} text-sm`}
                placeholder="Mis. Jl. Sam Ratulangi dekat simpang"
              />
            </div>

            <div>
              <label htmlFor="vis" className="mb-1 block text-sm font-bold text-navy">
                Privasi Lokasi Publik (FR-04)
              </label>
              <select id="vis" value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)} className={`${inputCls} text-sm`}>
                <option value="PUBLIC">Publik (Tampil sebagai titik di peta &amp; daftar)</option>
                <option value="GENERALIZED">Disamarkan (Koordinat dibulatkan ke kecamatan)</option>
              </select>
            </div>
          </div>

          {duplicates.length > 0 && (
            <div className="rounded-2xl border border-amber-300/80 bg-amber-50/85 p-4 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200">
              <p className="font-bold">Kemungkinan laporan serupa sudah tercatat di sekitar area ini:</p>
              <ul className="mt-2 space-y-1.5">
                {duplicates.map((dup) => (
                  <li key={dup.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/80">
                    <span>
                      <strong className="font-extrabold text-civic">{dup.code}</strong> · {dup.title} ({dup.status})
                    </span>
                    <Link to={`/dashboard/reports/${dup.id}`} className="font-bold text-civic hover:underline">
                      Periksa
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <label htmlFor="desc" className="mb-1 block text-sm font-bold text-navy">
              5. Deskripsi Kondisi
            </label>
            <textarea
              id="desc"
              rows={4}
              maxLength={2000}
              value={f.description}
              onChange={set('description')}
              placeholder="Jelaskan ukuran kerusakan, sejak kapan ditemukan, tanpa mencantumkan alamat rumah pribadi."
              className={`${inputCls} text-sm`}
            />
            <p className="mt-1 text-right text-xs font-medium text-muted tabular-nums">{f.description.length}/2000 karakter</p>
          </div>

          {/* 6. Lokasi pada Peta + Alternatif Tanpa Koordinat */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-navy">6. Titik Lokasi pada Peta</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={applyAreaFallbackPoint}
                  className="min-h-11 rounded-lg border border-line bg-cloud px-3 py-1.5 text-xs font-bold text-navy hover:border-civic hover:text-civic sm:min-h-9 sm:px-2.5 sm:py-1 dark:bg-slate-800"
                >
                  Titik Pusat Kecamatan
                </button>
                <button
                  type="button"
                  onClick={gps}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-civic/30 bg-haze/70 px-3 py-1.5 text-xs font-bold text-civic hover:bg-civic hover:text-white sm:min-h-9 sm:py-1 dark:bg-blue-950/60 dark:text-blue-200"
                >
                  <LocateFixed className="size-3.5" aria-hidden="true" />
                  Gunakan GPS
                </button>
              </div>
            </div>

            <LocationPicker
              value={manualLocationOnly ? null : pos}
              onChange={(p) => {
                setManualLocationOnly(false)
                setPos(p)
              }}
              className="z-0 h-72"
            />
            <label className="mt-3 inline-flex min-h-9 items-center gap-2 text-xs font-semibold text-navy">
              <input
                type="checkbox"
                checked={manualLocationOnly}
                onChange={(e) => setManualLocationOnly(e.target.checked)}
                className="size-4 rounded border-line accent-civic"
              />
              <span>Peta tidak termuat / kirim dengan patokan wilayah manual saja (NFR 12.5)</span>
            </label>
            <p className="mt-1 text-xs text-muted tabular-nums">
              {manualLocationOnly
                ? 'Mode lokasi manual aktif: laporan tetap dikirim ke daftar tanpa pin peta.'
                : pos
                  ? `Titik dipilih (${pos[0].toFixed(5)}, ${pos[1].toFixed(5)}). Klik peta untuk menggeser titik.`
                  : 'Klik langsung pada peta untuk menandai titik kerusakan.'}
            </p>
          </div>

          {err && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
              {err}
            </p>
          )}

          <motion.button whileTap={{ scale: 0.98 }} type="submit" className={btnPrimary}>
            Tinjau Laporan Sebelum Kirim
          </motion.button>
        </form>

        <aside className="min-w-0 xl:col-span-5">
          <div className="xl:sticky xl:top-8">
            <div className="rounded-2xl border border-line bg-white p-5 shadow-soft dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between text-sm font-bold text-navy">
                <span>Kelengkapan Formulir</span>
                <span className="tabular-nums">{done} dari 6 bagian</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-line">
                <motion.div
                  className="h-full rounded-full bg-progress"
                  animate={{ width: `${(done / 6) * 100}%` }}
                  transition={{ type: 'spring', stiffness: 140, damping: 22 }}
                />
              </div>

              <Tilt className="mt-5 overflow-hidden rounded-2xl border border-line bg-cloud/40 shadow-soft dark:bg-slate-800/70">
                <div className="grid h-44 place-items-center bg-[#eaf1ff] dark:bg-slate-800">
                  {photo ? (
                    <img src={photo} alt="Pratinjau foto laporan" width={400} height={176} className="h-full w-full object-cover" />
                  ) : (
                    <CategoryIsoArt categoryName={f.category || categories[0].name} className="h-28 w-36" />
                  )}
                </div>
                <div className="space-y-2 p-5">
                  <StatusBadge status="Menunggu Verifikasi" />
                  <h2 className="font-display text-lg font-extrabold text-navy">
                    {f.title || 'Judul laporan fasilitas akan tampil di sini'}
                  </h2>
                  <p className="text-xs font-semibold text-civic">
                    {f.category || 'Kategori belum dipilih'} · {f.area || 'Kecamatan belum dipilih'}
                  </p>
                  <p className="line-clamp-3 text-xs leading-relaxed text-muted">
                    {f.description || 'Deskripsi singkat kondisi fasilitas publik yang perlu ditindaklanjuti.'}
                  </p>
                </div>
              </Tilt>
            </div>
          </div>
        </aside>
      </div>
    </DashboardShell>
  )
}
