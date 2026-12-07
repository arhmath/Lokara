import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

// Palet terang: kota isometrik pastel di atas langit biru muda, sejalan dengan tema halaman.
const C = {
  slab: '#c9d9f5', walk: '#eaf1fd', road: '#94a9cf', line: '#f6f9ff', park: '#a8dfc1',
  civic: '#2563eb', sky: '#6f9bff', mist: '#c4d6fb', white: '#ffffff', steel: '#8aa6d6',
  navy: '#172b4d', green: '#35b779', leaf: '#3fb27a', trunk: '#a47c55', amber: '#f59e0b', lamp: '#ffd36b',
}

const canWebGL = (): boolean => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

type V3 = [number, number, number]

function build() {
  const geo = {
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 18),
    cone: new THREE.ConeGeometry(1, 1, 12), sph: new THREE.SphereGeometry(1, 24, 18),
    ring: new THREE.RingGeometry(0.34, 0.46, 40),
  }
  const extra: THREE.Material[] = []
  const extra0 = extra
  const mats = new Map<string, THREE.MeshStandardMaterial>()
  const std = (color: string, glow = 0) => {
    const k = color + glow
    let m = mats.get(k)
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color, roughness: 0.7, metalness: 0.05,
        emissive: glow ? color : '#000000', emissiveIntensity: glow,
      })
      mats.set(k, m)
    }
    return m
  }

  const root = new THREE.Group()
  const rise: { m: THREE.Mesh; s: number; y0: number; y1: number }[] = []
  const wins = new THREE.Group()
  wins.visible = false
  root.add(wins)
  const winMat = new THREE.MeshStandardMaterial({ color: '#7ea3ee', roughness: 0.35, metalness: 0.1 })
  extra0.push(winMat)
  const put = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, s: V3, p: V3, shadow = true) => {
    const o = new THREE.Mesh(g, m)
    o.scale.set(...s)
    o.position.set(...p)
    o.castShadow = shadow
    o.receiveShadow = true
    parent.add(o)
    return o
  }
  // y = dasar objek; tinggi h dihitung dari y.
  const slab = (color: string, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true) =>
    put(geo.box, std(color), root, [w, h, d], [x, y + h / 2, z], shadow)

  // Dasar kota & jalan
  slab(C.slab, 15.6, 0.4, 15.6, 0, -0.4, 0, false)
  for (const p of [-2.5, 2.5]) {
    slab(C.road, 15.6, 0.06, 1.5, 0, 0, p, false)
    slab(C.road, 1.5, 0.06, 15.6, p, 0, 0, false)
    slab(C.line, 15.6, 0.01, 0.05, 0, 0.06, p, false)
    slab(C.line, 0.05, 0.01, 15.6, p, 0.06, 0, false)
  }

  const tree = (x: number, z: number, s = 1) => {
    put(geo.cyl, std(C.trunk), root, [0.07 * s, 0.35 * s, 0.07 * s], [x, 0.12 + 0.175 * s, z])
    put(geo.cone, std(C.leaf), root, [0.4 * s, 0.8 * s, 0.4 * s], [x, 0.12 + 0.35 * s + 0.4 * s, z])
    put(geo.cone, std(C.green), root, [0.3 * s, 0.6 * s, 0.3 * s], [x, 0.12 + 0.35 * s + 0.8 * s, z])
  }
  const lamp = (x: number, z: number) => {
    put(geo.cyl, std(C.navy), root, [0.04, 0.55, 0.04], [x, 0.06 + 0.55, z])
    put(geo.sph, std(C.lamp, 1.2), root, [0.12, 0.12, 0.12], [x, 1.25, z], false)
    const hm = new THREE.MeshBasicMaterial({ color: C.lamp, transparent: true, opacity: 0.35, depthWrite: false })
    extra.push(hm)
    put(geo.sph, hm, root, [0.55, 0.55, 0.55], [x, 1.25, z], false)
  }

  // Blok kota
  const rand = seeded(42)
  const cx = [-5.375, 0, 5.375]
  const bw = [4.25, 3.4, 4.25]
  const palette = [C.civic, C.sky, C.mist, C.white, C.steel, C.sky]
  cx.forEach((x, i) =>
    cx.forEach((z, j) => {
      const w = bw[i], d = bw[j]
      const park = i === 1 && j === 1
      slab(park ? C.park : C.walk, w, 0.12, d, x, 0, z, false)
      if (park) {
        ;[[-0.9, -0.8], [0.8, -0.9], [-0.7, 0.9], [0.9, 0.7], [0, 0]].forEach(([a, b], k) => tree(x + a, z + b, 0.9 + (k % 3) * 0.15))
        return
      }
      for (let a = 0; a < 2; a++)
        for (let b = 0; b < 2; b++) {
          const bx = x + (a - 0.5) * (w / 2), bz = z + (b - 0.5) * (d / 2)
          const h = 0.9 + rand() * 2.8
          const color = palette[Math.floor(rand() * palette.length)]
          const bwid = w / 2 - 0.35, bdep = d / 2 - 0.35
          const body = slab(color, bwid, h, bdep, bx, 0.12, bz)
          rise.push({ m: body, s: h, y0: 0.12, y1: 0.12 + h / 2 })
          const roof = slab(C.white, bwid - 0.25, 0.08, bdep - 0.25, bx, 0.12 + h, bz)
          rise.push({ m: roof, s: 0.08, y0: 0.12, y1: 0.12 + h + 0.04 })
          for (let k = 0; k < Math.floor(h / 0.5); k++)
            for (let n = -1; n <= 1; n++) {
              const y = 0.4 + k * 0.5
              if (rand() < 0.55) put(geo.box, winMat, wins, [0.14, 0.18, 0.02], [bx + n * bwid * 0.28, y, bz + bdep / 2 + 0.01], false)
              if (rand() < 0.55) put(geo.box, winMat, wins, [0.02, 0.18, 0.14], [bx + bwid / 2 + 0.01, y, bz + n * bdep * 0.28], false)
            }
        }
    }),
  )
  ;[[-1.7, -1.7], [1.7, 1.7], [-1.7, 1.7], [1.7, -1.7], [-6.4, 1.7], [6.4, -1.7], [1.7, 6.4], [-1.7, -6.4]].forEach(([x, z]) => lamp(x, z))
  ;[[-1.2, 3.8], [3.9, -3.6], [-3.8, 1.2]].forEach(([x, z]) => tree(x, z, 0.8))

  // Lubang di jalan = titik LOK
  put(geo.cyl, std('#2b3a58'), root, [0.3, 0.02, 0.22], [2.5, 0.07, -0.6], false)

  const pins: THREE.Group[] = []
  const rings: THREE.Mesh[] = []
  const pin = (x: number, z: number, color: string, s: number) => {
    const g = new THREE.Group()
    g.position.set(x, 0, z)
    g.scale.setScalar(s)
    const body = new THREE.Group()
    // Pin melayang di atas atap gedung (±3,6 satuan dunia) dengan tiang tipis ke titik di jalan,
    // supaya tidak tertutup bangunan di depannya.
    const lift = 3.6 / s
    body.position.y = lift
    const stem = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45 })
    extra.push(stem)
    put(geo.cyl, stem, g, [0.03, lift, 0.03], [0, lift / 2, 0], false)
    put(geo.sph, std(color, 0.7), body, [0.3, 0.3, 0.3], [0, 0.95, 0])
    put(geo.cone, std(color, 0.7), body, [0.26, 0.62, 0.26], [0, 0.6, 0]).rotation.x = Math.PI
    put(geo.sph, std(C.white), body, [0.13, 0.13, 0.13], [0, 1.18, 0], false)
    g.add(body)
    const rm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    extra.push(rm)
    const ring = new THREE.Mesh(geo.ring, rm)
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.1
    g.add(ring)
    root.add(g)
    pins.push(body)
    rings.push(ring)
  }
  pin(2.5, -0.6, C.green, 1.7)
  pin(-2.5, 4.3, C.amber, 1.1)
  pin(4.6, 2.5, C.green, 1.1)

  // Kendaraan
  const cars: { g: THREE.Group; axis: 'x' | 'z'; dur: number }[] = []
  const car = (lane: number, axis: 'x' | 'z', color: string, dur: number) => {
    const g = new THREE.Group()
    const long: V3 = axis === 'z' ? [0.28, 0.2, 0.55] : [0.55, 0.2, 0.28]
    put(geo.box, std(color), g, long, [0, 0.16, 0])
    put(geo.box, std(C.mist), g, axis === 'z' ? [0.24, 0.14, 0.25] : [0.25, 0.14, 0.24], [0, 0.32, 0])
    if (axis === 'z') g.position.x = lane
    else g.position.z = lane
    root.add(g)
    cars.push({ g, axis, dur })
  }
  car(-2.15, 'z', C.white, 11)
  car(2.85, 'z', C.civic, 14)
  car(-2.85, 'x', C.amber, 12)
  car(2.15, 'x', C.green, 16)

  const dispose = () => {
    Object.values(geo).forEach((g) => g.dispose())
    mats.forEach((m) => m.dispose())
    extra.forEach((m) => m.dispose())
  }
  return { root, pins, rings, cars, rise, wins, winMat, dispose }
}

function Fallback() {
  const faces = (x: number, y: number, h: number, a: string, b: string, c: string) => (
    <g key={`${x}${y}`}>
      <polygon points={`${x},${y} ${x + 40},${y + 22} ${x + 40},${y + 22 - h} ${x},${y - h}`} fill={a} />
      <polygon points={`${x},${y} ${x - 40},${y + 22} ${x - 40},${y + 22 - h} ${x},${y - h}`} fill={b} />
      <polygon points={`${x},${y - h} ${x + 40},${y + 22 - h} ${x},${y + 44 - h} ${x - 40},${y + 22 - h}`} fill={c} />
    </g>
  )
  return (
    <svg viewBox="0 0 400 300" role="img" aria-label="Ilustrasi miniatur kota isometrik" className="h-full w-full">
      <polygon points="200,120 380,215 200,290 20,215" fill={C.slab} />
      {faces(140, 190, 70, '#7ea3f2', '#5b86e8', C.mist)}
      {faces(220, 210, 110, '#3b6fe6', C.civic, C.sky)}
      {faces(270, 170, 50, C.mist, C.sky, C.white)}
      <circle cx="200" cy="120" r="14" fill={C.green} />
    </svg>
  )
}

export default function CityScene({ className = '' }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    const el = host.current
    if (!el) return
    if (!canWebGL()) {
      setFallback(true)
      return
    }
    const lite = window.innerWidth < 768
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const renderer = new THREE.WebGLRenderer({ antialias: !lite, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, lite ? 1.5 : 2))
    renderer.shadowMap.enabled = !lite
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    cam.position.set(12, 11, 12)
    cam.lookAt(0, 1.2, 0)

    scene.add(new THREE.HemisphereLight('#ffffff', '#9db4de', 1.5))
    const sun = new THREE.DirectionalLight('#fff6e6', 2.1)
    sun.position.set(8, 14, 6)
    sun.castShadow = !lite
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 40 })
    sun.shadow.bias = -0.0005
    scene.add(sun)

    const { root, pins, rings, cars, rise, wins, dispose } = build()
    const rig = new THREE.Group() // parallax pointer
    const city = new THREE.Group() // reveal + scroll
    rig.add(city)
    city.add(root)
    scene.add(rig)

    const N = 60
    const pp = new Float32Array(N * 3).map((_, i) => (i % 3 === 1 ? Math.random() * 9 : (Math.random() - 0.5) * 16))
    const pg = new THREE.BufferGeometry()
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3))
    const pm = new THREE.PointsMaterial({ color: '#7aa2f7', size: 3, sizeAttenuation: false, transparent: true, opacity: 0.45, depthWrite: false })
    scene.add(new THREE.Points(pg, pm))
    const zoom = { z: 1 }

    const fit = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1
      renderer.setSize(w, h, false)
      const asp = w / h
      const halfH = Math.max(9.5, 12 / asp)
      Object.assign(cam, { left: -halfH * asp, right: halfH * asp, top: halfH, bottom: -halfH })
      cam.updateProjectionMatrix()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)

    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(el)
    let last = performance.now()
    renderer.setAnimationLoop((t) => {
      if (!visible) return
      const dt = Math.min((t - last) / 1000, 0.05)
      last = t
      if (!reduce) {
        for (let i = 1; i < pp.length; i += 3) pp[i] = pp[i] > 9 ? 0 : pp[i] + dt * 0.35
        pg.attributes.position.needsUpdate = true
      }
      if (cam.zoom !== zoom.z) {
        cam.zoom = zoom.z
        cam.updateProjectionMatrix()
      }
      renderer.render(scene, cam)
    })

    const ctx = gsap.context(() => {
      if (reduce) {
        wins.visible = true
        return
      }
      rise.forEach((r, i) => {
        const d = 0.15 + (i % 17) * 0.07
        if (r.s > 0.1) gsap.from(r.m.scale, { y: 0.001, duration: 1.1, delay: d, ease: 'back.out(1.4)' })
        gsap.from(r.m.position, { y: r.y0, duration: 1.1, delay: d, ease: 'back.out(1.4)' })
      })
      gsap.delayedCall(1.6, () => (wins.visible = true))
      gsap.from(rig.rotation, { y: -0.7, duration: 2.4, ease: 'power3.out' })
      gsap.to(zoom, { z: 1.08, ease: 'none', scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: true } })
      gsap.to(city.rotation, {
        y: 0.35, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: true },
      })
      pins.forEach((p, i) => gsap.to(p.position, { y: p.position.y + 0.25, duration: 1.2, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: i * 0.25 }))
      rings.forEach((r, i) =>
        gsap.fromTo(r.scale, { x: 1, y: 1, z: 1 }, { x: 3.2, y: 3.2, z: 3.2, duration: 1.8, repeat: -1, ease: 'power1.out', delay: i * 0.4 }),
      )
      rings.forEach((r, i) =>
        gsap.fromTo(r.material as THREE.MeshBasicMaterial, { opacity: 0.7 }, { opacity: 0, duration: 1.8, repeat: -1, ease: 'power1.out', delay: i * 0.4 }),
      )
      cars.forEach(({ g, axis, dur }, i) => {
        const t = gsap.fromTo(g.position, { [axis]: -7.5 }, { [axis]: 7.5, duration: dur, ease: 'none', repeat: -1 })
        t.progress((i * 0.27) % 1)
      })
      const rotY = gsap.quickTo(rig.rotation, 'y', { duration: 0.9, ease: 'power3' })
      const move = (e: PointerEvent) => rotY(((e.clientX / window.innerWidth) * 2 - 1) * 0.12)
      window.addEventListener('pointermove', move)
      return () => window.removeEventListener('pointermove', move)
    })

    return () => {
      ctx.revert()
      io.disconnect()
      ro.disconnect()
      renderer.setAnimationLoop(null)
      dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return (
    <div ref={host} role="img" aria-label="Miniatur kota isometrik dengan pin laporan fasilitas" className={`relative overflow-hidden ${className}`}>
      {fallback && <Fallback />}
    </div>
  )
}
