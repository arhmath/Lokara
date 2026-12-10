import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import gsap from 'gsap'
import type { CameraPreset } from './geometry'

export function CameraRig({
  selectedPos,
  preset,
}: {
  selectedPos: [number, number] | null
  preset: CameraPreset
}) {
  const { camera, gl, invalidate } = useThree()
  const controlsRef = useRef<OrbitControls | null>(null)
  const reduce = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  useEffect(() => {
    const ctrl = new OrbitControls(camera, gl.domElement)
    ctrl.enableDamping = true
    ctrl.dampingFactor = 0.07
    ctrl.rotateSpeed = 0.75
    ctrl.zoomSpeed = 0.85
    ctrl.panSpeed = 0.75
    ctrl.minDistance = 4.5
    ctrl.maxDistance = 24
    ctrl.maxPolarAngle = Math.PI * 0.44
    ctrl.minPolarAngle = 0.25
    ctrl.target.set(0, 0.15, -0.15)
    ctrl.update()

    const onChange = () => invalidate()
    ctrl.addEventListener('change', onChange)
    controlsRef.current = ctrl

    return () => {
      ctrl.removeEventListener('change', onChange)
      ctrl.dispose()
      controlsRef.current = null
    }
  }, [camera, gl, invalidate])

  useEffect(() => {
    const ctrl = controlsRef.current
    if (!ctrl) return

    // 'overview': menampilkan keseluruhan Lembah & Teluk Palu dari utara ke selatan
    let targetPos: [number, number, number] = [0.7, 11.2, 13.8]
    let targetLook: [number, number, number] = [0, 0.15, -0.15]

    if (preset === 'bay') {
      targetPos = [1.8, 5.2, 7.6]
      targetLook = [-0.2, 0.2, -2.2]
    } else if (selectedPos && preset === 'focus') {
      targetPos = [selectedPos[0] + 2.6, 3.6, selectedPos[1] + 3.4]
      targetLook = [selectedPos[0], 0.25, selectedPos[1]]
    }

    gsap.killTweensOf(camera.position)
    gsap.killTweensOf(ctrl.target)

    if (reduce) {
      camera.position.set(...targetPos)
      ctrl.target.set(...targetLook)
      ctrl.update()
      invalidate()
      return
    }

    gsap.to(camera.position, {
      x: targetPos[0],
      y: targetPos[1],
      z: targetPos[2],
      duration: 0.95,
      ease: 'power3.inOut',
      onUpdate: () => {
        ctrl.update()
        invalidate()
      },
    })
    gsap.to(ctrl.target, {
      x: targetLook[0],
      y: targetLook[1],
      z: targetLook[2],
      duration: 0.95,
      ease: 'power3.inOut',
      onUpdate: () => {
        ctrl.update()
        invalidate()
      },
    })
  }, [camera, selectedPos, preset, reduce, invalidate])

  useFrame(() => {
    controlsRef.current?.update()
  })

  return null
}
