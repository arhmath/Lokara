import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig, motion, useReducedMotion } from 'motion/react'
import { AuthProvider, useAuth } from './lib/auth'
import { ThemeProvider } from './lib/theme'
import Landing from './pages/Landing'

const Auth = lazy(() => import('./pages/Auth'))
const Detail = lazy(() => import('./pages/Detail'))
const Create = lazy(() => import('./pages/Create'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const ReportsPage = lazy(() => import('./pages/Browse').then((m) => ({ default: m.ReportsPage })))
const MapPage = lazy(() => import('./pages/Browse').then((m) => ({ default: m.MapPage })))

function Guard({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const loc = useLocation()
  return user ? <>{children}</> : <Navigate to="/login" state={{ from: loc.pathname }} replace />
}

const TITLES: [RegExp, string][] = [
  [/^\/$/, 'Beranda'], [/^\/map$/, 'Peta laporan'], [/^\/reports$/, 'Laporan'], [/^\/reports\//, 'Detail laporan'],
  [/^\/login$/, 'Masuk'], [/^\/register$/, 'Daftar'], [/^\/dashboard$/, 'Dashboard'], [/^\/admin$/, 'Dashboard Admin'],
  [/^\/dashboard\/reports$/, 'Laporan saya'], [/^\/dashboard\/reports\/create$/, 'Buat laporan'], [/^\/dashboard\/reports\//, 'Detail laporan'],
]
const titleOf = (path: string) => TITLES.find(([r]) => r.test(path))?.[1] ?? 'LOKARA'
const EASE = [0.76, 0, 0.24, 1] as const

/** Transisi halaman: lembar naik dari bawah menutup layar sambil menyebut halaman tujuan, lalu terus naik dan membuka halaman baru. */
function Shell() {
  const loc = useLocation()
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(loc)
  const [phase, setPhase] = useState<'idle' | 'in' | 'out'>('idle')
  const [run, setRun] = useState(0)
  const [label, setLabel] = useState('')
  const latest = useRef(loc)
  latest.current = loc

  useEffect(() => {
    if (loc.key === shown.key || phase === 'in') return
    if (reduce || loc.pathname === shown.pathname) { setShown(loc); return }
    setLabel(titleOf(loc.pathname))
    setRun((r) => r + 1)
    setPhase('in')
  }, [loc, shown, phase, reduce])

  const into = phase === 'in'
  return (
    <>
      <Suspense fallback={<p className="p-10 text-muted">Memuat…</p>}>
        <Routes location={shown}>
          <Route path="/" element={<Landing />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/:id" element={<Detail />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/dashboard" element={<Guard><Dashboard /></Guard>} />
          <Route path="/admin" element={<Guard><AdminDashboard /></Guard>} />
          <Route path="/dashboard/reports" element={<Guard><ReportsPage mine /></Guard>} />
          <Route path="/dashboard/reports/create" element={<Guard><Create /></Guard>} />
          <Route path="/dashboard/reports/:id" element={<Guard><Detail /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {phase !== 'idle' && (
        <motion.div
          key={`${run}-${phase}`} role="status" aria-label={`Membuka halaman ${label}`}
          initial={{ y: into ? '100%' : '0%' }} animate={{ y: into ? '0%' : '-100%' }} transition={{ duration: 0.55, ease: EASE }}
          onAnimationComplete={() => {
            if (into) { setShown(latest.current); window.scrollTo(0, 0); setPhase('out') } else setPhase('idle')
          }}
          className="fixed inset-0 z-[100] grid place-items-center bg-[#172b4d] text-white dark:bg-slate-950"
        >
          {/* tepi depan melengkung: di atas saat naik masuk, di bawah saat naik keluar */}
          <div aria-hidden="true" className={`absolute inset-x-0 h-[7vw] bg-[#172b4d] dark:bg-slate-950 ${into ? '-top-[7vw] rounded-t-[100%]' : '-bottom-[7vw] rounded-b-[100%]'}`} />
          <div className="px-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">Menuju</p>
            <p className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{label}</p>
            <span className="mx-auto mt-5 block h-1 w-16 rounded-full bg-progress" />
          </div>
        </motion.div>
      )}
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
