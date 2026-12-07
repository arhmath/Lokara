import { Component, Suspense, lazy, useEffect, useState, type FocusEvent, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Shield, UserCheck } from 'lucide-react'
import { Wordmark, btnPrimary, inputCls } from '../components/ui'
import type { Spot } from '../components/AuthDrive'
import { MOCK_ACCOUNTS, useAuth, type Role } from '../lib/auth'

const AuthDrive = lazy(() => import('../components/AuthDrive'))

const canWebGL = (): boolean => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

class CanvasBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function resolveTarget(role: Role, from?: string): string {
  if (role === 'ADMIN') {
    return from && from.startsWith('/admin') ? from : '/admin'
  }
  return from && from.startsWith('/dashboard') ? from : '/dashboard'
}

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const reg = mode === 'register'
  const { loginWithCredentials, registerAccount } = useAuth()
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [show, setShow] = useState(false)
  const [spot, setSpot] = useState<Spot>('idle')
  const [gl] = useState(canWebGL)

  useEffect(() => {
    setErr('')
    setSpot('idle')
  }, [mode])

  const onFocus = (e: FocusEvent<HTMLFormElement>) => {
    const n = (e.target as unknown as HTMLInputElement).name
    if (n === 'name' || n === 'email' || n === 'password') setSpot(n)
  }

  const loginWithMock = (mockEmail: string, mockPassword: string) => {
    setEmail(mockEmail)
    setPw(mockPassword)
    const res = loginWithCredentials(mockEmail, mockPassword)
    if (!res.ok) {
      setErr(res.error)
      return
    }
    setErr('')
    setSpot('done')
    nav(resolveTarget(res.user.role, from), { replace: true })
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const cleanEmail = email.trim()
    const cleanName = name.trim()

    if (reg) {
      if (cleanName.length < 2) {
        setErr('Nama tampilan minimal 2 karakter.')
        return
      }
      if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
        setErr('Format email belum benar. Contoh: warga@lokara.id')
        return
      }
      if (pw.length < 6) {
        setErr('Kata sandi minimal 6 karakter.')
        return
      }
      const res = registerAccount({ name: cleanName, email: cleanEmail, password: pw })
      if (!res.ok) {
        setErr(res.error)
        return
      }
      setErr('')
      setSpot('done')
      nav('/dashboard', { replace: true })
      return
    }

    if (!cleanEmail) {
      setErr('Masukkan email akun mock terlebih dahulu.')
      return
    }
    if (!pw) {
      setErr('Masukkan kata sandi akun mock.')
      return
    }
    const res = loginWithCredentials(cleanEmail, pw)
    if (!res.ok) {
      setErr(res.error)
      return
    }
    setErr('')
    setSpot('done')
    nav(resolveTarget(res.user.role, from), { replace: true })
  }

  const mockCitizen = MOCK_ACCOUNTS.find((a) => a.role === 'CITIZEN')!
  const mockAdmin = MOCK_ACCOUNTS.find((a) => a.role === 'ADMIN')!

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative z-10 order-2 flex flex-col bg-white px-6 py-8 dark:bg-slate-950 sm:px-12 lg:order-1">
        <Wordmark />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <p className="text-sm font-bold text-civic">{reg ? 'Registrasi Akun Mock' : 'Akses Ruang Kerja'}</p>
          <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-navy">
            {reg ? 'Daftar Akun Warga' : 'Masuk ke LOKARA'}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {reg
              ? 'Akun baru otomatis terdaftar sebagai Warga Pelapor dan tersimpan di penyimpanan lokal.'
              : 'Masuk menggunakan akun mock User (Warga) atau Admin di bawah ini.'}
          </p>

          {!reg && (
            <div className="mt-6 rounded-2xl border border-line bg-cloud/70 p-4 dark:bg-slate-900/80">
              <p className="text-xs font-extrabold text-navy">Akun Mock Tersedia (Klik untuk masuk)</p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => loginWithMock(mockCitizen.email, mockCitizen.password)}
                  className="flex flex-col items-start gap-1 rounded-xl border border-civic/30 bg-white p-3 text-left transition-colors hover:border-civic hover:bg-haze/70 dark:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-civic">
                    <UserCheck className="size-4 shrink-0" aria-hidden="true" />
                    Mock User (Warga)
                  </span>
                  <span className="text-[11px] font-semibold text-navy">{mockCitizen.email}</span>
                  <span className="text-[11px] text-muted">Sandi: {mockCitizen.password}</span>
                </button>

                <button
                  type="button"
                  onClick={() => loginWithMock(mockAdmin.email, mockAdmin.password)}
                  className="flex flex-col items-start gap-1 rounded-xl border border-orange-300 bg-orange-50/90 p-3 text-left transition-colors hover:border-coral hover:bg-orange-100/80 dark:border-orange-800 dark:bg-orange-950/60"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-coral">
                    <Shield className="size-4 shrink-0" aria-hidden="true" />
                    Mock Admin
                  </span>
                  <span className="text-[11px] font-semibold text-navy">{mockAdmin.email}</span>
                  <span className="text-[11px] text-muted">Sandi: {mockAdmin.password}</span>
                </button>
              </div>
            </div>
          )}

          <form onSubmit={submit} onFocus={onFocus} className="mt-6 space-y-4" noValidate>
            {reg && (
              <div>
                <label htmlFor="name" className="mb-1 block text-xs font-bold text-navy">
                  Nama tampilan
                </label>
                <input
                  id="name"
                  name="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (err) setErr('')
                  }}
                  placeholder="Contoh: Rizky Pratama"
                  autoComplete="name"
                  className={`${inputCls} text-sm`}
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1 block text-xs font-bold text-navy">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (err) setErr('')
                }}
                placeholder="warga@lokara.id atau admin@lokara.id"
                autoComplete="email"
                className={`${inputCls} text-sm`}
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1 block text-xs font-bold text-navy">
                Kata sandi
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={show ? 'text' : 'password'}
                  value={pw}
                  onChange={(e) => {
                    setPw(e.target.value)
                    if (err) setErr('')
                  }}
                  placeholder={reg ? 'Minimal 6 karakter' : 'Masukkan kata sandi akun mock'}
                  autoComplete={reg ? 'new-password' : 'current-password'}
                  aria-describedby="pw-hint"
                  className={`${inputCls} pr-20 text-sm`}
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  className="absolute right-2 top-1/2 min-h-11 -translate-y-1/2 px-2.5 text-xs font-bold text-civic"
                >
                  {show ? 'Sembunyi' : 'Lihat'}
                </button>
              </div>
              <p id="pw-hint" className="mt-1 text-xs text-muted">
                {reg
                  ? pw.length >= 6
                    ? 'Panjang kata sandi sudah memenuhi syarat.'
                    : `Minimal 6 karakter (${pw.length}/6).`
                  : 'Autentikasi mock memeriksa kecocokan email dan kata sandi secara lokal.'}
              </p>
            </div>

            <AnimatePresence>
              {err && (
                <motion.p
                  key={err}
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
                >
                  {err}
                </motion.p>
              )}
            </AnimatePresence>

            <motion.button type="submit" whileTap={{ scale: 0.98 }} className={`${btnPrimary} w-full px-10 text-sm`}>
              {reg ? 'Daftar & Masuk sebagai Warga' : 'Masuk'}
            </motion.button>

            <p className="text-sm text-muted">
              {reg ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
              <Link className="font-bold text-civic underline-offset-4 hover:underline" to={reg ? '/login' : '/register'}>
                {reg ? 'Masuk di sini' : 'Daftar akun warga'}
              </Link>
            </p>
          </form>

          <p className="mt-6 text-xs leading-relaxed text-muted">
            Autentikasi mock lokal: pembatasan akses dashboard warga dan konsol admin mengikuti peran akun.
          </p>
        </div>
      </section>

      <aside className="order-1 px-6 pt-6 lg:order-2 lg:p-6">
        <div className="relative h-40 overflow-hidden rounded-[1.75rem] border border-line border-b-2 bg-[#dbe8ff] shadow-soft dark:border-slate-800 dark:bg-slate-900 lg:h-full lg:min-h-[480px]">
          <div className="absolute inset-0" role="img" aria-label="Miniatur kota tiga dimensi Kota Palu">
            {gl && (
              <CanvasBoundary fallback={null}>
                <Suspense fallback={null}>
                  <AuthDrive spot={spot} />
                </Suspense>
              </CanvasBoundary>
            )}
          </div>
          <p className="absolute bottom-3 left-3 rounded-full border border-white bg-white/85 px-3 py-1 text-xs font-semibold text-navy backdrop-blur dark:border-slate-700 dark:bg-slate-900/85">
            Miniatur 3D Kota Palu (Mock)
          </p>
        </div>
      </aside>
    </div>
  )
}
