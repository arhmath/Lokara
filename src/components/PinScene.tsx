import * as THREE from 'three'
import gsap from 'gsap'
import { dust, seeded, useThree } from '../lib/useThree'

/** Pin LOK melayang di atas piringan kota mini. `drop` = pin jatuh + ledakan partikel (state sukses). */
export default function PinScene({ drop = false, className = '' }: { drop?: boolean; className?: string }) {
  const ref = useThree(({ scene, camera, pointer, reduce, lite }) => {
    scene.add(new THREE.HemisphereLight('#ffffff', '#9db4de', 1.5))
    const sun = new THREE.DirectionalLight('#fff6e6', 2.1)
    sun.position.set(4, 8, 6)
    scene.add(sun)
    const std = (c: string, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.1, emissive: e ? c : '#000000', emissiveIntensity: e })
    const g = new THREE.Group()
    scene.add(g)
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.2, 64), std('#c9d9f5'))
    floor.position.y = -1.7
    g.add(floor)

    const pin = new THREE.Group()
    const body = new THREE.Group()
    pin.add(body)
    g.add(pin)
    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), std('#35b779', 0.25))
    head.position.y = 1.2
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.2, 24), std('#35b779', 0.25))
    tip.rotation.x = Math.PI
    tip.position.y = 0.05
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 16), std('#ffffff'))
    dot.position.set(0, 1.2, 0.8)
    body.add(head, tip, dot)

    const pulses = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: '#35b779', transparent: true, side: THREE.DoubleSide, opacity: 0 }))
      m.rotation.x = -Math.PI / 2
      m.position.y = -1.58
      g.add(m)
      return m
    })

    const rnd = seeded(11)
    const city = new THREE.Group()
    g.add(city)
    const cols = ['#2563eb', '#5b8def', '#a9c4ff', '#3b5b99']
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, h = 0.4 + rnd() * 1.1
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 0.42), std(cols[i % 4]))
      b.position.set(Math.cos(a) * 2.6, -1.6 + h / 2, Math.sin(a) * 2.6)
      b.rotation.y = -a
      city.add(b)
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.02, 8, 96), new THREE.MeshBasicMaterial({ color: '#5b8def', transparent: true, opacity: 0.6 }))
    halo.rotation.x = Math.PI / 2.4
    halo.position.y = 0.4
    g.add(halo)
    g.add(dust(lite ? 40 : 90, 9, 7, 6, '#7aa2f7', 2.5, 0.5).translateY(-1.5))

    const burst = dust(70, 0.01, 0.01, 0.01, '#35b779', 4, 0)
    const bp = burst.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < bp.count; i++) {
      const a = (i / bp.count) * Math.PI * 2
      bp.setXYZ(i, Math.cos(a), 0, Math.sin(a))
    }
    burst.position.y = -1.5
    g.add(burst)

    camera.position.set(0, 2.4, 9.5)
    camera.lookAt(0, -0.2, 0)

    const ctx = gsap.context(() => {
      if (reduce) return
      gsap.from(city.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 1.2, ease: 'back.out(1.7)', delay: 0.3 })
      if (drop) {
        gsap.from(pin.position, { y: 8, duration: 1.3, ease: 'bounce.out' })
        const m = burst.material as THREE.PointsMaterial
        gsap.fromTo(burst.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 4, y: 4, z: 4, duration: 1.6, delay: 0.85, ease: 'power2.out' })
        gsap.fromTo(m, { opacity: 0.9 }, { opacity: 0, duration: 1.6, delay: 0.85 })
      } else {
        gsap.from(pin.position, { y: 4, duration: 1.1, ease: 'power3.out' })
      }
    })

    return {
      frame(t) {
        body.position.y = reduce ? 0 : Math.sin(t * 1.6) * 0.15
        body.rotation.y = reduce ? 0 : t * 0.5
        city.rotation.y = reduce ? 0 : t * 0.12
        halo.rotation.z = reduce ? 0 : t * 0.3
        pulses.forEach((p, i) => {
          const ph = reduce ? 0.3 : (t * 0.45 + i / 3) % 1
          p.scale.setScalar(1 + ph * 3)
          ;(p.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * 0.5
        })
        g.rotation.y += (pointer.x * 0.4 - g.rotation.y) * 0.05
        g.rotation.x += (pointer.y * 0.12 - g.rotation.x) * 0.05
      },
      dispose: () => ctx.revert(),
    }
  }, { fov: 38, fitAspect: 1.1 }, [drop])
  return <div ref={ref} className={className} aria-hidden="true" />
}
