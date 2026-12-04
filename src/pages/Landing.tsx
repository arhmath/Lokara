import { Suspense, lazy, useEffect, useLayoutEffect, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { Flip, Magnetic, SplitWords } from '../components/fx'
import { Badge, Footer, Header, btnGhost, btnPrimary, card } from '../components/ui'

const CityScene = lazy(() => import('../components/CityScene'))
const CityJourney = lazy(() => import('../components/CityJourney'))
const CategoryShelf = lazy(() => import('../components/CategoryShelf'))
const LokaraDispatchRig = lazy(() => import('../components/anatomy/LokaraDispatchRig'))
import { categories, flow } from '../data'

gsap.registerPlugin(ScrollTrigger)

// Satu ikon garis per kategori (urutan sama dengan `categories`).
const CAT_ICON = [
  'M4 20 8 4M20 20 16 4M12 4v3M12 10.5v3M12 17v3',
  'M13 3 9 10l5 3-4 8',
  'M3 7h18M3 12h18M3 17h18M8 7v5M16 12v5',
  'M9 21h6M12 21V9M7 9a5 5 0 0 1 10 0z',
  'M4 5h16v14H4zM9 5v14M15 5v14',
  'M12 21V10M5 4h14l-2 3 2 3H5z',
  'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v5M12 16v.01',
]

const STEPS = [
  ['Foto dan tandai lokasi', 'Ambil foto kerusakan, lalu tandai titiknya di peta. Cukup beberapa menit.', 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'],
  ['Admin memeriksa', 'Setiap laporan diperiksa lebih dulu sebelum diteruskan ke pihak terkait.', 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4'],
  ['Pantau sampai selesai', 'Status dan catatan berubah terbuka, jadi kamu selalu tahu sudah sampai mana.', 'M4 19V9M10 19V5M16 19v-7M22 19H2'],
] as const

const canWebGL = (): boolean => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

const TRUST = ['Diperiksa admin', 'Identitas pelapor dijaga', 'Riwayat status terbuka']

// Contoh laporan (data simulasi) yang menemani miniatur kota.
const LIVE = [
  ['LOK-0042', 'Jalan berlubang', 'Dalam Koordinasi', 'bg-indigo-500', ''],
  ['LOK-0045', 'Lampu jalan mati', 'Menunggu Verifikasi', 'bg-amber-500', 'hidden sm:block'],
  ['LOK-0031', 'Trotoar rusak', 'Selesai', 'bg-progress', 'hidden sm:block'],
] as const

const Check = () => (
  <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-progress-deep" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
)

export default function Landing() {
  const [gl] = useState(canWebGL)
  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.hero-in', { y: 24, autoAlpha: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out' })
      gsap.utils.toArray<HTMLElement>('.tl-step').forEach((el) =>
        ScrollTrigger.create({ trigger: el, start: 'top 70%', toggleClass: { targets: el, className: 'is-active' } }),
      )
    })
    mm.add('(prefers-reduced-motion: reduce)', () => {
      document.querySelectorAll('.tl-step').forEach((el) => el.classList.add('is-active'))
    })
    return () => mm.revert()
  }, [])

  // Bagian 3D dimuat lazy sehingga tinggi halaman berubah setelah ScrollTrigger dihitung.
  // Tanpa refresh, pemicu animasi LOK/ARA dan judul di bawahnya salah posisi dan teksnya tetap tersembunyi.
  useEffect(() => {
    const main = document.querySelector('main')
    if (!main) return
    let t = 0
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t)
      t = window.setTimeout(() => ScrollTrigger.refresh(), 120)
    })
    ro.observe(main)
    return () => { ro.disconnect(); window.clearTimeout(t) }
  }, [])

  return (
    <>
      <Header />

      <main>
        {/* Hero: teks dan scene 3D menempati kolomnya masing-masing, tidak saling menimpa. */}
        <section className="relative overflow-hidden">
          <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-6 pb-16 pt-8 lg:grid-cols-12 lg:gap-8 lg:pb-24 lg:pt-14">
            <div className="lg:col-span-6">
              <p className="hero-in inline-flex items-center gap-2 rounded-full border border-civic/15 bg-white px-3 py-1 text-xs font-semibold text-civic shadow-soft">
                <span className="size-2 rounded-full bg-progress" aria-hidden="true" />
                Pelaporan fasilitas publik di Kota Palu, Sulteng
              </p>
              <SplitWords as="h1" delay={0.15} className="mt-5 font-display text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.4rem]" text="Suara warga, tepat di titik masalahnya." />
              <p className="hero-in mt-5 max-w-md text-lg leading-relaxed text-muted">
                Laporkan jalan berlubang, lampu mati, atau drainase tersumbat, lalu pantau setiap tindak lanjutnya sampai selesai.
              </p>
              <div className="hero-in mt-8 flex flex-wrap gap-3">
                <Magnetic strength={0.15}><Link to="/dashboard/reports/create" className={btnPrimary}>Buat laporan</Link></Magnetic>
                <Link to="/map" className={btnGhost}>Lihat peta laporan</Link>
              </div>
              <ul className="hero-in mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-muted">
                {TRUST.map((t) => <li key={t} className="inline-flex items-center gap-1.5"><Check />{t}</li>)}
              </ul>
            </div>
            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-[2rem] border border-white bg-gradient-to-b from-[#d6e5ff] via-[#e9f1ff] to-white shadow-lift">
                <div className="h-[300px] sm:h-[360px] lg:h-[400px]">
                  <Suspense fallback={null}><CityScene className="h-full w-full" /></Suspense>
                </div>
                <ul className="grid gap-px border-t border-line bg-line sm:grid-cols-3" aria-label="Contoh laporan (data simulasi)">
                  {LIVE.map(([code, title, status, dot, cls]) => (
                    <li key={code} className={`bg-white/90 px-4 py-3 text-xs ${cls}`}>
                      <p className="truncate font-bold text-navy" title={code}>{title}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 font-medium text-muted"><span className={`size-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />{status}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-3 text-center text-xs text-muted">Laporan pada miniatur kota adalah data simulasi.</p>
            </div>
          </div>
        </section>

        {/* Perjalanan laporan: kamera menyusuri miniatur kota mengikuti scroll (3D). Fallback 2D bila WebGL tidak ada. */}
        {gl ? (
          <Suspense fallback={<section id="cara" className="h-[60vh]" />}><CityJourney /></Suspense>
        ) : (
          <>
        {/* Cara melapor */}
        <section id="cara" className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-20">
          <div className="grid gap-5 md:grid-cols-3">
            {STEPS.map(([t, d, icon], i) => (
              <motion.div key={t} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ delay: i * 0.1, duration: 0.5 }} whileHover={{ y: -4 }} className={`${card} p-6 transition-shadow hover:shadow-lift`}>
                <div className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-2xl bg-civic/10 text-civic">
                    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>
                  </span>
                  <span className="font-display text-sm font-bold text-muted">0{i + 1}</span>
                </div>
                <h3 className="mt-5 font-display text-xl font-extrabold">{t}</h3>
                <p className="mt-2 leading-relaxed text-muted">{d}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Alur status */}
        <section id="alur" className="mx-auto grid max-w-6xl scroll-mt-24 gap-12 px-6 pb-24 lg:grid-cols-12">
          <div className="self-start lg:sticky lg:top-28 lg:col-span-4">
            <SplitWords as="h2" scroll className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl" text="Dari laporan sampai selesai, terlihat jelas." />
            <p className="mt-4 leading-relaxed text-muted">
              Status hanya berubah setelah ada dasar yang jelas. Pesan yang sekadar diteruskan tidak dihitung sebagai penanganan.
            </p>
          </div>
          <div className="lg:col-span-8">
            <div className="mb-10">
              <Suspense fallback={<div className="h-[340px] rounded-2xl border border-line bg-white" />}>
                <LokaraDispatchRig />
              </Suspense>
            </div>
            <ol id="alur-list" className="pl-12">
              {flow.map((s, i) => (
                <li key={s.name} className="tl-step group relative pb-4 last:pb-0">
                  <span className="absolute -left-12 top-5 z-10 grid size-7 place-items-center rounded-full border-2 border-line bg-white text-xs font-bold text-muted transition-colors duration-500 group-[.is-active]:border-civic group-[.is-active]:bg-civic group-[.is-active]:text-white">
                    {i + 1}
                  </span>
                  {i < flow.length - 1 && (
                    <span className="absolute -left-[35px] top-[34px] -bottom-[34px] w-0.5 bg-line transition-colors duration-700 group-[.is-active]:bg-civic" aria-hidden="true" />
                  )}
                  <div className={`${card} p-5 transition-all duration-500 group-[.is-active]:border-civic/30 group-[.is-active]:shadow-lift`}>
                    <Badge tone={s.tone}>{s.name}</Badge>
                    <p className="mt-2 max-w-md leading-relaxed">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-8 flex flex-wrap items-center gap-2 text-sm text-muted">
              Laporan juga bisa berstatus
              <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-900">Ditolak</span>
              dengan alasan, atau
              <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-800">Duplikat</span>
              jika masalahnya sudah tercatat.
            </p>
          </div>
        </section>

          </>
        )}

        {/* Kategori: maket objek interaktif (3D). */}
        <section id="kategori" className="scroll-mt-24 bg-white py-24">
          <div className="mx-auto max-w-6xl px-6">
            <SplitWords as="h2" scroll className="max-w-xl font-display text-3xl font-extrabold tracking-tight sm:text-4xl" text="Delapan jenis masalah yang bisa kamu laporkan." />
            <p className="mt-4 max-w-xl leading-relaxed text-muted">
              Unggah foto jalan berlubang, retakan jalan, atau trotoar rusak, dan AI akan menyarankan kategorinya. Kamu tetap bisa mengubahnya, dan admin tetap memverifikasi.
            </p>
            <div className="mt-12">
              {gl ? (
                <Suspense fallback={<div className="h-[400px]" />}><CategoryShelf /></Suspense>
              ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((c, i) => (
                <motion.li key={c.name} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ delay: (i % 4) * 0.07, duration: 0.45 }} whileHover={{ y: -4 }} className="group flex flex-col items-start gap-4 rounded-2xl border border-line bg-cloud p-5 transition-colors hover:border-civic/30 hover:bg-white hover:shadow-lift">
                  <span className="grid size-11 place-items-center rounded-xl bg-civic/10 text-civic transition-colors group-hover:bg-civic group-hover:text-white">
                    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={CAT_ICON[i]} /></svg>
                  </span>
                  <span className="font-semibold leading-snug">{c.name}</span>
                  {c.ai && <span className="mt-auto rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-progress-deep">Disarankan AI</span>}
                </motion.li>
              ))}
            </ul>
              )}
            </div>
          </div>
        </section>

        {/* Arti nama */}
        <section id="nama" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-24">
          <div className="grid gap-10 overflow-hidden rounded-3xl bg-navy p-8 text-white sm:p-12 md:grid-cols-2">
            <div>
              <Flip className="font-display text-6xl font-extrabold tracking-tight sm:text-7xl" text="LOK" />
              <p className="mt-3 max-w-sm text-lg leading-relaxed text-white/80">
                Lokasi: titik tempat masalah fasilitas publik ditemukan.
              </p>
            </div>
            <div>
              <Flip className="font-display text-6xl font-extrabold tracking-tight text-progress sm:text-7xl" text="ARA" />
              <p className="mt-3 max-w-sm text-lg leading-relaxed text-white/80">
                Suara: aspirasi dan partisipasi masyarakat.
              </p>
            </div>
          </div>
        </section>

        {/* Prinsip */}
        <section className="mx-auto max-w-6xl px-6 pb-24">
          <div className="grid gap-5 md:grid-cols-3">
            {[
              ['AI membantu, manusia memutuskan', 'Rekomendasi kategori hanyalah saran. Setiap laporan diperiksa admin sebelum diproses.'],
              ['Lokasi dan identitasmu dijaga', 'Identitas pelapor tidak ditampilkan ke publik, dan lokasi sensitif tidak dipetakan secara presisi.'],
              ['Data simulasi diberi label', 'Angka dan contoh di halaman ini bukan data nyata, dan kami tidak mengklaim perbaikan yang belum terjadi.'],
            ].map(([t, d]) => (
              <div key={t} className={`${card} border-t-4 border-t-civic p-6`}>
                <h3 className="font-display text-xl font-extrabold">{t}</h3>
                <p className="mt-2 leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-6 pb-24">
          <div className="rounded-3xl bg-gradient-to-br from-civic to-civic-deep px-8 py-14 text-white shadow-lift sm:px-14">
            <SplitWords as="h2" scroll className="max-w-2xl font-display text-3xl font-extrabold tracking-tight sm:text-4xl" text="Kota yang lebih baik dimulai dari satu laporan." />
            <p className="mt-4 max-w-lg text-white/90">Lihat sesuatu yang rusak di sekitarmu? Foto, tandai lokasinya, dan kirim.</p>
            <Link to="/dashboard/reports/create" className="mt-8 inline-flex min-h-11 items-center rounded-xl bg-white px-6 py-3 font-semibold text-civic-deep transition duration-200 hover:-translate-y-0.5 hover:bg-cloud hover:shadow-lift">Buat laporan</Link>
          </div>
        </section>
      </main>

      <Footer />
    </>
  )
}
