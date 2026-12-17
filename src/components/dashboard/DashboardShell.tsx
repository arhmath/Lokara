import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  PlusCircle,
  Settings,
  UserCircle2,
  type LucideIcon,
} from 'lucide-react'
import { Wordmark } from '../ui'
import { useAuth } from '../../lib/auth'
import { usePreferences } from '../../lib/preferences'
import { useTheme } from '../../lib/theme'
import { useNotificationsFeed, useReportsFeed } from '../../lib/store'

export type WorkspaceRole = 'citizen' | 'admin'

type NavEntry = {
  key: string
  label: string
  shortLabel: string
  to: string
  icon: LucideIcon
  match: (pathname: string) => boolean
  badge?: number
  accent?: boolean
}

const COLLAPSE_KEY = 'lokara.rightnav.collapsed.v1'

type HeaderMeta = { title: string; subtitle?: string }
type WorkspaceCtxValue = {
  setHeaderMeta: (meta: HeaderMeta) => void
  actionsSlot: HTMLDivElement | null
}
const WorkspaceShellContext = createContext<WorkspaceCtxValue | null>(null)

export function PersistentWorkspaceShell({
  role,
  defaultTitle,
  children,
}: {
  role: WorkspaceRole
  defaultTitle: string
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const [meta, setMetaState] = useState<HeaderMeta>({ title: defaultTitle, subtitle: undefined })
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null)

  useEffect(() => {
    setMetaState({ title: defaultTitle, subtitle: undefined })
  }, [pathname, defaultTitle])

  const setHeaderMeta = useCallback((next: HeaderMeta) => {
    setMetaState((prev) =>
      prev.title === next.title && prev.subtitle === next.subtitle ? prev : next,
    )
  }, [])

  const ctxVal = useMemo(() => ({ setHeaderMeta, actionsSlot }), [setHeaderMeta, actionsSlot])

  return (
    <WorkspaceShellContext.Provider value={ctxVal}>
      <DashboardShellInner
        role={role}
        title={meta.title}
        subtitle={meta.subtitle}
        actionsSlotRef={setActionsSlot}
      >
        {children}
      </DashboardShellInner>
    </WorkspaceShellContext.Provider>
  )
}

export function DashboardShell({
  role,
  title,
  subtitle,
  headerActions,
  children,
}: {
  role: WorkspaceRole
  title: string
  subtitle?: string
  headerActions?: ReactNode
  children: ReactNode
}) {
  const parent = useContext(WorkspaceShellContext)

  useLayoutEffect(() => {
    if (!parent) return
    parent.setHeaderMeta({ title, subtitle })
  }, [parent, title, subtitle])

  if (parent) {
    return (
      <>
        {headerActions && parent.actionsSlot ? createPortal(headerActions, parent.actionsSlot) : null}
        {children}
      </>
    )
  }

  return (
    <DashboardShellInner role={role} title={title} subtitle={subtitle} headerActions={headerActions}>
      {children}
    </DashboardShellInner>
  )
}

function DashboardShellInner({
  role,
  title,
  subtitle,
  headerActions,
  actionsSlotRef,
  children,
}: {
  role: WorkspaceRole
  title: string
  subtitle?: string
  headerActions?: ReactNode
  actionsSlotRef?: (el: HTMLDivElement | null) => void
  children: ReactNode
}) {
  const { user, signOut } = useAuth()
  const { theme } = useTheme()
  const { prefs } = usePreferences()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1'
    } catch {
      return false
    }
  })
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)
  const sheetTriggerRef = useRef<HTMLButtonElement>(null)

  const { reports } = useReportsFeed(role === 'admin' ? 'admin' : 'my', Boolean(user))
  const { unreadCount: unreadCitizenCount } = useNotificationsFeed(role === 'citizen' && Boolean(user))

  useEffect(() => {
    setMobileSheetOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileSheetOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileSheetOpen(false)
        sheetTriggerRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileSheetOpen])

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0')
      } catch {
        /* abaikan */
      }
      return next
    })
  }

  const pendingAdminCount = useMemo(
    () => reports.filter((r) => r.status === 'Menunggu Verifikasi').length,
    [reports],
  )

  const navItems: NavEntry[] = useMemo(() => {
    if (role === 'citizen') {
      return [
        {
          key: 'overview',
          label: 'Ringkasan Warga',
          shortLabel: 'Ringkasan',
          to: '/dashboard',
          icon: LayoutDashboard,
          match: (p) => p === '/dashboard',
        },
        {
          key: 'my-reports',
          label: 'Laporan Saya',
          shortLabel: 'Laporan',
          to: '/dashboard/reports',
          icon: FileText,
          match: (p) =>
            p === '/dashboard/reports' ||
            (p.startsWith('/dashboard/reports/') && p !== '/dashboard/reports/create'),
        },
        {
          key: 'create',
          label: 'Buat Laporan',
          shortLabel: 'Lapor',
          to: '/dashboard/reports/create',
          icon: PlusCircle,
          match: (p) => p === '/dashboard/reports/create',
          accent: true,
        },
        {
          key: 'map',
          label: 'Peta Sekitar',
          shortLabel: 'Peta',
          to: '/dashboard/map',
          icon: MapPin,
          match: (p) => p === '/dashboard/map',
        },
        {
          key: 'settings',
          label: 'Pengaturan',
          shortLabel: 'Setelan',
          to: '/dashboard/settings',
          icon: Settings,
          match: (p) => p === '/dashboard/settings',
        },
        {
          key: 'profile',
          label: 'Profil Akun',
          shortLabel: 'Profil',
          to: '/dashboard/profile',
          icon: UserCircle2,
          match: (p) => p === '/dashboard/profile',
        },
      ]
    }

    return [
      {
        key: 'admin-overview',
        label: 'Ringkasan Operasi',
        shortLabel: 'Ringkasan',
        to: '/admin',
        icon: LayoutDashboard,
        match: (p) => p === '/admin',
      },
      {
        key: 'admin-verify',
        label: 'Verifikasi Laporan',
        shortLabel: 'Verifikasi',
        to: '/admin/reports',
        icon: ClipboardCheck,
        match: (p) => p.startsWith('/admin/reports'),
        badge: pendingAdminCount > 0 ? pendingAdminCount : undefined,
      },
      {
        key: 'admin-stats',
        label: 'Analitik & Sebaran',
        shortLabel: 'Analitik',
        to: '/admin/statistics',
        icon: BarChart3,
        match: (p) => p === '/admin/statistics',
      },
      {
        key: 'admin-categories',
        label: 'Kategori & Asisten AI',
        shortLabel: 'Kategori',
        to: '/admin/categories',
        icon: Layers,
        match: (p) => p === '/admin/categories',
      },
      {
        key: 'admin-settings',
        label: 'Pengaturan Konsol',
        shortLabel: 'Setelan',
        to: '/admin/settings',
        icon: Settings,
        match: (p) => p === '/admin/settings',
      },
    ]
  }, [role, pendingAdminCount, unreadCitizenCount])

  const handleSignOut = () => {
    signOut()
    navigate('/login')
  }

  const initials = (user?.name ?? 'Warga')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

  const isAdmin = role === 'admin'
  const mobileNotifCount = prefs.notificationsEnabled ? (isAdmin ? pendingAdminCount : unreadCitizenCount) : 0
  const mobileNotifTo = isAdmin ? '/admin/reports' : '/dashboard/notifications'

  return (
    <div className="min-h-dvh bg-cloud text-navy">
      {/* Tautan lompat untuk pengguna keyboard (R-32) */}
      <div className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:inset-x-3 focus-within:top-3 focus-within:z-[90] focus-within:flex focus-within:flex-wrap focus-within:gap-2">
        <a
          href="#konten-utama"
          className="inline-flex min-h-11 items-center rounded-xl bg-civic px-4 py-2 text-sm font-semibold text-white shadow-lift"
        >
          Langsung ke konten utama
        </a>
        <a
          href="#nav-dashboard"
          className="hidden min-h-11 items-center rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-navy shadow-lift lg:inline-flex dark:bg-slate-900"
        >
          Langsung ke menu navigasi
        </a>
        <a
          href="#nav-mobile-dock"
          className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-navy shadow-lift lg:hidden dark:bg-slate-900"
        >
          Langsung ke menu bawah
        </a>
      </div>

      {/* Bar atas ringkas khusus layar HP & tablet (< 1024px) */}
      <header className="sticky top-0 z-30 border-b border-line/80 bg-white/95 px-4 py-2.5 backdrop-blur-md dark:bg-slate-900/95 lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wordmark />
            <span
              className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                isAdmin
                  ? 'bg-orange-100 text-orange-950 dark:bg-orange-950/80 dark:text-orange-200'
                  : 'bg-blue-100 text-blue-950 dark:bg-blue-950/80 dark:text-blue-200'
              }`}
            >
              {isAdmin ? 'Admin' : 'Warga'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              to={mobileNotifTo}
              aria-label={isAdmin ? 'Notifikasi antrean laporan' : 'Notifikasi laporan'}
              className={`relative grid size-11 place-items-center rounded-xl border border-line bg-cloud/70 transition-colors hover:border-civic hover:text-civic dark:bg-slate-800 ${
                pathname === '/dashboard/notifications' ? 'border-civic text-civic' : 'text-navy'
              }`}
            >
              <Bell className="size-4.5" aria-hidden="true" />
              {mobileNotifCount > 0 && (
                <span
                  className={`absolute top-1.5 right-1.5 inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white tabular-nums ${
                    isAdmin ? 'bg-coral' : 'bg-civic'
                  }`}
                >
                  {mobileNotifCount > 99 ? '99+' : mobileNotifCount}
                </span>
              )}
            </Link>

            <button
              ref={sheetTriggerRef}
              type="button"
              onClick={() => setMobileSheetOpen((v) => !v)}
              aria-expanded={mobileSheetOpen}
              aria-controls="mobile-account-sheet"
              aria-label="Menu akun dan peran"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-cloud/70 px-3 text-xs font-bold text-navy transition-colors hover:border-civic dark:bg-slate-800"
            >
              <span className="grid size-6 place-items-center rounded-full bg-civic text-[11px] font-extrabold text-white">
                {initials || 'LK'}
              </span>
              <span className="hidden sm:inline">{user?.name?.split(' ')[0] || 'Akun'}</span>
            </button>
          </div>
        </div>

        {/* Lembar aksi sekunder pada HP (ESC untuk tutup) */}
        <AnimatePresence>
          {mobileSheetOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileSheetOpen(false)}
                className="fixed inset-0 top-[61px] z-30 bg-slate-950/35"
                aria-hidden="true"
              />
              <motion.div
                id="mobile-account-sheet"
                role="dialog"
                aria-label="Opsi akun dan perpindahan ruang kerja"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="absolute inset-x-3 top-full z-40 mt-2 rounded-2xl border border-line bg-white p-4 shadow-lift dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-navy">{user?.name ?? 'Pengguna LOKARA'}</p>
                    <p className="truncate text-xs text-muted">{user?.email ?? 'Sesi simulasi browser'}</p>
                  </div>
                  <span className="rounded-full border border-line bg-cloud px-2.5 py-1 text-[11px] font-semibold text-muted dark:bg-slate-800">
                    Kota Palu
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {!isAdmin && (
                    <Link
                      to="/dashboard/profile"
                      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-cloud/70 px-4 py-2.5 text-xs font-bold text-navy transition-colors hover:border-civic hover:text-civic dark:bg-slate-800"
                    >
                      <UserCircle2 className="size-4 text-civic" aria-hidden="true" />
                      Buka Profil Akun
                    </Link>
                  )}
                  <Link
                    to={isAdmin ? '/admin/settings' : '/dashboard/settings'}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-cloud/70 px-4 py-2.5 text-xs font-bold text-navy transition-colors hover:border-civic hover:text-civic dark:bg-slate-800"
                  >
                    <Settings className="size-4 text-civic" aria-hidden="true" />
                    Pengaturan Aplikasi
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/80 px-4 py-2.5 text-xs font-bold text-red-900 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    Keluar dari Sesi
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </header>

      {/* Grid utama: Navigasi di KIRI (urutan DOM pertama sesuai bacaan kiri-ke-kanan) + Konten utama pada desktop */}
      <div className="mx-auto grid w-full max-w-[1440px] lg:grid-cols-[auto_minmax(0,1fr)]">
        {/* NAVIGASI KIRI (Desktop >= 1024px) */}
        <aside
          id="nav-dashboard"
          aria-label={isAdmin ? 'Panel navigasi kiri konsol admin' : 'Panel navigasi kiri dashboard warga'}
          className={`hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-line lg:bg-white lg:shadow-soft lg:transition-[width] lg:duration-300 dark:lg:bg-slate-900 ${
            collapsed ? 'lg:w-[88px]' : 'lg:w-[276px]'
          }`}
        >
          {/* Identitas atas + tombol lipat rel kiri */}
          <div className={`flex border-b border-line/80 px-4 py-4 ${collapsed ? 'flex-col items-center gap-3' : 'items-center justify-between gap-2'}`}>
            {!collapsed ? (
              <div className="min-w-0">
                <Wordmark />
                <p className="mt-1 truncate text-[11px] font-semibold text-muted">
                  {isAdmin ? 'Pusat Verifikasi & Koordinasi' : 'Pelaporan & Pantauan Warga'}
                </p>
              </div>
            ) : (
              <Link
                to="/"
                aria-label="LOKARA, ke halaman publik"
                title="LOKARA"
                className="grid size-10 shrink-0 place-items-center transition-transform hover:scale-105"
              >
                <img
                  src={theme === 'dark' ? '/lokara-logo-dark.png' : '/lokara-logo.png'}
                  alt=""
                  width={36}
                  height={36}
                  aria-hidden="true"
                  className="size-9 rounded-lg object-contain"
                />
              </Link>
            )}

            <button
              type="button"
              onClick={toggleCollapse}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Perluas panel navigasi kiri' : 'Ringkas panel navigasi kiri'}
              title={collapsed ? 'Perluas navigasi' : 'Ringkas navigasi'}
              className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-cloud/70 text-muted transition-colors hover:border-civic hover:text-civic dark:bg-slate-800"
            >
              {collapsed ? (
                <ChevronRight className="size-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Daftar menu utama di sisi kiri */}
          <nav
            aria-label={isAdmin ? 'Menu utama admin' : 'Menu utama warga'}
            className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4"
          >
            {!collapsed && (
              <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                Menu {isAdmin ? 'Konsol' : 'Warga'}
              </p>
            )}

            {navItems.map((item) => {
              const Icon = item.icon
              const active = item.match(pathname)
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  title={collapsed ? item.label : undefined}
                  className={`group relative flex min-h-12 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                    collapsed ? 'justify-center' : ''
                  } ${
                    active
                      ? isAdmin
                        ? 'text-orange-950 dark:text-white'
                        : 'text-civic dark:text-white'
                      : item.accent
                        ? 'border border-civic/25 bg-haze/60 text-civic hover:bg-civic hover:text-white dark:border-civic/40 dark:bg-civic/15 dark:text-blue-200'
                        : 'text-navy hover:bg-cloud dark:hover:bg-slate-800/80'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`left-nav-pill-${role}`}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className={`absolute inset-0 -z-0 rounded-2xl shadow-sm ${
                        isAdmin
                          ? 'border border-orange-300/90 border-b-2 bg-orange-50 dark:border-orange-500/40 dark:bg-orange-950/75'
                          : 'border border-civic/30 border-b-2 bg-haze dark:border-civic/40 dark:bg-blue-950/75'
                      }`}
                    />
                  )}

                  {/* Penanda tepi kiri aktif yang tetap terlihat saat mode ikon-saja */}
                  {active && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full ${
                        isAdmin ? 'bg-coral' : 'bg-civic'
                      }`}
                    />
                  )}

                  <span className="relative z-10 grid size-6 shrink-0 place-items-center">
                    <Icon
                      className={`size-5 transition-transform duration-200 group-hover:scale-105 ${
                        active
                          ? isAdmin
                            ? 'text-coral dark:text-amber-300'
                            : 'text-civic dark:text-blue-300'
                          : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>

                  {!collapsed && <span className="relative z-10 flex-1 truncate">{item.label}</span>}

                  {item.badge !== undefined && (
                    <span
                      className={`relative z-10 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                        collapsed ? 'absolute top-1.5 right-1.5' : ''
                      } ${
                        isAdmin
                          ? 'bg-coral text-white'
                          : 'bg-civic text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              )
            })}

            {/* Kartu status ringkas saat diperluas, atau tombol ikon notifikasi saat sidebar terlipat */}
            {!collapsed ? (
              <Link
                to={isAdmin ? '/admin/reports' : '/dashboard/notifications'}
                className={`mt-5 block rounded-2xl border p-3.5 text-xs transition-colors hover:border-civic/50 ${
                  isAdmin
                    ? 'border-orange-200/80 bg-surface-warm dark:border-orange-900/50 dark:bg-slate-800/70'
                    : 'border-line bg-cloud/70 dark:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center justify-between font-bold text-navy">
                  <span>{isAdmin ? 'Antrean Verifikasi' : 'Notifikasi & Status'}</span>
                  <Bell className={`size-3.5 ${isAdmin ? 'text-coral' : 'text-civic'}`} aria-hidden="true" />
                </div>
                <p className="mt-1 leading-relaxed text-muted">
                  {isAdmin
                    ? `${pendingAdminCount} laporan menunggu pemeriksaan awal admin.`
                    : !prefs.notificationsEnabled
                      ? 'Notifikasi dalam aplikasi sedang dinonaktifkan di Pengaturan.'
                      : unreadCitizenCount > 0
                        ? `${unreadCitizenCount} pembaruan riwayat laporan belum ditandai dibaca.`
                        : 'Semua riwayat tindak lanjut sudah terkini.'}
                </p>
              </Link>
            ) : (
              <Link
                to={isAdmin ? '/admin/reports' : '/dashboard/notifications'}
                aria-label={isAdmin ? 'Antrean verifikasi laporan' : 'Notifikasi laporan'}
                title={isAdmin ? 'Antrean Verifikasi' : 'Notifikasi & Status'}
                aria-current={pathname === '/dashboard/notifications' ? 'page' : undefined}
                className={`relative mt-3 flex min-h-12 items-center justify-center rounded-2xl border transition-colors ${
                  pathname === '/dashboard/notifications'
                    ? 'border-civic/40 bg-haze text-civic dark:bg-blue-950/75 dark:text-blue-200'
                    : 'border-line bg-cloud/60 text-navy hover:border-civic/50 hover:text-civic dark:bg-slate-800/60'
                }`}
              >
                <Bell className="size-5" aria-hidden="true" />
                {mobileNotifCount > 0 && (
                  <span
                    className={`absolute top-1.5 right-2 inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white tabular-nums ${
                      isAdmin ? 'bg-coral' : 'bg-civic'
                    }`}
                  >
                    {mobileNotifCount > 99 ? '99+' : mobileNotifCount}
                  </span>
                )}
              </Link>
            )}
          </nav>

          {/* Kaki panel kiri: kartu profil pengguna dan tombol keluar */}
          <div className="border-t border-line/80 p-3">
            <div className={`flex items-center gap-2.5 rounded-2xl border border-line bg-cloud/50 p-2.5 dark:bg-slate-800/60 ${collapsed ? 'flex-col' : ''}`}>
              <span
                aria-hidden="true"
                className={`grid size-9 shrink-0 place-items-center rounded-xl text-xs font-extrabold text-white ${
                  isAdmin ? 'bg-coral' : 'bg-civic'
                }`}
              >
                {initials || 'LK'}
              </span>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-navy">{user?.name ?? 'Warga Pelapor'}</p>
                  <p className="truncate text-[11px] text-muted">{isAdmin ? 'Operator Admin' : 'Akun Warga'}</p>
                </div>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Keluar dari akun"
                title="Keluar"
                className="grid size-9 shrink-0 place-items-center rounded-xl text-red-700 transition-colors hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-950/60"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>

        <main id="konten-utama" className="min-w-0 w-full px-4 pt-5 pb-safe-nav sm:px-6 lg:px-10 lg:py-8">
          {/* Kepala halaman terstruktur */}
          <header className="mb-6 flex flex-col gap-4 border-b border-line/80 pb-5 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-bold ${
                    isAdmin
                      ? 'bg-orange-100/90 text-orange-950 dark:bg-orange-950/70 dark:text-orange-200'
                      : 'bg-blue-100/90 text-blue-950 dark:bg-blue-950/70 dark:text-blue-200'
                  }`}
                >
                  {isAdmin ? 'Konsol Operasional Admin' : 'Ruang Pelapor Warga'}
                </span>
                <span aria-hidden="true">·</span>
                <span>Kota Palu, Sulawesi Tengah</span>
              </div>
              <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
                {title}
              </h1>
              {subtitle && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">{subtitle}</p>}
            </div>

            {actionsSlotRef ? (
              <div ref={actionsSlotRef} className="flex flex-wrap items-center gap-2.5 md:shrink-0" />
            ) : (
              headerActions && <div className="flex flex-wrap items-center gap-2.5 md:shrink-0">{headerActions}</div>
            )}
          </header>

          {children}
        </main>
      </div>

      {/* NAVIGASI BAWAH ALA APLIKASI HP (Mobile & Tablet < 1024px, maksimal 5 tab utama) */}
      <nav
        id="nav-mobile-dock"
        aria-label={isAdmin ? 'Navigasi bawah aplikasi admin' : 'Navigasi bawah aplikasi warga'}
        className="bottom-dock-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/90 bg-white/95 px-2 pt-1.5 shadow-[0_-8px_28px_-12px_rgba(23,43,77,0.18)] backdrop-blur-lg dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5 items-end gap-1">
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon
            const active = item.match(pathname)

            if (item.accent) {
              return (
                <li key={item.key} className="flex justify-center">
                  <Link
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex min-h-[54px] w-full flex-col items-center justify-center rounded-2xl px-1 pt-1 pb-2 text-[11px] font-extrabold transition-transform active:scale-95 ${
                      active
                        ? 'bg-civic-deep text-white shadow-lift'
                        : 'bg-civic text-white shadow-soft hover:bg-civic-deep'
                    }`}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                    <span className="mt-0.5 truncate">{item.shortLabel}</span>
                    {active && (
                      <motion.span
                        layoutId={`bottom-nav-pill-${role}`}
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="absolute inset-x-2 bottom-1 h-1 rounded-full bg-white/95"
                      />
                    )}
                  </Link>
                </li>
              )
            }

            return (
              <li key={item.key}>
                <Link
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex min-h-[54px] flex-col items-center justify-center rounded-2xl px-1 pt-1 pb-2 text-[11px] font-bold transition-colors active:scale-95 ${
                    active
                      ? isAdmin
                        ? 'text-coral dark:text-amber-300'
                        : 'text-civic dark:text-blue-300'
                      : 'text-muted hover:text-navy'
                  }`}
                >
                  <span className="relative">
                    <Icon className="size-5" aria-hidden="true" />
                    {item.badge !== undefined && (
                      <span
                        className={`absolute -top-1.5 -right-2.5 inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white tabular-nums ${
                          isAdmin ? 'bg-coral' : 'bg-civic'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 max-w-full truncate">{item.shortLabel}</span>
                  {active && (
                    <motion.span
                      layoutId={`bottom-nav-pill-${role}`}
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className={`absolute inset-x-1.5 bottom-0.5 h-1 rounded-full ${
                        isAdmin ? 'bg-coral' : 'bg-civic'
                      }`}
                    />
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
