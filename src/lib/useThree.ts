import { useEffect, useRef } from 'react'
import * as THREE from 'three'

export type Ctx = { scene: THREE.Scene; camera: THREE.PerspectiveCamera; pointer: { x: number; y: number }; reduce: boolean; lite: boolean }
export type Built = { frame?: (t: number, dt: number) => void; dispose?: () => void } | void

export const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

export function dust(n: number, w: number, h: number, d: number, color: string, size = 3, opacity = 0.7) {
  const p = new Float32Array(n * 3).map((_, i) => (i % 3 === 0 ? (Math.random() - 0.5) * w : i % 3 === 1 ? Math.random() * h : (Math.random() - 0.5) * d))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(p, 3))
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, opacity, depthWrite: false }))
}

/** Hook umum: membuat renderer transparan, kamera perspektif, loop, resize, dan pembersihan. */
export function useThree(
  setup: (c: Ctx) => Built,
  opts: { fov?: number; pos?: [number, number, number]; look?: [number, number, number]; fitAspect?: number } = {},
  deps: unknown[] = [],
) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = host.current
    if (!el) return
    try {
      const c = document.createElement('canvas')
      if (!(c.getContext('webgl2') || c.getContext('webgl'))) return
    } catch {
      return
    }
    const lite = innerWidth < 768
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const renderer = new THREE.WebGLRenderer({ antialias: !lite, alpha: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, lite ? 1.5 : 2))
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(opts.fov ?? 40, 1, 0.1, 120)
    const pos: [number, number, number] = opts.pos ?? [0, 0, 12]
    const look: [number, number, number] = opts.look ?? [0, 0, 0]
    camera.position.set(...pos)
    camera.lookAt(...look)
    const pointer = { x: 0, y: 0 }
    const move = (e: PointerEvent) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1
      pointer.y = (e.clientY / innerHeight) * 2 - 1
    }
    addEventListener('pointermove', move)
    const fit = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      // Wadah sempit/potret: perkecil objek supaya tidak terpotong di sisi kiri-kanan.
      camera.zoom = opts.fitAspect ? Math.min(1, camera.aspect / opts.fitAspect) : 1
      camera.updateProjectionMatrix()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    let vis = true
    const io = new IntersectionObserver(([e]) => (vis = e.isIntersecting))
    io.observe(el)
    const built = setup({ scene, camera, pointer, reduce, lite }) || {}
    let last = performance.now()
    renderer.setAnimationLoop((t) => {
      if (!vis) return
      const dt = Math.min((t - last) / 1000, 0.05)
      last = t
      built.frame?.(t / 1000, dt)
      renderer.render(scene, camera)
    })
    return () => {
      renderer.setAnimationLoop(null)
      built.dispose?.()
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose?.()
        const mt = m.material as THREE.Material | THREE.Material[] | undefined
        ;(Array.isArray(mt) ? mt : mt ? [mt] : []).forEach((x) => x.dispose())
      })
      ro.disconnect()
      io.disconnect()
      removeEventListener('pointermove', move)
      renderer.dispose()
      renderer.domElement.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return host
}
