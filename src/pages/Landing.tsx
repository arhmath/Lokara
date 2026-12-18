import { Suspense, lazy, useEffect, useLayoutEffect, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { Flip, Magnetic, SplitWords } from '../components/fx'
import { Badge, Footer, Header, btnGhost, btnPrimary, card } from '../components/ui'
import { LottieIcon, type LottieName } from '../components/LottieIcon'
import { CategoryIsoArt } from '../components/dashboard/CivicIllustrations'

const CityScene = lazy(() => import('../components/CityScene'))
const CityJourney = lazy(() => import('../components/CityJourney'))
const CategoryShelf = lazy(() => import('../components/CategoryShelf'))
const FlowIllustration = lazy(() => import('../components/FlowIllustration'))
import { categories, flow } from '../data'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })

const STEPS: readonly [string, string, LottieName][] = [
  ['Foto dan tandai lokasi', 'Ambil foto kerusakan, lalu tandai titiknya di peta. Cukup beberapa menit.', 'camera'],
  ['Admin memeriksa', 'Setiap laporan diperiksa lebih dulu sebelum diteruskan ke pihak terkait.', 'shield'],
  ['Pantau sampai selesai', 'Status dan catatan berubah terbuka, jadi kamu selalu tahu sudah sampai mana.', 'chart'],
]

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

/** Hiasan arsitektural lampu jalan PJU beserta sorot cahaya lembut (terhubung langsung ke domain fasilitas publik LOKARA). */
function StreetLampDecor({ className = '', warm = false }: { className?: string; warm?: boolean }) {
  const beamColor = warm ? '#fbbf24' : '#60a5fa'
  const poleColor = warm ? 'rgba(255,255,255,0.28)' : 'rgba(37,99,235,0.22)'
  return (
    <svg viewBox="0 0 180 260" fill="none" aria-hidden="true" className={`pointer-events-none select-none ${className}`}>
      <defs>
        <linearGradient id={warm ? 'lamp-beam-warm' : 'lamp-beam-cool'} x1="68" y1="42" x2="68" y2="250" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={beamColor} stopOpacity="0.32" />
          <stop offset="65%" stopColor={beamColor} stopOpacity="0.08" />
          <stop offset="100%" stopColor={beamColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Sorot cahaya lampu */}
      <polygon points="56,42 84,42 132,250 8,250" fill={`url(#${warm ? 'lamp-beam-warm' : 'lamp-beam-cool'})`} />
      {/* Tiang dan lengan lampu PJU */}
      <path d="M138 256V54c0-18-12-28-30-28H72" stroke={poleColor} strokeWidth="4" strokeLinecap="round" />
      <rect x="54" y="22" width="28" height="8" rx="4" fill={poleColor} />
      {/* Sumber cahaya */}
      <ellipse cx="68" cy="33" rx="10" ry="3.5" fill={beamColor} fillOpacity="0.85" />
    </svg>
  )
}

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
    let lastH = main.scrollHeight
    let t = 0
    const ro = new ResizeObserver(() => {
      const nextH = main.scrollHeight
      if (Math.abs(nextH - lastH) < 40) return
      lastH = nextH
      window.clearTimeout(t)
      t = window.setTimeout(() => ScrollTrigger.refresh(), 180)
    })
    ro.observe(main)
    return () => { ro.disconnect(); window.clearTimeout(t) }
  }, [])

  return (
    <>
      <Header />

      <main className="overflow-x-clip">
        {/* Hero: teks dan scene 3D menempati kolomnya masing-masing, tidak saling menimpa. */}
        <section className="relative overflow-hidden">
          <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden="true" />
          <StreetLampDecor className="absolute right-2 top-0 hidden h-64 w-44 opacity-60 lg:block dark:opacity-75" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:pb-24 lg:pt-14">
            <div className="min-w-0 lg:col-span-6">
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
            <div className="min-w-0 lg:col-span-6">
              <div className="relative overflow-hidden rounded-[2rem] border border-line border-b-2 bg-[#e3edff] shadow-lift dark:border-slate-800 dark:bg-slate-900">
                <div className="h-[300px] sm:h-[360px] lg:h-[400px]">
                  <Suspense
                    fallback={
                      <div role="status" aria-label="Memuat miniatur kota 3D" className="grid h-full w-full place-items-center p-6">
                        <div className="w-full max-w-xs space-y-3">
                          <div className="mx-auto h-36 w-52 animate-pulse rounded-2xl bg-white/60 dark:bg-slate-800" />
                          <div className="mx-auto h-3 w-32 animate-pulse rounded-full bg-white/60 dark:bg-slate-800" />
                        </div>
                      </div>
                    }
                  >
                    <CityScene className="h-full w-full" />
                  </Suspense>
                </div>
                <ul className="grid gap-px border-t border-line bg-line sm:grid-cols-3" aria-label="Contoh laporan (data simulasi)">
                  {LIVE.map(([code, title, status, dot, cls]) => (
                    <li key={code} className={`bg-white/90 px-4 py-3 text-xs dark:bg-slate-900/90 ${cls}`}>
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

        {/* Perjalanan laporan: kamera menyusuri miniatur kota mengikuti scroll (3D). */}
        {gl && (
          <Suspense
            fallback={
              <section id="cara" role="status" aria-label="Memuat ilustrasi perjalanan laporan 3D" className="relative h-[280svh] lg:h-[360svh]">
                <div className="sticky top-0 h-[100svh] overflow-hidden bg-[#e3edff] px-4 py-12 sm:px-6 dark:bg-slate-950">
                  <div className="mx-auto flex h-full max-w-6xl items-end lg:items-center">
                    <div className="w-full max-w-sm space-y-4 rounded-3xl border border-white/80 bg-white/85 p-6 shadow-lift dark:border-slate-800 dark:bg-slate-900/85">
                      <div className="flex items-center justify-between">
                        <div className="h-4 w-16 animate-pulse rounded-full bg-line dark:bg-slate-800" />
                        <div className="h-6 w-28 animate-pulse rounded-full bg-line dark:bg-slate-800" />
                      </div>
                      <div className="h-7 w-3/4 animate-pulse rounded-xl bg-line dark:bg-slate-800" />
                      <div className="space-y-2">
                        <div className="h-3.5 w-full animate-pulse rounded-full bg-line/80 dark:bg-slate-800" />
                        <div className="h-3.5 w-5/6 animate-pulse rounded-full bg-line/80 dark:bg-slate-800" />
                      </div>
                      <div className="flex gap-1.5 pt-2">
                        {[1, 2, 3, 4].map((n) => (
                          <div key={n} className="h-1.5 flex-1 animate-pulse rounded-full bg-line dark:bg-slate-800" />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            }
          >
            <CityJourney />
          </Suspense>
        )}

        {/* Cara melapor dengan ikon animasi Lottie */}
        <section id={!gl ? 'cara' : 'fitur-lottie'} className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-20 pt-6">
          <div className="grid gap-5 md:grid-cols-3">
            {STEPS.map(([t, d, iconName], i) => (
              <motion.div key={t} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ delay: i * 0.1, duration: 0.5 }} className="rounded-3xl border border-line bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-2xl bg-civic/10">
                    <LottieIcon name={iconName} className="size-10" />
                  </span>
                  <span className="font-display text-sm font-bold text-muted">0{i + 1}</span>
                </div>
                <h3 className="mt-5 font-display text-xl font-extrabold">{t}</h3>
                <p className="mt-2 leading-relaxed text-muted">{d}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Pemisah visual bergaya marka jalan & titik koordinat */}
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-6 pb-12" aria-hidden="true">
          <div className="h-px flex-1 border-t border-dashed border-line" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-[11px] font-bold tracking-wide text-muted shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <span className="size-1.5 rounded-full bg-civic" />
            ALUR PENANGANAN
          </span>
          <div className="h-px flex-1 border-t border-dashed border-line" />
        </div>

        {/* Alur status */}
        <section id="alur" className="mx-auto grid max-w-6xl scroll-mt-24 gap-12 px-4 pb-24 sm:px-6 lg:grid-cols-12">
          <div className="min-w-0 self-start lg:sticky lg:top-28 lg:col-span-5">
            <SplitWords as="h2" scroll className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl" text="Dari laporan sampai selesai, terlihat jelas." />
            <p className="mt-4 leading-relaxed text-muted">
              Status hanya berubah setelah ada dasar yang jelas. Pesan yang sekadar diteruskan tidak dihitung sebagai penanganan.
            </p>
            <Suspense
              fallback={
                <div role="status" aria-label="Memuat ilustrasi alur status" className="mt-6 space-y-3 rounded-2xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="h-40 animate-pulse rounded-xl bg-cloud dark:bg-slate-800" />
                  <div className="flex gap-2">
                    <div className="h-3 w-1/3 animate-pulse rounded-full bg-cloud dark:bg-slate-800" />
                    <div className="h-3 w-1/4 animate-pulse rounded-full bg-cloud dark:bg-slate-800" />
                  </div>
                </div>
              }
            >
              <FlowIllustration />
            </Suspense>
          </div>
          <div className="min-w-0 lg:col-span-7">
            <ol id="alur-list" className="pl-12">
              {flow.map((s, i) => (
                <li key={s.name} className="tl-step group relative pb-4 last:pb-0">
                  <span className="absolute -left-12 top-5 z-10 grid size-7 place-items-center rounded-full border-2 border-line bg-white text-xs font-bold text-muted transition-colors duration-500 group-[.is-active]:border-civic group-[.is-active]:bg-civic group-[.is-active]:text-white dark:bg-slate-900">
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
              <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-900 dark:bg-red-950/70 dark:text-red-300">Ditolak</span>
              dengan alasan, atau
              <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-300">Duplikat</span>
              jika masalahnya sudah tercatat.
            </p>
          </div>
        </section>

        {/* Kategori: maket objek interaktif (3D). */}
        <section id="kategori" className="scroll-mt-24 bg-white py-24 dark:bg-slate-900">
          <div className="mx-auto max-w-6xl px-6">
            <SplitWords as="h2" scroll className="max-w-xl font-display text-3xl font-extrabold tracking-tight sm:text-4xl" text="Tujuh jenis masalah yang bisa kamu laporkan." />
            <p className="mt-4 max-w-xl leading-relaxed text-muted">
              Unggah foto jalan rusak, trotoar rusak, atau penumpukan sampah, dan AI akan menyarankan kategorinya. Kamu tetap bisa mengubahnya, dan admin tetap memverifikasi.
            </p>
            <div className="mt-12">
              {gl ? (
                <Suspense
                  fallback={
                    <div role="status" aria-label="Memuat rak kategori 3D" className="overflow-hidden rounded-[2rem] border border-line bg-cloud p-6 dark:border-slate-800 dark:bg-slate-900">
                      <div className="h-[240px] animate-pulse rounded-2xl bg-white/70 sm:h-[320px] dark:bg-slate-800" />
                      <div className="mt-4 flex flex-wrap gap-2">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div key={n} className="h-10 w-28 animate-pulse rounded-xl bg-white/80 dark:bg-slate-800" />
                        ))}
                      </div>
                    </div>
                  }
                >
                  <CategoryShelf />
                </Suspense>
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {categories.map((c, i) => (
                    <motion.li key={c.name} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ delay: (i % 4) * 0.07, duration: 0.45 }} whileHover={{ y: -4 }} className="group flex flex-col items-start gap-4 rounded-2xl border border-line bg-cloud p-5 transition-colors hover:border-civic/40 hover:bg-white hover:shadow-lift dark:hover:bg-slate-800">
                      <div className="grid h-16 w-20 place-items-center overflow-hidden rounded-xl border border-line/60 bg-white shadow-sm transition-transform duration-200 group-hover:scale-105 dark:bg-slate-900">
                        <CategoryIsoArt categoryName={c.name} className="h-16 w-20" />
                      </div>
                      <span className="font-semibold leading-snug text-navy">{c.name}</span>
                      {c.ai && <span className="mt-auto rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-progress-deep dark:bg-emerald-950/70 dark:text-emerald-300">Disarankan AI</span>}
                    </motion.li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* Arti nama */}
        <section id="nama" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24">
          <div className="relative grid gap-10 overflow-hidden rounded-3xl bg-[#172b4d] p-6 text-white dark:border dark:border-slate-800 dark:bg-slate-900 sm:p-12 md:grid-cols-2">
            <StreetLampDecor warm className="absolute -top-2 right-4 h-60 w-40 opacity-85" />
            <div className="relative z-10">
              <Flip className="font-display text-6xl font-extrabold tracking-tight sm:text-7xl" text="LOK" />
              <p className="mt-3 max-w-sm text-lg leading-relaxed text-white/80">
                Lokasi: titik tempat masalah fasilitas publik ditemukan.
              </p>
            </div>
            <div className="relative z-10">
              <Flip className="font-display text-6xl font-extrabold tracking-tight text-blue-400 dark:text-amber-400 sm:text-7xl" text="ARA" />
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
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 sm:pb-24">
          <div className="relative overflow-hidden rounded-3xl border-b-4 border-civic-deep bg-civic px-6 py-10 text-white shadow-lift sm:px-14 sm:py-14">
            <StreetLampDecor warm className="absolute -top-2 right-4 hidden h-64 w-44 opacity-75 sm:block" />
            <div className="relative z-10">
              <SplitWords as="h2" scroll className="max-w-2xl font-display text-3xl font-extrabold tracking-tight sm:text-4xl" text="Kota yang lebih baik dimulai dari satu laporan." />
              <p className="mt-4 max-w-lg text-white/90">Lihat sesuatu yang rusak di sekitarmu? Foto, tandai lokasinya, dan kirim.</p>
              <Link to="/dashboard/reports/create" className="mt-8 inline-flex min-h-11 items-center rounded-xl bg-white px-6 py-3 font-semibold text-civic-deep transition duration-200 hover:-translate-y-0.5 hover:bg-cloud hover:shadow-lift">Buat laporan</Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  )
}
