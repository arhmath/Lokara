import { Link, NavLink, useLocation } from 'react-router-dom'
import { useEffect, useState, type ImgHTMLAttributes, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ShieldAlert } from 'lucide-react'
import { SplitWords } from './fx'
import { flow, priorityMeta, statusHex, statusTone, toneClass, type Priority, type Status, type Tone } from '../data'
import { fetchAuthorizedBlobUrl, getToken } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useTheme } from '../lib/theme'

export const card = 'rounded-2xl border border-line border-b-2 bg-white shadow-soft dark:border-slate-800 dark:border-b-slate-950 dark:bg-slate-900'
export const btnPrimary = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border-b-2 border-civic-deep bg-civic px-6 py-3 font-semibold text-white shadow-soft transition duration-200 hover:-translate-y-0.5 hover:bg-civic-deep hover:shadow-lift active:translate-y-0 disabled:opacity-50'
export const btnGhost = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line border-b-2 bg-white px-6 py-3 font-semibold text-navy shadow-soft transition duration-200 hover:-translate-y-0.5 hover:border-civic hover:text-civic active:translate-y-0 dark:border-slate-700 dark:bg-slate-900'
export const inputCls = 'w-full min-h-11 rounded-xl border border-line bg-white px-4 py-3 text-navy shadow-sm transition-colors placeholder:text-muted/70 hover:border-civic/40 focus:border-civic dark:bg-slate-900'

export function AuthImg({
  src,
  alt,
  className = '',
  onLoad,
  onError,
  ...rest
}: ImgHTMLAttributes<HTMLImageElement> & { src: string; alt: string }) {
  const isInline = src.startsWith('data:') || src.startsWith('blob:')
  const [resolved, setResolved] = useState<string>(isInline ? src : '')
  const [previewUrl, setPreviewUrl] = useState<string>('')
  const [progress, setProgress] = useState<number>(isInline ? 100 : 0)
  const [imgReady, setImgReady] = useState<boolean>(isInline)

  useEffect(() => {
    if (isInline) {
      setResolved(src)
      setPreviewUrl('')
      setProgress(100)
      setImgReady(true)
      return
    }
    const ctrl = new AbortController()
    let objUrl = ''
    setResolved('')
    setPreviewUrl('')
    setProgress(4)
    setImgReady(false)

    fetchAuthorizedBlobUrl(src, ctrl.signal, (pct, nextPreview) => {
      if (ctrl.signal.aborted) return
      setProgress(pct)
      if (nextPreview) setPreviewUrl(nextPreview)
    })
      .then((u) => {
        if (ctrl.signal.aborted) {
          URL.revokeObjectURL(u)
          return
        }
        objUrl = u
        setPreviewUrl('')
        setProgress(100)
        setResolved(u)
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          setPreviewUrl('')
          setProgress(100)
          setResolved(src)
        }
      })

    return () => {
      ctrl.abort()
      if (objUrl) URL.revokeObjectURL(objUrl)
    }
  }, [src, isInline])

  const activeSrc = resolved || previewUrl
  const loading = !(resolved && imgReady && progress >= 100)
  const hasExplicitHeight = /\bh-(?:\[?\d|full|px|auto)/.test(className)

  return (
    <div
      className={`relative overflow-hidden bg-cloud/80 dark:bg-slate-800/80 ${
        loading && !hasExplicitHeight ? 'min-h-40' : ''
      } ${className}`}
    >
      {activeSrc && (
        <img
          src={activeSrc}
          alt={alt}
          onLoad={(e) => {
            if (resolved) setImgReady(true)
            onLoad?.(e)
          }}
          onError={(e) => {
            if (resolved) {
              setImgReady(true)
              onError?.(e)
            }
          }}
          style={{
            clipPath: loading ? `inset(0 0 ${Math.max(0, 100 - progress)}% 0)` : 'inset(0 0 0% 0)',
            transition: 'clip-path 150ms ease-out',
          }}
          className="block h-full w-full object-cover"
          {...rest}
        />
      )}

      {loading && (
        <div
          aria-label={`Memuat foto ${progress}%`}
          className="pointer-events-none absolute inset-0"
        >
          <div
            className="absolute inset-x-0 top-0 border-b-2 border-civic bg-civic/10 transition-[height] duration-150 ease-out"
            style={{ height: `${progress}%` }}
          />
          <span className="absolute right-2 bottom-2 rounded-md bg-slate-900/80 px-2 py-0.5 text-[11px] font-bold text-white tabular-nums shadow-sm">
            {progress}%
          </span>
        </div>
      )}
    </div>
  )
}

export function Wordmark({ light = false }: { light?: boolean }) {
  const { theme } = useTheme()
  const logoSrc = light || theme === 'dark' ? '/lokara-logo-dark.png' : '/lokara-logo.png'
  return (
    <Link to="/" className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap" aria-label="LOKARA, ke beranda">
      <motion.img
        src={logoSrc}
        alt=""
        width={32}
        height={32}
        aria-hidden="true"
        whileHover={{ rotate: [0, -8, 6, 0], y: -2 }}
        transition={{ duration: 0.45 }}
        className="size-8 rounded-lg object-contain"
      />
      <span className={`font-display text-xl font-bold tracking-tight ${light ? 'text-white' : 'text-navy'}`}>
        LOK<span className="text-civic dark:text-amber-400">ARA</span>
      </span>
    </Link>
  )
}

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${toneClass[tone]}`}>{children}</span>
}
export const StatusBadge = ({ status }: { status: Status }) => <Badge tone={statusTone[status]}>{status}</Badge>

export function PriorityBadge({ priority }: { priority?: Priority }) {
  if (!priority) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-line bg-cloud px-2.5 py-1 text-xs font-medium text-muted dark:bg-slate-800/80">
        Belum ditetapkan
      </span>
    )
  }
  const meta = priorityMeta[priority]
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${meta.badgeCls}`}>
      <span className="size-1.5 rounded-full" style={{ backgroundColor: meta.dot }} aria-hidden="true" />
      {meta.label}
    </span>
  )
}

const navLink = ({ isActive }: { isActive: boolean }) =>
  `block rounded-xl px-4 py-3 font-semibold transition-colors ${isActive ? 'bg-haze text-civic' : 'text-navy hover:bg-haze'}`

function NavItem({ to, end, children }: { to: string; end?: boolean; children: ReactNode }) {
  return (
    <NavLink to={to} end={end} className="relative inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-2.5 py-2 transition-colors hover:text-civic xl:px-3.5">
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-civic/10" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
          <span className={isActive ? 'text-civic' : ''}>{children}</span>
        </>
      )}
    </NavLink>
  )
}

const LANDING_SECTIONS = [
  { id: 'cara', label: 'Cara Kerja' },
  { id: 'alur', label: 'Alur Status' },
  { id: 'kategori', label: 'Kategori' },
  { id: 'nama', label: 'Tentang' },
] as const

/** Header melayang berbentuk kapsul. Di layar kecil, menu tautan dilipat ke tombol hamburger. */
export function Header() {
  const { user, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(() => (typeof window !== 'undefined' ? window.scrollY > 16 : false))
  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const isLanding = pathname === '/'
  const workspaceTo = user?.role === 'ADMIN' ? '/admin' : '/dashboard'
  const workspaceLabel = user?.role === 'ADMIN' ? 'Konsol Admin' : 'Dashboard'

  return (
    <header className={`sticky top-0 z-40 transition-[padding] duration-300 ${scrolled ? 'px-3 pt-3' : 'px-0 pt-0'}`}>
      <nav
        className={`mx-auto flex items-center justify-between gap-2 transition-all duration-300 ${
          scrolled
            ? 'max-w-6xl rounded-2xl border border-white/80 bg-white/85 px-4 py-2 shadow-soft backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85'
            : 'w-full max-w-full rounded-none border-b border-line/80 bg-white/95 px-4 py-2.5 shadow-none backdrop-blur-md sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/95'
        }`}
        aria-label="Navigasi utama"
      >
        <Wordmark />
        <ul className="hidden items-center gap-0.5 text-[13px] font-medium text-muted lg:flex xl:gap-1 xl:text-sm">
          {LANDING_SECTIONS.map((sec) => (
            <li key={sec.id}>
              {isLanding ? (
                <a
                  href={`#${sec.id}`}
                  className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-2.5 py-2 transition-colors hover:bg-civic/10 hover:text-civic xl:px-3.5"
                >
                  {sec.label}
                </a>
              ) : (
                <Link
                  to={`/#${sec.id}`}
                  className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-2.5 py-2 transition-colors hover:bg-civic/10 hover:text-civic xl:px-3.5"
                >
                  {sec.label}
                </Link>
              )}
            </li>
          ))}
          <li><NavItem to="/map">Peta</NavItem></li>
          <li><NavItem to="/reports" end>Laporan</NavItem></li>
          <li><NavItem to="/statistics">Statistik</NavItem></li>
          {user && <li><NavItem to={workspaceTo}>{workspaceLabel}</NavItem></li>}
        </ul>
        <div className="flex shrink-0 items-center gap-1 text-sm">
          <button
            type="button"
            onClick={toggle}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
            className="grid size-11 cursor-pointer place-items-center rounded-xl text-navy transition-colors hover:bg-haze"
          >
            {theme === 'dark' ? (
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
          </button>
          {user ? (
            <button onClick={signOut} className="hidden min-h-11 cursor-pointer whitespace-nowrap px-3 font-semibold text-navy transition-colors hover:text-civic lg:block">Keluar</button>
          ) : (
            <Link to="/login" className="hidden min-h-11 items-center whitespace-nowrap px-3 font-semibold text-navy transition-colors hover:text-civic lg:inline-flex">Masuk</Link>
          )}
          <motion.span whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} className="shrink-0">
            <Link to="/dashboard/reports/create" className={`${btnPrimary} whitespace-nowrap !px-2.5 !py-2 text-xs sm:!px-4 sm:text-sm`}>Buat laporan</Link>
          </motion.span>
          <button
            type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu-mobile" aria-label={open ? 'Tutup menu' : 'Buka menu'}
            className="grid size-11 cursor-pointer place-items-center rounded-xl text-navy transition-colors hover:bg-haze lg:hidden"
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div id="menu-mobile" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} className="absolute inset-x-3 top-full mt-2 rounded-2xl border border-line bg-white p-2 shadow-lift dark:bg-slate-900 lg:hidden">
            {LANDING_SECTIONS.map((sec) =>
              isLanding ? (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-4 py-3 font-semibold text-navy transition-colors hover:bg-haze"
                >
                  {sec.label}
                </a>
              ) : (
                <Link
                  key={sec.id}
                  to={`/#${sec.id}`}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-4 py-3 font-semibold text-navy transition-colors hover:bg-haze"
                >
                  {sec.label}
                </Link>
              ),
            )}
            <NavLink to="/map" onClick={() => setOpen(false)} className={navLink}>Peta</NavLink>
            <NavLink to="/reports" end onClick={() => setOpen(false)} className={navLink}>Laporan</NavLink>
            <NavLink to="/statistics" onClick={() => setOpen(false)} className={navLink}>Statistik</NavLink>
            {user && <NavLink to={workspaceTo} onClick={() => setOpen(false)} className={navLink}>{workspaceLabel}</NavLink>}
            {user ? (
              <button onClick={() => { setOpen(false); signOut() }} className="block w-full cursor-pointer rounded-xl px-4 py-3 text-left font-semibold text-navy transition-colors hover:bg-haze">Keluar</button>
            ) : (
              <NavLink to="/login" onClick={() => setOpen(false)} className={navLink}>Masuk</NavLink>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="border-t border-line bg-white dark:bg-slate-900">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-10 text-sm text-muted md:flex-row md:items-center md:justify-between">
        <Wordmark />
        <p className="max-w-xl leading-relaxed">
          LOKARA bukan kanal pengaduan resmi pemerintah. Untuk keadaan darurat atau ancaman langsung, hubungi layanan darurat atau otoritas yang berwenang.{' '}
          <Link to="/docs" className="font-semibold text-civic hover:underline">API Docs</Link>
        </p>
      </div>
    </footer>
  )
}

export function Page({ title, intro, children, wide = false }: { title: string; intro?: string; children: ReactNode; wide?: boolean }) {
  return (
    <>
      <Header />
      <main className={`mx-auto px-4 pb-16 pt-8 sm:px-6 ${wide ? 'max-w-6xl' : 'max-w-2xl'}`}>
        <SplitWords as="h1" delay={0.1} text={title} className="font-display text-3xl font-extrabold tracking-tight sm:text-5xl" />
        {intro && (
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-3 max-w-xl leading-relaxed text-muted">
            {intro}
          </motion.p>
        )}
        <div className="mt-8">{children}</div>
      </main>
      <Footer />
    </>
  )
}

/** Lima tahap penanganan dalam satu pandangan, supaya warga langsung tahu laporannya sudah sampai mana. */
export function Stepper({ status }: { status: Status }) {
  const idx = flow.findIndex((f) => f.name === status)
  if (idx < 0)
    return (
      <div className={`${card} flex flex-wrap items-center gap-3 p-5 text-sm`}>
        <StatusBadge status={status} />
        <span className="text-muted">Laporan ini tidak masuk ke tahap penanganan. Lihat catatan pada riwayat status.</span>
      </div>
    )
  return (
    <div className={`${card} p-5`}>
      <ol className="flex flex-col gap-4 sm:grid sm:grid-cols-5 sm:gap-0" aria-label="Tahapan laporan">
        {flow.map((s, i) => {
          const done = i < idx, cur = i === idx
          const final = cur && i === flow.length - 1
          return (
            <li key={s.name} aria-current={cur ? 'step' : undefined} className="relative flex items-center gap-3 sm:flex-col sm:gap-0 sm:px-1 sm:text-center">
              {i > 0 && (
                <>
                  <span aria-hidden="true" className={`absolute left-3.5 -top-4 h-4 w-0.5 -translate-x-1/2 transition-colors duration-500 sm:hidden ${i <= idx ? 'bg-civic' : 'bg-line'}`} />
                  <span aria-hidden="true" className={`absolute right-1/2 top-3.5 hidden h-0.5 w-full -translate-y-1/2 transition-colors duration-500 sm:block ${i <= idx ? 'bg-civic' : 'bg-line'}`} />
                </>
              )}
              <span className={`relative z-10 grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold transition-colors duration-300 ${done ? 'border-civic bg-civic text-white' : final ? 'border-progress bg-progress text-white ring-4 ring-progress/20' : cur ? 'border-civic bg-white text-civic ring-4 ring-civic/15 dark:bg-slate-900' : 'border-line bg-white text-muted dark:bg-slate-900'}`}>
                {done || final ? (
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
                ) : i + 1}
              </span>
              <span className={`text-xs font-semibold leading-tight sm:mt-2 ${cur ? 'text-navy' : 'text-muted'}`}>{s.name}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function PasswordIdentityConfirm({
  idPrefix,
  confirmName,
  onConfirmNameChange,
  confirmEmail,
  onConfirmEmailChange,
  confirmAware,
  onConfirmAwareChange,
  namePlaceholder = 'Nama sesuai akun',
  emailPlaceholder = 'Email sesuai akun',
}: {
  idPrefix: string
  confirmName: string
  onConfirmNameChange: (value: string) => void
  confirmEmail: string
  onConfirmEmailChange: (value: string) => void
  confirmAware: boolean
  onConfirmAwareChange: (value: boolean) => void
  namePlaceholder?: string
  emailPlaceholder?: string
}) {
  return (
    <div
      role="alert"
      className="space-y-3 rounded-2xl border border-amber-300/90 bg-amber-50/90 p-4 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
        <div>
          <p className="font-extrabold">Konfirmasi bahwa ini benar-benar Anda</p>
          <p className="mt-0.5 leading-relaxed opacity-90">
            Tuliskan kembali <strong>nama tampilan</strong> dan <strong>email akun</strong> Anda agar yakin sebelum mengganti kata sandi.
          </p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-confirm-name`} className="mb-1 block font-bold">
            Tuliskan kembali nama
          </label>
          <input
            id={`${idPrefix}-confirm-name`}
            name="name"
            value={confirmName}
            onChange={(e) => onConfirmNameChange(e.target.value)}
            placeholder={namePlaceholder}
            className={`${inputCls} text-sm`}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-confirm-email`} className="mb-1 block font-bold">
            Tuliskan kembali email
          </label>
          <input
            id={`${idPrefix}-confirm-email`}
            name="email"
            type="email"
            value={confirmEmail}
            onChange={(e) => onConfirmEmailChange(e.target.value)}
            placeholder={emailPlaceholder}
            className={`${inputCls} text-sm`}
          />
        </div>
      </div>
      <label className="flex cursor-pointer items-center gap-2 font-semibold">
        <input
          type="checkbox"
          checked={confirmAware}
          onChange={(e) => onConfirmAwareChange(e.target.checked)}
          className="size-4 rounded border-amber-400 accent-civic"
        />
        <span>Saya sadar dan mengonfirmasi ingin mengganti kata sandi akun ini.</span>
      </label>
    </div>
  )
}

/** Keterangan warna titik pada peta. */
export function Legend() {
  const items: [string, Status][] = [
    ['Menunggu', 'Menunggu Verifikasi'], ['Terverifikasi', 'Terverifikasi'], ['Diproses', 'Dalam Koordinasi'],
    ['Selesai', 'Selesai'], ['Ditolak', 'Ditolak'], ['Duplikat', 'Duplikat'],
  ]
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-muted" aria-label="Keterangan warna titik">
      {items.map(([label, s]) => (
        <li key={label} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ background: statusHex[s] }} aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  )
}
