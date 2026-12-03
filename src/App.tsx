import { Suspense, lazy, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig, motion } from 'motion/react'
import { AuthProvider, useAuth } from './lib/auth'
import Landing from './pages/Landing'

const Auth = lazy(() => import('./pages/Auth'))
const Detail = lazy(() => import('./pages/Detail'))
const Create = lazy(() => import('./pages/Create'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const ReportsPage = lazy(() => import('./pages/Browse').then((m) => ({ default: m.ReportsPage })))
const MapPage = lazy(() => import('./pages/Browse').then((m) => ({ default: m.MapPage })))

function Guard({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const loc = useLocation()
  return user ? <>{children}</> : <Navigate to="/login" state={{ from: loc.pathname }} replace />
}

function Shell() {
  const loc = useLocation()
  return (
    <>
      {/* Transisi halaman singkat (fade + geser tipis), tanpa tirai penutup layar. */}
      <motion.div key={loc.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
        <Suspense fallback={<p className="p-10 text-muted">Memuat…</p>}>
          <Routes location={loc}>
            <Route path="/" element={<Landing />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/reports/:id" element={<Detail />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />
            <Route path="/dashboard" element={<Guard><Dashboard /></Guard>} />
            <Route path="/dashboard/reports" element={<Guard><ReportsPage mine /></Guard>} />
            <Route path="/dashboard/reports/create" element={<Guard><Create /></Guard>} />
            <Route path="/dashboard/reports/:id" element={<Guard><Detail /></Guard>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </motion.div>
    </>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <Shell />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  )
}
