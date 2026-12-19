import * as T from 'three'
import { camera, target } from '../rendering/engine'
import { outdoorBench } from '../world/plan'
import { V } from '../world/shapes'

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
  // Fit the vase and the full starter bouquet, including the flowers
  // nearest the camera. Preserve horizontal room on narrow phones.
  const baseDist = ar < 0.82 ? Math.max(3.12, 2.58 / ar) : Math.max(3.62, 3.12 / ar)
  const dist = baseDist / z
  const cosE = Math.cos(elev)

  target.copy(center)
  target.y += 0.39
  camera.position.set(
    center.x + dist * cosE * Math.sin(orbitYaw),
    target.y + dist * Math.sin(elev),
    center.z + dist * cosE * Math.cos(orbitYaw),
  )
  camera.fov = ar < 0.82 ? 46 : 38
  camera.lookAt(target)
}
