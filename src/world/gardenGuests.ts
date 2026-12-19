import * as T from 'three'
import { currentErrand, type ErrandState } from '../gameplay/errands'
import { applyFade, buildVisitorRig, disposeRig, walkPose } from './visitors'
import { ground } from './plan'
import { footShadows } from './footShadows'

const startZ = -17.5
const stopZ = -12.75
const outfits: Record<number, { cloak: string; skirt: string; hatBand: string }> = {
  0: { cloak: '#497e70', skirt: '#245660', hatBand: '#d87860' },
  1: { cloak: '#516898', skirt: '#3a4a63', hatBand: '#844835' },
  4: { cloak: '#d96a50', skirt: '#983e54', hatBand: '#fbda87' },
}

export function gardenGuests(parent: T.Group, errand: ErrandState) {
  function enter() {
    const { look, who } = currentErrand(errand)
    const rig = buildVisitorRig(look, outfits[look])
    rig.root.name = who
    rig.root.scale.setScalar(1.08)
    rig.root.position.z = errand.active ? stopZ : startZ
    // The scene caches its sun shadow map. Moving characters must not bake into it.
    rig.root.traverse((o) => (o.castShadow = false))
    parent.add(rig.root)
    return rig
  }
  let rig = enter()
  const shadow = footShadows(parent, 1)
  let leaving = false,
    elapsed = 0
  const center = new T.Vector3()
  function update(dt: number, player: T.Vector3) {
    elapsed += dt
    const { position, rotation } = rig.root
    if (leaving && elapsed < 0.85) {
      rig.head.rotation.x = Math.sin((elapsed * Math.PI) / 0.85) * 0.4
      rotation.y +=
        Math.atan2(Math.sin(Math.PI - rotation.y), Math.cos(Math.PI - rotation.y)) * Math.min(1, dt * 7)
      return
    }
    if (leaving || position.z < stopZ) {
      position.z = Math.min(stopZ, position.z + dt * (leaving ? -2 : 1.7))
      if (position.z <= startZ && leaving) {
        disposeRig(rig)
        leaving = false
        elapsed = 0
        rig = enter()
        applyFade(rig, 0)
        return
      }
      rotation.y = leaving ? Math.PI : 0
      applyFade(rig, (position.z - startZ) / 0.9)
      walkPose(rig, elapsed * 8)
      if (position.z === stopZ) elapsed = 0
    } else {
      const toPlayer = Math.atan2(player.x, player.z - position.z) - rotation.y
      rotation.y += Math.atan2(Math.sin(toPlayer), Math.cos(toPlayer)) * Math.min(1, dt * 5)
      rig.leftLeg.rotation.x = rig.rightLeg.rotation.x = 0
      rig.body.position.y = Math.sin(elapsed * 2) * 0.008
      rig.torso.rotation.z = 0.02 * Math.sin(elapsed * 1.3)
      rig.head.rotation.x = -0.09 + 0.06 * Math.sin(elapsed * 1.7)
      rig.head.rotation.y = 0.08 * Math.sin(elapsed)
      rig.cloakBack.rotation.x = 0.055
      const wave =
        errand.active && errand.progress < currentErrand(errand).goal
          ? 0
          : Math.sin(Math.min(1, (elapsed % 7) / 2.4) * Math.PI)
      rig.leftArm.rotation.set(-0.12, 0, -0.09 - wave * (2.3 + 0.24 * Math.sin(elapsed * 11)))
      rig.rightArm.rotation.set(-0.12, 0, 0.09)
    }
    position.y = ground(position.x, position.z)
    shadow(0, position, 0.52)
  }
  return {
    update,
    center: () => (leaving ? null : center.copy(rig.root.position).setY(rig.root.position.y + 1)),
    leave() {
      leaving = true
      elapsed = 0
    },
  }
}
