import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import type { CameraPreset } from './geometry'

export function CameraRig({
  selectedPos,
  preset,
}: {
  selectedPos: [number, number] | null
  preset: CameraPreset
}) {
  const { camera, pointer } = useThree()
  const basePos = useRef(new THREE.Vector3(9.5, 8.2, 10.5))
  const look = useRef(new THREE.Vector3(0, 0.35, 0))
  const reduce = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  useEffect(() => {
    let targetPos: [number, number, number] = [9.5, 8.2, 10.5]
    let targetLook: [number, number, number] = [0, 0.35, 0]

    if (preset === 'bay') {
      targetPos = [1.4, 4.4, 9.2]
      targetLook = [0, 0.4, -1.2]
    } else if (selectedPos && preset === 'focus') {
      targetPos = [selectedPos[0] + 3.6, 4.7, selectedPos[1] + 4.3]
      targetLook = [selectedPos[0], 0.6, selectedPos[1]]
    }

    if (reduce) {
      basePos.current.set(...targetPos)
      camera.position.set(...targetPos)
      look.current.set(...targetLook)
      camera.lookAt(look.current)
      return
    }

    gsap.killTweensOf(basePos.current)
    gsap.killTweensOf(look.current)
    gsap.to(basePos.current, {
      x: targetPos[0],
      y: targetPos[1],
      z: targetPos[2],
      duration: 1.05,
      ease: 'power3.inOut',
    })
    gsap.to(look.current, {
      x: targetLook[0],
      y: targetLook[1],
      z: targetLook[2],
      duration: 1.05,
      ease: 'power3.inOut',
    })
  }, [camera, selectedPos, preset, reduce])

  useFrame(({ clock }) => {
    if (reduce) return
    const t = clock.getElapsedTime()
    const px = pointer.x * 0.45 + Math.sin(t * 0.35) * 0.14
    const py = pointer.y * 0.25 + Math.cos(t * 0.45) * 0.08
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, basePos.current.x + px, 0.06)
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, basePos.current.y + py, 0.06)
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, basePos.current.z, 0.06)
    camera.lookAt(look.current)
  })

  return null
}
