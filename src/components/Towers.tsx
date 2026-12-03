import * as THREE from 'three'
import gsap from 'gsap'
import { dust, useThree } from '../lib/useThree'

export type Tower = { h: number; color: string }

/** Satu menara = satu laporan. Makin tinggi, makin dekat selesai. */
export default function Towers({ items, className = '' }: { items: Tower[]; className?: string }) {
  const key = items.map((i) => i.h + i.color).join()
  const ref = useThree(({ scene, camera, pointer, reduce, lite }) => {
    scene.add(new THREE.HemisphereLight('#ffffff', '#9db4de', 1.5))
    const sun = new THREE.DirectionalLight('#fff6e6', 2)
    sun.position.set(5, 9, 6)
    scene.add(sun)
    const std = (c: string, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.1, emissive: e ? c : '#000000', emissiveIntensity: e })
    const g = new THREE.Group()
    scene.add(g)
    const n = Math.max(items.length, 1), cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), gap = 1.3
    const plate = new THREE.Mesh(new THREE.BoxGeometry(cols * gap + 1, 0.3, rows * gap + 1), std('#cfddf6'))
    plate.position.y = -0.15
    g.add(plate)
    const meshes: THREE.Mesh[] = []
    items.forEach((it, i) => {
      const x = ((i % cols) - (cols - 1) / 2) * gap, z = (Math.floor(i / cols) - (rows - 1) / 2) * gap
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1, 0.8), std(it.color, 0.12))
      m.scale.y = it.h
      m.position.set(x, it.h / 2, z)
      g.add(m)
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.88), std('#ffffff'))
      cap.position.set(x, it.h + 0.03, z)
      g.add(cap)
      meshes.push(m)
      const d = i * 0.09
      gsap.from(m.scale, { y: 0.001, duration: 1, delay: d, ease: 'back.out(1.4)' })
      gsap.from(m.position, { y: 0, duration: 1, delay: d, ease: 'back.out(1.4)' })
      gsap.from(cap.position, { y: 0, duration: 1, delay: d, ease: 'back.out(1.4)' })
    })
    let orb: THREE.Mesh | undefined
    if (!items.length) {
      orb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 18), std('#35b779', 0.6))
      g.add(orb)
    }
    g.add(dust(lite ? 30 : 70, 8, 5, 8, '#7aa2f7', 2.5, 0.45))
    camera.position.set(6, 6.2, 8.2)
    camera.lookAt(0, 0.9, 0)
    return {
      frame(t) {
        if (orb) orb.position.y = 1 + Math.sin(t * 1.6) * 0.2
        if (reduce) return
        g.rotation.y = t * 0.12 + pointer.x * 0.35
      },
      dispose: () => gsap.killTweensOf(meshes.map((m) => m.scale)),
    }
  }, { fov: 36, fitAspect: 1.2 }, [key])
  return <div ref={ref} className={className} aria-hidden="true" />
}
