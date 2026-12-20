import * as T from 'three'
import { currentErrand, type ErrandState } from '../gameplay/errands'
import { applyFade, buildVisitorRig, disposeRig, walkPose } from './visitors'
import { ground } from './plan'
import { footShadows } from './footShadows'
import { clearing, entrance, follow, gap, gardenPath, type Spot } from './paths'
import type { SpatialPortal } from './portal'

const outfits: Record<number, { cloak: string; skirt: string; hatBand: string }> = {
  0: { cloak: '#497e70', skirt: '#245660', hatBand: '#d87860' },
  1: { cloak: '#516898', skirt: '#3a4a63', hatBand: '#844835' },
  4: { cloak: '#d96a50', skirt: '#983e54', hatBand: '#fbda87' },
}

export function gardenGuests(parent: T.Group, errand: ErrandState, portal: SpatialPortal) {
  function enter(start: Spot) {
    const { look, who } = currentErrand(errand)
    const rig = buildVisitorRig(look, outfits[look])
    rig.root.name = who
    rig.root.scale.setScalar(1.08)
    rig.root.position.set(start.x, ground(start.x, start.z), start.z)
    // The scene caches its sun shadow map. Moving characters must not bake into it.
    rig.root.traverse((o) => (o.castShadow = false))
    parent.add(rig.root)
    return rig
  }
  let rig = enter(clearing)
  const shadow = footShadows(parent, 2)
  let route: Spot[] = []
  let departing: { guest: typeof rig; route: Spot[]; time: number } | undefined
  let elapsed = 0,
    pause = 7
  const center = new T.Vector3()
  function update(dt: number, player: T.Vector3 | null) {
    elapsed += dt
    rig.blink(elapsed)
    const { position, rotation } = rig.root
    if (departing) {
      const { guest, route } = departing
      departing.time += dt
      if (departing.time < 0.85) {
        guest.head.rotation.x = Math.sin((departing.time * Math.PI) / 0.85) * 0.4
      } else {
        follow(guest.root, route, 2.35, dt)
        walkPose(guest, elapsed * 9)
        applyFade(guest, gap(guest.root.position, entrance))
        if (!route.length) {
          portal.pulse()
          disposeRig(guest)
          departing = undefined
        }
      }
    }
    shadow(0, departing?.guest.root.position ?? position, departing ? 0.52 : 0)
    if (elapsed < 1) applyFade(rig, elapsed / 0.65)
    const talking = player && gap(player, position) < 3
    if (!talking && !route.length && (pause -= dt) <= 0) {
      const angle = Math.random() * Math.PI * 2
      const radius = 6 + Math.random() * 20
      const target = { x: Math.sin(angle) * radius, z: -10 + Math.cos(angle) * radius }
      if (gap(position, target) > 5) route = gardenPath(position, target)
      pause = route.length ? 3 + Math.random() * 4 : 0.6
    }
    if (!talking && route.length) {
      follow(rig.root, route, 1.85, dt)
      walkPose(rig, elapsed * 8)
    } else {
      if (player) {
        const toPlayer = Math.atan2(player.x - position.x, player.z - position.z) - rotation.y
        rotation.y += Math.atan2(Math.sin(toPlayer), Math.cos(toPlayer)) * Math.min(1, dt * 5)
      }
      rig.leftLeg.rotation.x = rig.rightLeg.rotation.x = 0
      rig.body.position.y = Math.sin(elapsed * 2) * 0.008
      rig.torso.rotation.z = 0.02 * Math.sin(elapsed * 1.3)
      rig.head.rotation.x = -0.09 + 0.06 * Math.sin(elapsed * 1.7)
      rig.head.rotation.y = 0.08 * Math.sin(elapsed)
      rig.cloakBack.rotation.x = 0.055 + 0.018 * Math.sin(1.6 * elapsed)
      rig.cloakBack.rotation.z *= Math.exp(-dt * 6)
      rig.torso.rotation.y *= Math.exp(-dt * 6)
      const wave =
        errand.active && errand.progress < currentErrand(errand).goal
          ? 0
          : Math.sin(Math.min(1, (elapsed % 7) / 2.4) * Math.PI)
      rig.leftArm.rotation.set(-0.12, 0, -0.09 - wave * (2.3 + 0.24 * Math.sin(elapsed * 11)))
      rig.rightArm.rotation.set(-0.12, 0, 0.09)
    }
    shadow(1, position, 0.52)
  }
  return {
    update,
    center: () => center.copy(rig.root.position).setY(rig.root.position.y + 1),
    leave() {
      if (departing) disposeRig(departing.guest)
      departing = { guest: rig, route: gardenPath(rig.root.position, entrance), time: 0 }
      rig = enter(entrance)
      route = gardenPath(entrance, clearing)
      portal.pulse()
      elapsed = 0
      pause = 5
    },
  }
}
