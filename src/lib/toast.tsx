import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

export type ToastTone = 'ok' | 'err' | 'info'

export type ToastItem = {
  id: number
  tone: ToastTone
  text: string
}

type ToastContextValue = {
  showToast: (text: string, tone?: ToastTone) => void
  dismissToast: (id: number) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const TONE_STYLE: Record<ToastTone, string> = {
  ok: 'border-emerald-300/90 bg-white/95 text-emerald-950 dark:border-emerald-700/80 dark:bg-slate-900/95 dark:text-emerald-100',
  err: 'border-red-300/90 bg-white/95 text-red-900 dark:border-red-800/80 dark:bg-slate-900/95 dark:text-red-100',
  info: 'border-civic/35 bg-white/95 text-navy dark:border-civic/50 dark:bg-slate-900/95 dark:text-slate-100',
}

const ICON_STYLE: Record<ToastTone, string> = {
  ok: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/90 dark:text-emerald-300',
  err: 'bg-red-100 text-red-700 dark:bg-red-950/90 dark:text-red-300',
  info: 'bg-haze text-civic dark:bg-blue-950/80 dark:text-blue-300',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seqRef = useRef(0)
  const timersRef = useRef<Map<number, number>>(new Map())

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (text: string, tone: ToastTone = 'ok') => {
      const clean = text.trim()
      if (!clean) return
      const id = ++seqRef.current
      setItems((prev) => [...prev.slice(-3), { id, tone, text: clean }])
      const timer = window.setTimeout(() => {
        timersRef.current.delete(id)
        setItems((prev) => prev.filter((item) => item.id !== id))
      }, tone === 'err' ? 5200 : 3800)
      timersRef.current.set(id, timer)
    },
    [],
  )

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current.values()) {
        window.clearTimeout(timer)
      }
      timersRef.current.clear()
    }
  }, [])

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions removals"
        className="pointer-events-none fixed inset-x-4 top-4 z-[120] flex flex-col gap-2 sm:left-auto sm:right-5 sm:w-full sm:max-w-sm"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout
              role={item.tone === 'err' ? 'alert' : 'status'}
              initial={{ opacity: 0, y: -14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-xs font-bold shadow-lift backdrop-blur-md ${TONE_STYLE[item.tone]}`}
            >
              <span
                className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg ${ICON_STYLE[item.tone]}`}
                aria-hidden="true"
              >
                {item.tone === 'err' ? (
                  <AlertCircle className="size-3.5" />
                ) : item.tone === 'info' ? (
                  <Info className="size-3.5" />
                ) : (
                  <CheckCircle2 className="size-3.5" />
                )}
              </span>
              <p className="min-w-0 flex-1 pt-0.5 leading-relaxed">{item.text}</p>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Tutup notifikasi"
                className="-mr-1 -mt-0.5 grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg opacity-60 transition-opacity hover:opacity-100"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast harus digunakan di dalam ToastProvider')
  return ctx
}
