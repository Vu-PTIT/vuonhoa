import type { Object3D } from 'three'
import { gate, ground, rotunda, solidAt } from './plan'

export type Spot = { x: number; z: number }
export const entrance = { x: gate.x, z: gate.z + 0.85 }
export const clearing = { x: 0, z: -12.75 }
export const shopApproach = { x: 0, z: rotunda.cz - rotunda.outerR - 1 }
export const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)

// Sample the whole segment, including small rocks generated when the meadow loads.
export function clearPath(a: Spot, b: Spot) {
  const steps = Math.ceil(gap(a, b) / 0.18) || 1
  for (let i = 1; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps
    const z = a.z + ((b.z - a.z) * i) / steps
    if (Math.hypot(x, z - rotunda.cz) < rotunda.outerR + 0.44 || solidAt(x, z, 0.37)) return false
  }
  return true
}

// Try a direct walk first, then search a sparse grid of visible waypoints.
export function gardenPath(from: Spot, to: Spot): Spot[] {
  if (!clearPath(to, to)) return []
  if (clearPath(from, to)) return [to]
  const queue = [{ spot: from, path: [] as Spot[] }]
  const visited = new Set<number>()
  for (const { spot, path } of queue) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const x = 2 * (Math.round(spot.x / 2) + dx)
        const z = 2 * (Math.round(spot.z / 2) + dz)
        const key = 100 * z + x
        if (visited.has(key) || Math.hypot(x, z + 10) > 36) continue
        const next = { x, z }
        if (!clearPath(spot, next)) continue
        visited.add(key)
        const route = [...path, next]
        if (clearPath(next, to)) {
          // Skip unnecessary turns where there is a clear line across the meadow.
          const result: Spot[] = []
          let prev = from
          for (let i = 1; i < route.length; i++) {
            if (clearPath(prev, route[i])) continue
            prev = route[i - 1]
            result.push(prev)
          }
          return [...result, next, to]
        }
        queue.push({ spot: next, path: route })
      }
    }
  }
  return []
}

export function follow(root: Object3D, route: Spot[], speed: number, dt: number) {
  const target = route[0]
  if (!target) return
  const { position: p, rotation } = root
  const distance = gap(p, target)
  const step = Math.min(1, (speed * dt) / (distance || 1))
  const turn = Math.atan2(target.x - p.x, target.z - p.z) - rotation.y
  rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9)
  p.x += (target.x - p.x) * step
  p.z += (target.z - p.z) * step
  p.y = ground(p.x, p.z)
  if (distance < 0.001 || step === 1) route.shift()
}
