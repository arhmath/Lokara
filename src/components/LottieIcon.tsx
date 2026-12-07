import { motion } from 'motion/react'
import {
  Activity,
  BarChart3,
  Camera,
  CircleAlert,
  Footprints,
  Lightbulb,
  ShieldCheck,
  Signpost,
  Trash2,
  Waves,
  Wrench,
} from 'lucide-react'

export type LottieName =
  | 'camera'
  | 'shield'
  | 'chart'
  | 'road'
  | 'crack'
  | 'sidewalk'
  | 'lamp'
  | 'drain'
  | 'sign'
  | 'trash'
  | 'alert'

const CFG: Record<
  LottieName,
  {
    Icon: typeof Camera
    color: string
    animate: Record<string, number[]>
    duration: number
  }
> = {
  camera: { Icon: Camera, color: 'text-civic', animate: { scale: [1, 1.12, 1] }, duration: 2.2 },
  shield: { Icon: ShieldCheck, color: 'text-progress', animate: { scale: [1, 1.1, 1], rotate: [0, -6, 6, 0] }, duration: 2.6 },
  chart: { Icon: BarChart3, color: 'text-amber', animate: { y: [0, -3, 0] }, duration: 2.0 },
  road: { Icon: CircleAlert, color: 'text-coral', animate: { scale: [1, 1.14, 1] }, duration: 1.9 },
  crack: { Icon: Activity, color: 'text-amber', animate: { scaleX: [1, 1.12, 1] }, duration: 2.1 },
  sidewalk: { Icon: Footprints, color: 'text-civic', animate: { y: [0, -3, 0], rotate: [0, -5, 0] }, duration: 2.2 },
  lamp: { Icon: Lightbulb, color: 'text-amber', animate: { opacity: [1, 0.45, 1], scale: [1, 1.08, 1] }, duration: 2.0 },
  drain: { Icon: Waves, color: 'text-civic', animate: { x: [-2, 2, -2] }, duration: 2.4 },
  sign: { Icon: Signpost, color: 'text-coral', animate: { rotate: [-6, 6, -6] }, duration: 2.6 },
  trash: { Icon: Trash2, color: 'text-progress', animate: { y: [0, -3, 0], rotate: [0, 4, -4, 0] }, duration: 2.4 },
  alert: { Icon: Wrench, color: 'text-civic', animate: { rotate: [0, -14, 10, 0] }, duration: 2.5 },
}

export function LottieIcon({ name, className = 'size-8' }: { name: LottieName; className?: string }) {
  const { Icon, color, animate, duration } = CFG[name]
  return (
    <motion.div
      animate={animate}
      transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
      className={`grid place-items-center ${color} ${className}`}
      aria-hidden="true"
    >
      <Icon className="size-3/4 stroke-[2]" />
    </motion.div>
  )
}
