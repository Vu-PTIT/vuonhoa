import { MathUtils, Vector2, Vector3 } from 'three'
import type { CameraViewMode } from '../contracts/types'
import { camera, target, canvas } from '../rendering/engine'
import { V } from '../world/shapes'
import { ground, solidAt, rotunda, inRotunda, shopZ, gate } from '../world/plan'
import { clearPath } from '../world/paths'
export const feet = V(0, 0, shopZ(6.53))
export let yaw = 0,
  pitch = 0
let zoom = 1,
  last = 0,
  distance = 0,
  work = false
const keys = new Set<string>(),
  stick = new Vector2()
const clamp = MathUtils.clamp
export function stop() {
  keys.clear()
  stick.set(0, 0)
  if (document.pointerLockElement === canvas) document.exitPointerLock()
}
export function resumeWalk() {
  work = false
  stop()
}
export function go(view: CameraViewMode, _instant = false, focus?: Vector3) {
  work = view === 'WORKBENCH_VIEW'
  stop()
  // Keep the walking camera exactly where the player opened the workbench.
  if (work) return
  zoom = 1
  pitch = 0
  yaw = 0
  if (view === 'SHOP_VIEW') {
    feet.set(0, 0, shopZ(6.53))
    yaw = Math.PI
    pitch = 0.016
  } else if (focus) {
    feet.set(focus.x, 0, focus.z + 1.42)
    pitch = Math.atan2(focus.y - 1.66 - ground(feet.x, feet.z), 1.42)
  } else {
    feet.set(0, 0, -9.45)
    yaw = Math.PI
    pitch = 0.085
  }
}
export function pan(dx: number, dy: number) {
  if (!work) yaw -= dx * 3.78
  pitch = clamp(pitch - dy * 2.54, work ? -0.93 : -1.35, work ? 0.93 : 1.31)
}
export function faceGate() {
  feet.set(gate.x, 0, gate.z + 5)
  yaw = 0
  pitch = 0
}
export function faceGuest(pos: Vector3) {
  for (const distance of [2.45, 1.8, 1.2]) {
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8
      const x = pos.x + Math.sin(angle) * distance
      const z = pos.z + Math.cos(angle) * distance
      if (!accessible(x, z) || !clearPath(pos, { x, z })) continue
      feet.set(x, 0, z)
      yaw = angle
      pitch = Math.atan2(pos.y - 1.66 - ground(x, z), distance)
      return
    }
  }
}
export function magnify(f: number) {
  zoom = clamp(f * zoom, 0.83, 1.64)
}
export function accessible(x: number, z: number) {
  if (x * x + (z + 10) ** 2 >= 44 * 44 || solidAt(x, z)) return false
  const d = Math.hypot(x - rotunda.cx, z - rotunda.cz)
  if (d >= rotunda.innerR - 0.35 && d <= rotunda.outerR + 0.25) {
    const backGate = shopZ(z) < 0.85 && x < -0.96 && x > -2.26
    const sideArch = x < -3.8 && shopZ(z) > 3.72 && shopZ(z) < 5.08
    const frontArch = z < rotunda.cz && Math.abs(x) < 0.75
    if (!backGate && !sideArch && !frontArch) return false
  }
  if (inRotunda(x, z)) {
    if (Math.abs(x) < 1.98 && shopZ(z) > 1.24 && shopZ(z) < 3.28) return false
  }
  return true
}
export function frame(t: number, blocked = false) {
  const dt = clamp((t - last) * 0.001, 0, 0.135)
  last = t
  const ar = camera.aspect,
    portrait = ar < 0.82
  if (!work) {
    const held = (k: string) => (!blocked && keys.has(k) ? 1 : 0)
    yaw += dt * 1.92 * (held('ArrowLeft') - held('ArrowRight'))
    pitch = clamp(pitch + dt * 1.47 * (held('ArrowUp') - held('ArrowDown')), -1.35, 1.31)
    const forward = held('KeyW') - held('KeyS') - (blocked ? 0 : stick.y),
      side = held('KeyD') - held('KeyA') + (blocked ? 0 : stick.x)
    const stride =
      ((held('ShiftLeft') || held('ShiftRight') ? 7.2 : 3.14) * dt) /
      Math.max(1, Math.hypot(forward, side))
    const steps = Math.max(1, Math.ceil(stride / 0.07))
    const dx = ((Math.cos(yaw) * side - Math.sin(yaw) * forward) * stride) / steps,
      dz = ((-Math.cos(yaw) * forward - Math.sin(yaw) * side) * stride) / steps
    if (dx || dz)
      for (let i = 0; i < steps; i++) {
        if (accessible(feet.x + dx, feet.z)) {
          feet.x += dx
          distance += Math.abs(dx)
        }
        if (
          Math.abs(feet.z) < 0.95 &&
          dz < 0 &&
          feet.x > 2.145 &&
          feet.x < 2.73 &&
          accessible(feet.x - Math.abs(dz) * 0.89, feet.z)
        )
          feet.x -= Math.abs(dz) * 0.89
        if (accessible(feet.x, feet.z + dz)) {
          feet.z += dz
          distance += Math.abs(dz)
        }
      }
    const rd = Math.hypot(feet.x - rotunda.cx, feet.z - rotunda.cz)
    const outside = MathUtils.smoothstep(rd, rotunda.innerR - 0.55, rotunda.outerR + 0.85)
    const bob = !reduced && (dx || dz) ? 0.016 * Math.sin(distance * 6) : 0
    camera.position.copy(feet)
    camera.position.y = 1.66 + bob + ground(feet.x, feet.z)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    camera.getWorldDirection(target).add(camera.position)
    camera.fov = MathUtils.lerp(portrait ? 76 : 49, portrait ? 81 : 65, outside) / zoom
  }
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
export function inputs(use: () => void, blocked: () => boolean, failed: () => void) {
  window.addEventListener('blur', stop)
  document.addEventListener('keydown', (e) => {
    if (work || blocked() || e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLInputElement)
      return
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'ShiftLeft',
        'ShiftRight',
      ].includes(e.code)
    ) {
      keys.add(e.code)
      e.preventDefault()
    }
    if (e.repeat) return
    if (e.code === 'KeyE') use()
    if (e.code === 'KeyF') {
      if (document.pointerLockElement === canvas) document.exitPointerLock()
      else if (canvas.requestPointerLock) canvas.requestPointerLock()?.catch(failed)
      else failed()
    }
  })
  document.addEventListener('keyup', (e) => keys.delete(e.code))
  document.addEventListener('pointerlockchange', () => {
    document.body.classList.toggle('locked', !!document.pointerLockElement)
    keys.clear()
  })
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas && !work && !blocked())
      pan(e.movementX * 0.00072, e.movementY * 0.001)
  })
  const joy = document.createElement('div')
  joy.id = 'joystick'
  joy.innerHTML = '<i></i>'
  document.body.append(joy)
  const thumb = joy.firstElementChild as HTMLElement
  function track(e: PointerEvent) {
    const box = joy.getBoundingClientRect()
    stick
      .set(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2)
      .divideScalar(box.width * 0.36)
      .clampLength(0, 1)
    thumb.style.transform = 'translate(' + stick.x * 32 + 'px,' + stick.y * 32 + 'px)'
  }
  joy.onpointerdown = (e) => {
    joy.setPointerCapture(e.pointerId)
    track(e)
  }
  joy.onpointermove = (e) => {
    if (joy.hasPointerCapture(e.pointerId)) track(e)
  }
  joy.onlostpointercapture = () => {
    stick.set(0, 0)
    thumb.style.transform = ''
  }
}
