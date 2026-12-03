import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Wordmark, btnPrimary, inputCls } from '../components/ui'
import { Magnetic, SplitWords } from '../components/fx'
import PinScene from '../components/PinScene'
import { useAuth } from '../lib/auth'

const MSG = [
  ['Foto dan titik lokasi', 'Laporan yang lengkap lebih mudah diperiksa dan diproses.'],
  ['Diperiksa admin', 'Setiap laporan diverifikasi sebelum ditindaklanjuti.'],
  ['Riwayat yang terbuka', 'Lihat status apa berubah, kapan, dan catatannya.'],
]
const box = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.25 } } }
const item = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const reg = mode === 'register'
  const { signIn } = useAuth()
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard'
  const [err, setErr] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [i, setI] = useState(0)
  useEffect(() => { const t = setInterval(() => setI((v) => (v + 1) % MSG.length), 3200); return () => clearInterval(t) }, [])
  const score = [pw.length >= 8, /[A-Z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const email = String(f.get('email')).trim(), name = String(f.get('name') ?? '').trim()
    if (reg && name.length < 2) return setErr('Nama tampilan minimal 2 karakter.')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Format email belum benar.')
    if (pw.length < 8) return setErr('Kata sandi minimal 8 karakter.')
    signIn({ name: name || email.split('@')[0], email, role: 'CITIZEN' })
    nav(from, { replace: true })
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="order-2 flex flex-col bg-cloud px-6 py-8 sm:px-12 lg:order-1">
        <Wordmark />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <SplitWords as="h1" delay={0.15} text={reg ? 'Buat akun LOKARA' : 'Masuk ke LOKARA'} className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl" />
          <motion.form variants={box} initial="hidden" animate="show" onSubmit={submit} className="mt-8 space-y-5" noValidate>
            {reg && (
              <motion.div variants={item}><label htmlFor="name" className="mb-1 block text-sm font-semibold">Nama tampilan</label>
                <input id="name" name="name" autoComplete="nickname" className={inputCls} /></motion.div>
            )}
            <motion.div variants={item}><label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" className={inputCls} /></motion.div>
            <motion.div variants={item}>
              <label htmlFor="password" className="mb-1 block text-sm font-semibold">Kata sandi</label>
              <div className="relative">
                <input id="password" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={reg ? 'new-password' : 'current-password'} className={`${inputCls} pr-20`} />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 min-h-11 -translate-y-1/2 cursor-pointer px-2 text-sm font-semibold text-civic">{show ? 'Sembunyi' : 'Lihat'}</button>
              </div>
              {reg && (
                <div className="mt-2 flex gap-1.5" aria-label={`Kekuatan kata sandi ${score} dari 4`}>
                  {[0, 1, 2, 3].map((k) => (
                    <motion.span key={k} className="h-1.5 flex-1 rounded-full" animate={{ backgroundColor: k < score ? (score < 3 ? '#f59e0b' : '#35b779') : '#e2e8f0' }} />
                  ))}
                </div>
              )}
            </motion.div>
            <AnimatePresence>
              {err && <motion.p key={err} role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -8, 8, -4, 4, 0] }} exit={{ opacity: 0 }} className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{err}</motion.p>}
            </AnimatePresence>
            <motion.div variants={item}>
              <Magnetic strength={0.15}><motion.button whileTap={{ scale: 0.96 }} className={`${btnPrimary} w-full px-10`}>{reg ? 'Daftar' : 'Masuk'}</motion.button></Magnetic>
            </motion.div>
            <motion.p variants={item} className="text-sm text-muted">
              {reg ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
              <Link className="font-semibold text-civic" to={reg ? '/login' : '/register'}>{reg ? 'Masuk' : 'Daftar'}</Link>
            </motion.p>
            <motion.p variants={item} className="rounded-lg bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
              Mode demo: sesi disimpan di browser ini dan belum terhubung ke server autentikasi.
            </motion.p>
          </motion.form>
        </div>
      </section>
      {/* Scene 3D dan teks berada di baris masing-masing, jadi pin dan kota tidak tertutup teks. */}
      <aside className="relative order-1 flex flex-col overflow-hidden bg-gradient-to-b from-[#e3edff] to-[#cfe0ff] lg:order-2">
        <div className="relative h-44 lg:h-auto lg:flex-1">
          <PinScene className="absolute inset-0" />
        </div>
        <div className="hidden min-h-44 px-10 pb-10 lg:block">
          <AnimatePresence mode="wait">
            <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.4 }}>
              <p className="font-display text-3xl font-extrabold text-navy">{MSG[i][0]}</p>
              <p className="mt-2 max-w-sm text-muted">{MSG[i][1]}</p>
            </motion.div>
          </AnimatePresence>
          <div className="mt-6 flex gap-2">{MSG.map((_, k) => <motion.span key={k} className="h-1 rounded-full bg-civic" animate={{ width: k === i ? 40 : 12, opacity: k === i ? 1 : 0.35 }} />)}</div>
        </div>
      </aside>
    </div>
  )
}
