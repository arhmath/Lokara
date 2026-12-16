import { Component, Suspense, lazy, useEffect, useState, type FocusEvent, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ShieldCheck } from 'lucide-react'
import { Wordmark, btnGhost, btnPrimary, inputCls } from '../components/ui'
import type { Spot } from '../components/AuthDrive'
import { useAuth, type Role } from '../lib/auth'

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
  const [busy, setBusy] = useState(false)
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

  const submit = async (e: FormEvent<HTMLFormElement>) => {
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
      if (pw.length < 8) {
        setErr('Kata sandi minimal 8 karakter.')
        return
      }
      setBusy(true)
      const res = await registerAccount({ name: cleanName, email: cleanEmail, password: pw })
      setBusy(false)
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
      setErr('Masukkan email akun terlebih dahulu.')
      return
    }
    if (!pw) {
      setErr('Masukkan kata sandi akun.')
      return
    }
    setBusy(true)
    const res = await loginWithCredentials(cleanEmail, pw)
    setBusy(false)
    if (!res.ok) {
      setErr(res.error)
      return
    }
    setErr('')
    setSpot('done')
    nav(resolveTarget(res.user.role, from), { replace: true })
  }

  const loginDemoJudge = async () => {
    const demoEmail = 'juri@lokara.id'
    const demoPw = 'LokaraDemo2026!'
    setName('')
    setEmail(demoEmail)
    setPw(demoPw)
    setErr('')
    setBusy(true)
    const res = await loginWithCredentials(demoEmail, demoPw)
    setBusy(false)
    if (!res.ok) {
      setErr(res.error)
      return
    }
    setSpot('done')
    nav('/dashboard', { replace: true })
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative z-10 order-2 flex flex-col bg-white px-6 py-8 dark:bg-slate-950 sm:px-12 lg:order-1">
        <Wordmark />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <p className="text-sm font-bold text-civic">{reg ? 'Registrasi Warga' : 'Akses Ruang Kerja'}</p>
          <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-navy">
            {reg ? 'Daftar Akun Warga' : 'Masuk ke LOKARA'}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {reg
              ? 'Akun baru otomatis terdaftar sebagai Warga Pelapor dan diverifikasi oleh sistem backend.'
              : 'Masuk dengan akun Warga atau Admin yang terdaftar di server LOKARA.'}
          </p>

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
                placeholder="nama@domain.id"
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
                  placeholder={reg ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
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
                  ? pw.length >= 8
                    ? 'Panjang kata sandi sudah memenuhi syarat.'
                    : `Minimal 8 karakter (${pw.length}/8).`
                  : 'Autentikasi diproses aman melalui API backend dengan token JWT.'}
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

            <motion.button
              type="submit"
              disabled={busy}
              whileTap={{ scale: 0.98 }}
              className={`${btnPrimary} w-full px-10 text-sm`}
            >
              {busy ? 'Memproses...' : reg ? 'Daftar & Masuk sebagai Warga' : 'Masuk'}
            </motion.button>

            {!reg && (
              <div className="rounded-2xl border border-civic/25 bg-haze/55 p-3.5 dark:border-civic/40 dark:bg-blue-950/35">
                <p className="text-xs font-bold text-navy">Akses Cepat Demo Lomba</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Akun warga demo: <code className="font-semibold text-navy">juri@lokara.id</code> /{' '}
                  <code className="font-semibold text-navy">LokaraDemo2026!</code>
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void loginDemoJudge()}
                  className={`${btnGhost} mt-2.5 w-full !py-2.5 text-xs`}
                >
                  Masuk Akun Demo (Juri)
                </button>
              </div>
            )}

            <p className="text-sm text-muted">
              {reg ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
              <Link className="font-bold text-civic underline-offset-4 hover:underline" to={reg ? '/login' : '/register'}>
                {reg ? 'Masuk di sini' : 'Daftar akun warga'}
              </Link>
            </p>
          </form>

          <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-line bg-cloud/70 p-3.5 text-xs leading-relaxed text-muted dark:bg-slate-900/80">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-civic" aria-hidden="true" />
            <p>
              Pembatasan akses dashboard warga dan konsol admin diverifikasi oleh server berdasarkan role akun.
            </p>
          </div>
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
            Miniatur 3D Kota Palu
          </p>
        </div>
      </aside>
    </div>
  )
}
