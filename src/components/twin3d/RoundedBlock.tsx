import { useEffect, useMemo } from 'react'
import { makeRoundedBox } from './geometry'

export function RoundedBlock({
  position,
  size,
  color,
  radius = 0.14,
  bevel = 0.04,
  roughness = 0.55,
  metalness = 0.04,
  castShadow = true,
}: {
  position: [number, number, number]
  size: [number, number, number]
  color: string
  radius?: number
  bevel?: number
  roughness?: number
  metalness?: number
  castShadow?: boolean
}) {
  const geo = useMemo(
    () => makeRoundedBox(size[0], size[1], size[2], radius, bevel),
    [size[0], size[1], size[2], radius, bevel],
  )
  useEffect(() => () => geo.dispose(), [geo])

  return (
    <mesh geometry={geo} position={position} castShadow={castShadow} receiveShadow>
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
    </mesh>
  )
}
