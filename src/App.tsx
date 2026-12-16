import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { AuthProvider, useAuth, type Role } from './lib/auth'
import { ThemeProvider } from './lib/theme'
import { NavigationSkeleton, WorkspaceContentSkeleton } from './components/NavigationSkeleton'
import { PersistentWorkspaceShell, type WorkspaceRole } from './components/dashboard/DashboardShell'
import Landing from './pages/Landing'

const Auth = lazy(() => import('./pages/Auth'))
const Detail = lazy(() => import('./pages/Detail'))
const Create = lazy(() => import('./pages/Create'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const CitizenReportsPage = lazy(() =>
  import('./pages/CitizenPages').then((m) => ({ default: m.CitizenReportsPage })),
)
const CitizenMapPage = lazy(() =>
  import('./pages/CitizenPages').then((m) => ({ default: m.CitizenMapPage })),
)
const CitizenNotificationsPage = lazy(() =>
  import('./pages/CitizenPages').then((m) => ({ default: m.CitizenNotificationsPage })),
)
const CitizenSettingsPage = lazy(() =>
  import('./pages/CitizenPages').then((m) => ({ default: m.CitizenSettingsPage })),
)
const CitizenProfilePage = lazy(() =>
  import('./pages/CitizenPages').then((m) => ({ default: m.CitizenProfilePage })),
)
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const AdminReportsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminReportsPage })),
)
const AdminStatisticsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminStatisticsPage })),
)
const AdminCategoriesPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminCategoriesPage })),
)
const AdminSettingsPage = lazy(() =>
  import('./pages/AdminPages').then((m) => ({ default: m.AdminSettingsPage })),
)
const ReportsPage = lazy(() => import('./pages/Browse').then((m) => ({ default: m.ReportsPage })))
const MapPage = lazy(() => import('./pages/Browse').then((m) => ({ default: m.MapPage })))
const StatisticsPage = lazy(() => import('./pages/Statistics'))
const ApiDocsPage = lazy(() => import('./pages/ApiDocs'))

function Guard({ children, allowRole }: { children: ReactNode; allowRole?: Role }) {
  const { user, ready } = useAuth()
  const loc = useLocation()
  if (!ready && !user) {
    if (allowRole) {
      return (
        <PersistentWorkspaceShell role={allowRole === 'ADMIN' ? 'admin' : 'citizen'} defaultTitle={titleOf(loc.pathname)}>
          <WorkspaceContentSkeleton />
        </PersistentWorkspaceShell>
      )
    }
    return <NavigationSkeleton pathname={loc.pathname} />
  }
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />
  if (allowRole && user.role !== allowRole) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />
  }
  return <>{children}</>
}

function WorkspaceLayout({ role }: { role: WorkspaceRole }) {
  const loc = useLocation()
  const reduce = useReducedMotion()
  return (
    <PersistentWorkspaceShell role={role} defaultTitle={titleOf(loc.pathname)}>
      <Suspense fallback={<WorkspaceContentSkeleton />}>
        <motion.div
          key={loc.pathname}
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
      </Suspense>
    </PersistentWorkspaceShell>
  )
}

const TITLES: [RegExp, string][] = [
  [/^\/$/, 'Beranda'],
  [/^\/map$/, 'Peta Laporan'],
  [/^\/reports$/, 'Laporan Publik'],
  [/^\/reports\//, 'Detail Laporan'],
  [/^\/statistics$/, 'Statistik Publik'],
  [/^\/docs$/, 'Dokumentasi API'],
  [/^\/login$/, 'Masuk'],
  [/^\/register$/, 'Daftar Akun'],
  [/^\/dashboard$/, 'Ringkasan Warga'],
  [/^\/dashboard\/reports\/create$/, 'Buat Laporan'],
  [/^\/dashboard\/reports\//, 'Rincian Laporan'],
  [/^\/dashboard\/reports$/, 'Laporan Saya'],
  [/^\/dashboard\/map$/, 'Peta Sekitar'],
  [/^\/dashboard\/notifications$/, 'Notifikasi'],
  [/^\/dashboard\/settings$/, 'Pengaturan'],
  [/^\/dashboard\/profile$/, 'Profil Akun'],
  [/^\/admin$/, 'Konsol Admin'],
  [/^\/admin\/reports\//, 'Rincian Verifikasi'],
  [/^\/admin\/reports$/, 'Verifikasi Laporan'],
  [/^\/admin\/statistics$/, 'Analitik & Sebaran'],
  [/^\/admin\/categories$/, 'Kategori & AI'],
  [/^\/admin\/settings$/, 'Pengaturan Konsol'],
]

const titleOf = (path: string) => TITLES.find(([r]) => r.test(path))?.[1] ?? 'LOKARA'

const zoneOf = (path: string) =>
  path.startsWith('/admin')
    ? 'admin'
    : path.startsWith('/dashboard')
      ? 'citizen'
      : path === '/login' || path === '/register'
        ? 'auth'
        : 'public'

/**
 * Tirai transisi hanya tampil saat berpindah zona utama (masuk ke ruang kerja warga/admin
 * setelah terautentikasi, atau kembali ke beranda dari ruang kerja) agar navigasi harian tetap instan.
 */
function Shell() {
  const loc = useLocation()
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const prevPath = useRef(loc.pathname)
  const [curtain, setCurtain] = useState<{ key: number; label: string } | null>(null)
  const seq = useRef(0)

  useEffect(() => {
    const from = prevPath.current
    const to = loc.pathname
    if (to === from) return
    prevPath.current = to
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })

    const fromZone = zoneOf(from)
    const toZone = zoneOf(to)
    const enteringAuth = toZone === 'auth' && fromZone !== 'auth'
    const enteringCitizen = toZone === 'citizen' && fromZone !== 'citizen' && user?.role === 'CITIZEN'
    const enteringAdmin = toZone === 'admin' && fromZone !== 'admin' && user?.role === 'ADMIN'
    const exitingToHome = (fromZone === 'citizen' || fromZone === 'admin') && to === '/'

    if (reduce || (!enteringAuth && !enteringCitizen && !enteringAdmin && !exitingToHome)) {
      setCurtain(null)
      return
    }

    seq.current += 1
    const id = seq.current
    setCurtain({ key: id, label: titleOf(to) })
    const timer = window.setTimeout(() => {
      setCurtain((c) => (c?.key === id ? null : c))
    }, 1350)
    return () => window.clearTimeout(timer)
  }, [loc.pathname, reduce, user?.role])

  return (
    <>
      <Suspense fallback={<NavigationSkeleton pathname={loc.pathname} />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/:id" element={<Detail />} />
          <Route path="/statistics" element={<StatisticsPage />} />
          <Route path="/docs" element={<ApiDocsPage />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />

          {/* Area Warga (Mock Role: CITIZEN) */}
          <Route element={<Guard allowRole="CITIZEN"><WorkspaceLayout role="citizen" /></Guard>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/dashboard/reports" element={<CitizenReportsPage />} />
            <Route path="/dashboard/reports/create" element={<Create />} />
            <Route path="/dashboard/reports/:id" element={<Detail />} />
            <Route path="/dashboard/map" element={<CitizenMapPage />} />
            <Route path="/dashboard/notifications" element={<CitizenNotificationsPage />} />
            <Route path="/dashboard/settings" element={<CitizenSettingsPage />} />
            <Route path="/dashboard/profile" element={<CitizenProfilePage />} />
          </Route>

          {/* Area Admin (Mock Role: ADMIN) */}
          <Route element={<Guard allowRole="ADMIN"><WorkspaceLayout role="admin" /></Guard>}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/reports" element={<AdminReportsPage />} />
            <Route path="/admin/reports/:id" element={<Detail />} />
            <Route path="/admin/statistics" element={<AdminStatisticsPage />} />
            <Route path="/admin/categories" element={<AdminCategoriesPage />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      <AnimatePresence>
        {curtain && (
          <motion.div
            key={curtain.key}
            role="status"
            aria-label={`Membuka fitur ${curtain.label}`}
            initial={{ y: '110%' }}
            animate={{ y: ['110%', '0%', '0%', '-115%'] }}
            transition={{ duration: 1.25, times: [0, 0.32, 0.68, 1], ease: [0.76, 0, 0.24, 1] }}
            onAnimationComplete={() => setCurtain((c) => (c?.key === curtain.key ? null : c))}
            className="pointer-events-none fixed inset-0 z-[100] grid place-items-center bg-[#172b4d] text-white dark:bg-slate-950"
          >
            <div aria-hidden="true" className="absolute inset-x-0 -top-[6vw] h-[6vw] rounded-t-[100%] bg-[#172b4d] dark:bg-slate-950" />
            <div aria-hidden="true" className="absolute inset-x-0 -bottom-[6vw] h-[6vw] rounded-b-[100%] bg-[#172b4d] dark:bg-slate-950" />
            <div className="px-6 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">Menuju</p>
              <p className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{curtain.label}</p>
              <span className="mx-auto mt-5 block h-1 w-16 rounded-full bg-progress" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Shell />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
