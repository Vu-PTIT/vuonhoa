import * as T from 'three'
import { camera, target } from '../rendering/engine'
import { outdoorBench } from '../world/plan'
import { V } from '../world/shapes'
import { narrowBench } from './benchLayout'

export const OUTDOOR_BENCH_CENTER = V(outdoorBench.x, outdoorBench.tableY + 0.58, outdoorBench.z)
export const STUDIO_CENTER = OUTDOOR_BENCH_CENTER

// True 3D spherical orbit around the outdoor rectangular workbench center:
// at default (pitch = 0, orbitYaw = 0, zoom = 1), sits on +Z looking -Z across the
// tabletop, props, and bouquet straight out over the flower meadow toward the banyan/flamboyant trees & misty hills.
export function studioCamera(
  pitch: number,
  zoom: number,
  center: T.Vector3 = OUTDOOR_BENCH_CENTER,
  orbitYaw = 0,
) {
  const ar = camera.aspect
  const elev = T.MathUtils.clamp(pitch + 0.14, -1.18, 1.48)
  const z = T.MathUtils.clamp(zoom, 0.55, 2.85)
  // Reserve room for both tool panels without moving the vase on every selection.
  const desktop = !narrowBench.matches
  const stacked = !desktop && ar <= 1
  const landscapePhone = !desktop && innerHeight <= 500 && !stacked
  const panelHeight = desktop ? 126 : landscapePhone ? 92 : 232
  const fov = stacked ? 46 : 38
  const visibleHeight = Math.max(0.45, 1 - panelHeight / innerHeight)
  const side =
    T.MathUtils.clamp(Math.min(innerWidth * 0.24, Math.max(174, innerWidth * 0.18)), 142, 236) +
    T.MathUtils.clamp(innerWidth * 0.016, 12, 26)
  const width = desktop ? (innerWidth - 2 * side) / innerHeight : ar
  const baseDist = Math.max(
    (desktop ? 2.98 : 2.57) / width,
    2.03 / (2 * Math.tan((fov * Math.PI) / 360) * visibleHeight),
  )
  const dist = baseDist / z
  const cosE = Math.cos(elev)

  target.copy(center)
  target.y += desktop ? 0.44 : landscapePhone ? 0.56 : 0.39 - 0.15 * Math.min(1, 720 / innerHeight)
  camera.position.set(
    center.x + dist * cosE * Math.sin(orbitYaw),
    target.y + dist * Math.sin(elev),
    center.z + dist * cosE * Math.cos(orbitYaw),
  )
  camera.fov = fov
  camera.lookAt(target)
}
