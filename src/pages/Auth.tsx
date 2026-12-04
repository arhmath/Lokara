import { Suspense, lazy, useEffect, useRef, useState, type FocusEvent, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Wordmark, btnPrimary, inputCls } from '../components/ui'
import type { Spot } from '../components/AuthDrive'
import { useAuth } from '../lib/auth'

const AuthDrive = lazy(() => import('../components/AuthDrive'))

const canWebGL = (): boolean => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const reg = mode === 'register'
  const { signIn } = useAuth()
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard'
  const [role, setRole] = useState<'CITIZEN' | 'ADMIN'>('CITIZEN')
  const [err, setErr] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [spot, setSpot] = useState<Spot>('idle')
  const [gl] = useState(canWebGL)
  const timer = useRef<number>()
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onFocus = (e: FocusEvent<HTMLFormElement>) => {
    const n = (e.target as unknown as HTMLInputElement).name
    if (n === 'name' || n === 'email' || n === 'password') setSpot(n)
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const email = String(f.get('email')).trim(), name = String(f.get('name') ?? '').trim()
    if (reg && name.length < 2) return setErr('Nama tampilan minimal 2 karakter.')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Format email belum benar.')
    if (pw.length < 8) return setErr('Kata sandi minimal 8 karakter.')
    setErr('')
    setSpot('done')
    // Beri waktu kamera mendekat ke titik, lalu masuk.
    timer.current = window.setTimeout(() => {
      signIn({ name: name || email.split('@')[0], email, role })
      nav(role === 'ADMIN' && from === '/dashboard' ? '/admin' : from, { replace: true })
    }, 1100)
  }

  const done = spot === 'done'
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative z-10 order-2 flex flex-col bg-white px-6 py-8 dark:bg-slate-950 sm:px-12 lg:order-1">
        <Wordmark />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <p className="text-sm font-semibold text-civic">{reg ? 'Akun baru' : 'Selamat datang kembali'}</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight">{reg ? 'Buat akun LOKARA' : 'Masuk ke LOKARA'}</h1>
          <p className="mt-2 text-muted">{reg ? 'Satu akun untuk membuat laporan dan memantau tindak lanjutnya.' : 'Lanjutkan memantau laporan yang sudah kamu kirim.'}</p>

          <form onSubmit={submit} onFocus={onFocus} className="mt-8 space-y-5" noValidate>
            {reg && (
              <div><label htmlFor="name" className="mb-1 block text-sm font-semibold">Nama tampilan</label>
                <input id="name" name="name" autoComplete="nickname" disabled={done} className={inputCls} /></div>
            )}
            <div><label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" disabled={done} className={inputCls} /></div>
            <div>
              <label htmlFor="password" className="mb-1 block text-sm font-semibold">Kata sandi</label>
              <div className="relative">
                <input id="password" name="password" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={reg ? 'new-password' : 'current-password'} disabled={done} aria-describedby={reg ? 'pw-hint' : undefined} className={`${inputCls} pr-20`} />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 min-h-11 -translate-y-1/2 cursor-pointer px-2 text-sm font-semibold text-civic">{show ? 'Sembunyi' : 'Lihat'}</button>
              </div>
              {reg && <p id="pw-hint" className={`mt-1.5 text-xs ${pw.length >= 8 ? 'text-progress-deep' : 'text-muted'}`}>{pw.length >= 8 ? 'Panjang kata sandi sudah cukup.' : `Minimal 8 karakter (${pw.length}/8).`}</p>}
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-semibold">Peran akun (demo)</span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Pilih peran akun">
                {([
                  ['CITIZEN', 'Warga Pelapor'],
                  ['ADMIN', 'Admin Kota Palu'],
                ] as const).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={role === v}
                    disabled={done}
                    onClick={() => setRole(v)}
                    className={`min-h-11 cursor-pointer rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${role === v ? 'border-civic bg-haze text-civic' : 'border-line bg-white text-muted hover:text-navy dark:bg-slate-900'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <AnimatePresence>
              {err && <motion.p key={err} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{err}</motion.p>}
            </AnimatePresence>
            <motion.button whileTap={{ scale: 0.98 }} disabled={done} className={`${btnPrimary} w-full px-10 disabled:opacity-70`}>
              {done ? 'Menandai titikmu…' : reg ? 'Daftar' : 'Masuk'}
            </motion.button>
            <p className="text-sm text-muted">
              {reg ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
              <Link className="font-semibold text-civic underline-offset-4 hover:underline" to={reg ? '/login' : '/register'}>{reg ? 'Masuk' : 'Daftar'}</Link>
            </p>
          </form>
          <p className="mt-8 text-xs leading-relaxed text-muted">Mode demo: sesi disimpan di browser ini dan belum terhubung ke server autentikasi.</p>
        </div>
      </section>

      {/* Mobil 3D di dalam kartu: porsinya sama dengan form, tidak memenuhi seluruh sisi layar. */}
      <aside className="order-1 px-6 pt-6 lg:order-2 lg:p-6">
        <div className="relative h-40 overflow-hidden rounded-[1.75rem] border border-white bg-gradient-to-b from-[#b5d0ff] via-[#dbe8ff] to-[#eef4ff] shadow-soft dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 lg:h-full lg:min-h-[480px]">
          <div className="absolute inset-0" role="img" aria-label="Mobil tiga dimensi melaju mengelilingi miniatur kota">
            {gl && <Suspense fallback={null}><AuthDrive spot={spot} /></Suspense>}
          </div>
          <p className="absolute bottom-3 left-3 rounded-full border border-white bg-white/85 px-3 py-1 text-xs font-medium text-muted backdrop-blur dark:border-slate-700 dark:bg-slate-900/85">Kota Palu, Sulteng (simulasi)</p>
        </div>
      </aside>
    </div>
  )
}
