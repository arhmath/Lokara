import { useLayoutEffect, useRef, type ReactNode } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'

gsap.registerPlugin(ScrollTrigger)
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Judul muncul kata demi kata dari balik topeng (GSAP). */
export function SplitWords({ text, as = 'h2', className = '', delay = 0, scroll = false }: { text: string; as?: 'h1' | 'h2'; className?: string; delay?: number; scroll?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || reduced()) return
    const ctx = gsap.context(() => {
      gsap.from('.sw', {
        yPercent: 115, rotate: 5, duration: 0.9, stagger: 0.06, ease: 'power4.out', delay,
        scrollTrigger: scroll ? { trigger: el, start: 'top 88%', once: true } : undefined,
      })
    }, el)
    return () => ctx.revert()
  }, [text, delay, scroll])
  const Tag = as as 'h1'
  return (
    <Tag ref={ref} className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.1em] align-bottom">
          <span className="sw inline-block origin-left">{w}</span>
          {'\u00a0'}
        </span>
      ))}
    </Tag>
  )
}

/** Huruf berputar 3D saat masuk layar (GSAP). */
export function Flip({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || reduced()) return
    // gsap.context + revert: aman di React StrictMode (efek berjalan dua kali). Tanpa revert,
    // tween pertama meninggalkan opacity 0, lalu tween kedua menganggap 0 sebagai nilai akhir.
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el.children,
        { rotationX: -100, yPercent: 40, opacity: 0, transformOrigin: '50% 100%' },
        { rotationX: 0, yPercent: 0, opacity: 1, duration: 1, stagger: 0.12, ease: 'back.out(1.6)', scrollTrigger: { trigger: el, start: 'top 85%', once: true } },
      )
    }, el)
    return () => ctx.revert()
  }, [text])
  return (
    <p ref={ref} className={className} style={{ perspective: 600 }} aria-label={text}>
      {[...text].map((c, i) => <span key={i} aria-hidden="true" className="inline-block">{c}</span>)}
    </p>
  )
}

/** Tombol "tertarik" ke kursor (GSAP quickTo). */
export function Magnetic({ children, strength = 0.3 }: { children: ReactNode; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || reduced()) return
    const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' })
    const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' })
    const mv = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      x((e.clientX - r.left - r.width / 2) * strength)
      y((e.clientY - r.top - r.height / 2) * strength)
    }
    const lv = () => { x(0); y(0) }
    el.addEventListener('pointermove', mv)
    el.addEventListener('pointerleave', lv)
    return () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerleave', lv); gsap.killTweensOf(el) }
  }, [strength])
  return <span ref={ref} className="inline-block">{children}</span>
}

export function CountUp({ to, className = '' }: { to: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduced()) { el.textContent = String(to); return }
    const o = { v: 0 }
    const t = gsap.to(o, { v: to, duration: 1.2, delay: 0.2, ease: 'power2.out', onUpdate: () => { el.textContent = String(Math.round(o.v)) } })
    return () => { t.kill() }
  }, [to])
  return <span ref={ref} className={className}>0</span>
}

/** Kartu miring 3D tipis mengikuti kursor (Motion). Hanya untuk mouse, tidak aktif di layar sentuh. */
export function Tilt({ children, className = '' }: { children: ReactNode; className?: string }) {
  const x = useMotionValue(0), y = useMotionValue(0)
  const spring = { stiffness: 220, damping: 18 }
  const rx = useSpring(useTransform(y, [-0.5, 0.5], [4, -4]), spring)
  const ry = useSpring(useTransform(x, [-0.5, 0.5], [-4, 4]), spring)
  return (
    <motion.div
      className={className}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left) / r.width - 0.5)
        y.set((e.clientY - r.top) / r.height - 0.5)
      }}
      onPointerLeave={() => { x.set(0); y.set(0) }}
    >
      {children}
    </motion.div>
  )
}
