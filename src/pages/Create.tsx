import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { Tilt } from '../components/fx'
import { Page, StatusBadge, btnGhost, btnPrimary, inputCls } from '../components/ui'
import { LocationPicker } from '../components/ReportMap'
import { categories, regions } from '../data'
import { addReport } from '../lib/store'
import { useAuth } from '../lib/auth'

// Mengecilkan foto lewat canvas sekaligus membuang metadata EXIF (termasuk GPS).
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, 800 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k)
  c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.7)
}

export default function Create() {
  const { user } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ title: '', category: '', description: '', area: '' })
  const [photo, setPhoto] = useState<string>()
  const [pos, setPos] = useState<[number, number] | null>(null)
  const [err, setErr] = useState('')
  const [review, setReview] = useState(false)
  const done = [f.title.trim().length >= 5, !!f.category, f.description.trim().length >= 10, !!f.area, !!photo, !!pos].filter(Boolean).length
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const onPhoto = async (file?: File) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return setErr('Foto harus berformat JPG, PNG, atau WebP.')
    if (file.size > 8 * 1024 * 1024) return setErr('Ukuran foto maksimal 8 MB.')
    setErr('')
    setPhoto(await shrink(file))
  }
  const gps = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => setPos([p.coords.latitude, p.coords.longitude]),
      () => setErr('Lokasi tidak bisa diakses. Klik peta untuk menandai lokasinya.'),
    )

  const toReview = (e: FormEvent) => {
    e.preventDefault()
    if (f.title.trim().length < 5) return setErr('Judul minimal 5 karakter.')
    if (!f.category) return setErr('Pilih kategori laporan.')
    if (f.description.trim().length < 10) return setErr('Deskripsi minimal 10 karakter.')
    if (!f.area) return setErr('Pilih wilayah.')
    if (!photo) return setErr('Unggah foto bukti.')
    if (!pos) return setErr('Tandai lokasi pada peta.')
    setErr('')
    setReview(true)
  }
  const send = () => {
    const r = addReport({ ...f, photo, lat: pos![0], lng: pos![1], owner: user!.email })
    nav(`/reports/${r.id}`, { state: { created: true } })
  }

  if (review)
    return (
      <Page title="Tinjau laporan" intro="Periksa sekali lagi sebelum dikirim.">
        <div className="space-y-4 rounded-2xl border border-line bg-white p-6 shadow-soft dark:bg-slate-900">
          <img src={photo} alt="Pratinjau foto bukti" className="max-h-64 w-full rounded-xl object-cover" />
          <h2 className="font-display text-2xl font-extrabold">{f.title}</h2>
          <p className="text-sm text-muted">{f.category} · {f.area}</p>
          <p className="leading-relaxed">{f.description}</p>
          <p className="text-sm text-muted">Koordinat: {pos![0].toFixed(5)}, {pos![1].toFixed(5)}</p>
        </div>
        <div className="mt-6 flex gap-3">
          <button onClick={() => setReview(false)} className={btnGhost}>Ubah</button>
          <button onClick={send} className={btnPrimary}>Kirim laporan</button>
        </div>
      </Page>
    )

  return (
    <Page wide title="Buat laporan" intro="Foto, tandai lokasinya, dan ceritakan singkat masalahnya.">
      <div className="grid gap-10 lg:grid-cols-12">
      <form onSubmit={toReview} className="space-y-6 rounded-2xl border border-line bg-white p-6 shadow-soft dark:bg-slate-900 lg:col-span-7" noValidate>
        <div>
          <label htmlFor="photo" className="mb-1 block text-sm font-semibold">Foto bukti</label>
          <input id="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onPhoto(e.target.files?.[0])} className={`${inputCls} cursor-pointer file:mr-4 file:cursor-pointer file:rounded-lg file:border-0 file:bg-civic/10 file:px-4 file:py-1.5 file:font-semibold file:text-civic`} />
          {photo && <img src={photo} alt="Pratinjau foto" className="mt-3 max-h-48 rounded-xl object-cover" />}
          <p className="mt-2 text-xs text-muted">Rekomendasi kategori otomatis dari AI belum terhubung. Pilih kategori secara manual. Metadata foto (termasuk lokasi GPS) dihapus saat diunggah.</p>
        </div>
        <div><label htmlFor="title" className="mb-1 block text-sm font-semibold">Judul</label>
          <input id="title" value={f.title} onChange={set('title')} maxLength={80} className={inputCls} placeholder="Contoh: Lubang besar di depan pasar" /></div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div><label htmlFor="cat" className="mb-1 block text-sm font-semibold">Kategori</label>
            <select id="cat" value={f.category} onChange={set('category')} className={inputCls}>
              <option value="">Pilih kategori</option>{categories.map((c) => <option key={c.name}>{c.name}</option>)}
            </select></div>
          <div><label htmlFor="area" className="mb-1 block text-sm font-semibold">Wilayah</label>
            <select id="area" value={f.area} onChange={set('area')} className={inputCls}>
              <option value="">Pilih wilayah</option>{regions.map((r) => <option key={r}>{r}</option>)}
            </select></div>
        </div>
        <div><label htmlFor="desc" className="mb-1 block text-sm font-semibold">Deskripsi</label>
          <textarea id="desc" rows={4} maxLength={500} value={f.description} onChange={set('description')} className={inputCls} />
          <p className="mt-1 text-xs text-muted">{f.description.length}/500</p></div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">Lokasi</span>
            <button type="button" onClick={gps} className="min-h-11 cursor-pointer text-sm font-semibold text-civic">Gunakan lokasi saya</button>
          </div>
          <LocationPicker value={pos} onChange={setPos} className="z-0 h-72" />
          <p className="mt-2 text-xs text-muted">{pos ? 'Lokasi sudah ditandai. Klik peta untuk memindahkannya.' : 'Klik peta untuk menandai titik kerusakan.'}</p>
        </div>
        {err && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{err}</p>}
        <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }} className={btnPrimary}>Tinjau laporan</motion.button>
      </form>
      <aside className="lg:col-span-5">
        <div className="lg:sticky lg:top-28">
          <div className="mb-2 flex items-center justify-between text-sm font-semibold"><span>Kelengkapan</span><span>{done}/6</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-line"><motion.div className="h-full rounded-full bg-progress" animate={{ width: `${(done / 6) * 100}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} /></div>
          <Tilt className="mt-6 overflow-hidden rounded-3xl border border-line bg-white shadow-lift dark:bg-slate-900">
            <div className="grid h-44 place-items-center bg-gradient-to-br from-[#e3edff] to-[#cfe0ff] dark:from-slate-800 dark:to-slate-900">
              {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <svg viewBox="0 0 24 24" className="size-14 text-progress" aria-hidden="true"><path fill="currentColor" d="M12 2C7.6 2 4.5 5.2 4.5 9.4 4.5 14.6 12 22 12 22s7.5-7.4 7.5-12.6C19.5 5.2 16.4 2 12 2z" /></svg>}
            </div>
            <div className="space-y-2 p-5">
              <StatusBadge status="Menunggu Verifikasi" />
              <p className="font-display text-xl font-extrabold">{f.title || 'Judul laporanmu'}</p>
              <p className="text-sm text-muted">{f.category || 'Kategori'} · {f.area || 'Wilayah'}</p>
              <p className="line-clamp-3 text-sm leading-relaxed">{f.description || 'Deskripsi singkat akan tampil di sini.'}</p>
            </div>
          </Tilt>
          <p className="mt-3 text-center text-xs text-muted">Pratinjau langsung laporanmu</p>
        </div>
      </aside>
      </div>
    </Page>
  )
}
