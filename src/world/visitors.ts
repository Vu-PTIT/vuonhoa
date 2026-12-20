import * as T from 'three'
import { tailor } from './portrait'
import { ground, rotunda } from './plan'
import { shopApproach, entrance, follow, gap, gardenPath, type Spot } from './paths'
import { footShadows } from './footShadows'
import { orders } from '../gameplay/state'
import { fill, release } from '../gameplay/studio'
import type { SpatialPortal } from './portal'
import type { Bouquet3DData } from '../contracts/types'

export interface VisitorSystem {
  group: T.Group
  update: (t: number, dt: number) => void
  syncOrder: (orderIndex: number, accepted: boolean) => void
  onDelivered: (deliveredBouquet: Bouquet3DData, nextOrderIndex: number) => void
  setVisible: (visible: boolean) => void
  getHitCenter: () => T.Vector3 | null
  currentName: () => string
}

type VisitorState =
  | 'ENTERING'
  | 'WAITING'
  | 'ADMIRING'
  | 'BOWING'
  | 'TURNING'
  | 'DEPARTING'
  | 'PAUSING'

export interface VisitorPalette {
  skin: string
  hair: string
  tunic: string
  cloak: string
  trim: string
  skirt: string
  boots: string
  hatKind: 'straw' | 'cap' | 'hairpin' | 'scarf' | 'hood' | 'wizard'
  hatColor: string
  hatBand: string
  hairKind: 'bun' | 'short' | 'long' | 'tousled' | 'braids' | 'silver'
  skirtFlare: number
  heightScale: number
  mustache?: boolean
}

const ARCHETYPES: VisitorPalette[] = [
  // 0: Cô Mai — warm sunlit village dress, terracotta shawl, woven straw sunhat
  {
    skin: '#f6d8bf',
    hair: '#3b2920',
    tunic: '#f6ebd6',
    cloak: '#c95c48',
    trim: '#e6be5a',
    skirt: '#b84b3e',
    boots: '#5d3d2c',
    hatKind: 'straw',
    hatColor: '#e4c788',
    hatBand: '#b84b3e',
    hairKind: 'bun',
    skirtFlare: 1.08,
    heightScale: 0.98,
  },
  // 1: Bác Tư — sage linen tunic, honey-leather gardener apron, woven flat cap
  {
    skin: '#ebc5a6',
    hair: '#69625d',
    tunic: '#8aa389',
    cloak: '#a4754a',
    trim: '#d9b56c',
    skirt: '#556358',
    boots: '#4d3528',
    hatKind: 'cap',
    hatColor: '#c9a66b',
    hatBand: '#6b4c35',
    hairKind: 'short',
    skirtFlare: 0.72,
    heightScale: 1.03,
    mustache: true,
  },
  // 2: Chị Hạ — celadon-indigo scholar cloak, cream blouse, golden hairpin
  {
    skin: '#f8dec8',
    hair: '#292735',
    tunic: '#f8f2e4',
    cloak: '#4e6f8c',
    trim: '#e5c16c',
    skirt: '#3d5870',
    boots: '#463732',
    hatKind: 'hairpin',
    hatColor: '#e5c16c',
    hatBand: '#7fa69b',
    hairKind: 'long',
    skirtFlare: 1.04,
    heightScale: 1.0,
  },
  // 3: Anh Sơn — cinnamon traveler coat, cream scarf, tousled espresso hair
  {
    skin: '#efc9aa',
    hair: '#34251e',
    tunic: '#f0e2c8',
    cloak: '#986342',
    trim: '#d4a962',
    skirt: '#4e423b',
    boots: '#3f2c22',
    hatKind: 'scarf',
    hatColor: '#f3e7ce',
    hatBand: '#c97856',
    hairKind: 'tousled',
    skirtFlare: 0.76,
    heightScale: 1.04,
  },
  // 4: Cô Liên — wisteria-lavender botanical dress, traveler hood & twin braids
  {
    skin: '#f7dac3',
    hair: '#45322c',
    tunic: '#f5efe4',
    cloak: '#856e9e',
    trim: '#e8c878',
    skirt: '#6f5c87',
    boots: '#523b34',
    hatKind: 'hood',
    hatColor: '#856e9e',
    hatBand: '#e8c878',
    hairKind: 'braids',
    skirtFlare: 1.12,
    heightScale: 0.97,
  },
  // 5: Bà Sen / Pháp sư lữ hành — midnight-teal cloak & pointed wizard hat
  {
    skin: '#f9e4d2',
    hair: '#e5e3de',
    tunic: '#f6f1e6',
    cloak: '#2f5a60',
    trim: '#e6be5a',
    skirt: '#26464c',
    boots: '#4a3529',
    hatKind: 'wizard',
    hatColor: '#2f5a60',
    hatBand: '#e6be5a',
    hairKind: 'silver',
    skirtFlare: 1.14,
    heightScale: 0.99,
  },
]

interface VisitorRig {
  blink: (t: number) => void
  root: T.Group
  body: T.Group
  torso: T.Group
  head: T.Group
  cloakBack: T.Group
  leftLeg: T.Group
  rightLeg: T.Group
  leftArm: T.Group
  rightArm: T.Group
  handSlot: T.Group
  crest: T.Group
  crestRing: T.Mesh
  crestOrb: T.Mesh
  materials: T.MeshStandardMaterial[]
  geometries: T.BufferGeometry[]
}

function makeMat(
  color: string,
  opts: {
    roughness?: number
    metalness?: number
    emissive?: string
    emissiveIntensity?: number
    side?: T.Side
  } = {},
  bag: T.MeshStandardMaterial[],
) {
  const m = new T.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.84,
    metalness: opts.metalness ?? 0.0,
    emissive: opts.emissive ? new T.Color(opts.emissive) : new T.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? T.FrontSide,
  })
  m.userData.baseEmissive = m.emissive.clone()
  m.userData.baseEmissiveIntensity = m.emissiveIntensity
  bag.push(m)
  return m
}

function addMesh(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  mat: T.Material,
  geos: T.BufferGeometry[],
  x = 0,
  y = 0,
  z = 0,
) {
  geos.push(geo)
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function buildVisitorRig(orderIndex: number, outfit?: Partial<VisitorPalette>): VisitorRig {
  const pal = {
    ...ARCHETYPES[((orderIndex % ARCHETYPES.length) + ARCHETYPES.length) % ARCHETYPES.length],
    ...outfit,
  }
  const materials: T.MeshStandardMaterial[] = []
  const geometries: T.BufferGeometry[] = []

  const root = new T.Group()
  const body = new T.Group()
  body.scale.setScalar(pal.heightScale)
  root.add(body)
  const cloth = makeMat('#ffffff', { roughness: 0.87 }, materials)
  const { torso, head, cloakBack, leftArm, rightArm, leftLeg, rightLeg, blink } = tailor(
    body,
    pal,
    cloth,
    geometries,
  )
  // --- Hand Bouquet Slot (cradled warmly in front of chest when delivered) ---
  const handSlot = new T.Group()
  handSlot.position.set(0, 0.15, 0.31)
  handSlot.rotation.set(0.22, 0, 0)
  handSlot.scale.setScalar(0.42)
  handSlot.visible = false
  torso.add(handSlot)

  // --- Floating Golden-Cream Circular Flower-Seal Crest (above head in WAITING state) ---
  const crest = new T.Group()
  crest.position.set(0, 2.04, 0)
  crest.visible = false
  root.add(crest)

  const crestGoldMat = makeMat(
    '#f5d77f',
    {
      roughness: 0.28,
      metalness: 0.45,
      emissive: '#ffd978',
      emissiveIntensity: 0.55,
    },
    materials,
  )
  const crestCreamMat = makeMat(
    '#fff7e2',
    {
      roughness: 0.35,
      emissive: '#ffefc2',
      emissiveIntensity: 0.42,
      side: T.DoubleSide,
    },
    materials,
  )

  const crestRing = addMesh(
    crest,
    new T.TorusGeometry(0.155, 0.014, 10, 32),
    crestGoldMat,
    geometries,
    0,
    0,
    0,
  )
  crestRing.castShadow = false
  crestRing.receiveShadow = false

  const innerRing = addMesh(
    crest,
    new T.TorusGeometry(0.112, 0.007, 8, 28),
    crestCreamMat,
    geometries,
    0,
    0,
    0,
  )
  innerRing.castShadow = false
  innerRing.receiveShadow = false

  // 5-petal botanical seal inside the circular crest
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2
    const petal = addMesh(
      crest,
      new T.SphereGeometry(0.034, 10, 8),
      crestCreamMat,
      geometries,
      Math.cos(a) * 0.046,
      Math.sin(a) * 0.046,
      0,
    )
    petal.scale.set(1.25, 0.72, 0.38)
    petal.rotation.z = a
    petal.castShadow = false
    petal.receiveShadow = false
  }
  const crestOrb = addMesh(
    crest,
    new T.SphereGeometry(0.026, 10, 8),
    crestGoldMat,
    geometries,
    0,
    0,
    0,
  )
  crestOrb.castShadow = false
  crestOrb.receiveShadow = false

  return {
    root,
    body,
    torso,
    head,
    cloakBack,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    handSlot,
    crest,
    crestRing,
    crestOrb,
    blink,
    materials,
    geometries,
  }
}

export function walkPose(rig: VisitorRig, phase: number, carrying = false) {
  const stride = Math.sin(phase)
  rig.leftLeg.rotation.x = stride * 0.48
  rig.rightLeg.rotation.x = -stride * 0.48
  rig.body.position.y = Math.abs(Math.cos(phase)) * 0.02
  rig.torso.rotation.y = stride * 0.057
  rig.cloakBack.rotation.z = 0.062 * Math.sin(phase - 0.55)
  rig.torso.rotation.z = stride * 0.035
  rig.cloakBack.rotation.x = 0.14 + Math.abs(stride) * 0.18
  rig.head.rotation.x = 0.02
  rig.head.rotation.y = Math.sin(phase * 0.5) * 0.05
  if (carrying) {
    rig.leftArm.rotation.set(-0.82, 0.18, 0.28)
    rig.rightArm.rotation.set(-0.82, -0.18, -0.28)
  } else {
    rig.leftArm.rotation.set(-stride * 0.4, 0, -0.115)
    rig.rightArm.rotation.set(stride * 0.4, 0, 0.115)
  }
}

export function disposeRig(rig: VisitorRig) {
  release(rig.handSlot)
  for (const g of rig.geometries) g.dispose()
  for (const m of rig.materials) m.dispose()
  rig.root.removeFromParent()
}

export function applyFade(rig: VisitorRig, alpha: number) {
  const clamped = T.MathUtils.clamp(alpha, 0, 1)
  const shimmer = (1 - clamped) * 0.9
  for (const m of rig.materials) {
    const needsTransparent = clamped < 0.995
    if (m.transparent !== needsTransparent) {
      m.transparent = needsTransparent
      m.needsUpdate = true
    }
    m.opacity = clamped
    const baseCol = m.userData.baseEmissive as T.Color | undefined
    const baseInt = (m.userData.baseEmissiveIntensity as number | undefined) ?? 0
    if (shimmer > 0.01) {
      m.emissive.set('#a8e0ff').lerp(baseCol ?? new T.Color(0x000000), clamped)
      m.emissiveIntensity = baseInt + shimmer
    } else if (baseCol) {
      m.emissive.copy(baseCol)
      m.emissiveIntensity = baseInt
    }
  }
}

export function createVisitorSystem(scene: T.Scene, portal: SpatialPortal): VisitorSystem {
  const group = new T.Group()
  scene.add(group)

  let rig: VisitorRig | null = null
  let state: VisitorState = 'PAUSING'
  let stateTime = 0
  let walkPhase = 0
  let currentOrderIndex = 0
  let pendingOrderIndex = 0
  let accepted = false
  let holdingBouquet = false
  let portalExitPulsed = false
  let systemVisible = true
  let initialized = false

  const stopZ = rotunda.customerZ
  const shadow = footShadows(group, 1)
  const approach = [
    entrance,
    ...gardenPath(entrance, shopApproach),
    { x: 0, z: stopZ },
  ]
  let route: Spot[] = []
  const hitPos = new T.Vector3()

  function spawnVisitor(orderIndex: number) {
    if (rig) disposeRig(rig)
    currentOrderIndex = orderIndex
    rig = buildVisitorRig(orderIndex)
    group.add(rig.root)
    rig.root.name = currentName()
    rig.root.traverse((o) => (o.castShadow = false))
    rig.root.position.set(entrance.x, ground(entrance.x, entrance.z), entrance.z)
    route = approach.slice(1)
    rig.root.visible = true
    rig.handSlot.visible = false
    rig.crest.visible = false
    holdingBouquet = false
    portalExitPulsed = false
    walkPhase = 0
    state = 'ENTERING'
    stateTime = 0
    applyFade(rig, 0.02)
    portal.setRealm(orderIndex % 4)
    portal.pulse(1.0)
  }

  function syncOrder(orderIndex: number, isAccepted: boolean) {
    accepted = isAccepted
    if (!initialized) {
      initialized = true
      spawnVisitor(orderIndex)
      return
    }
    if (state === 'BOWING' || state === 'TURNING' || state === 'DEPARTING' || state === 'PAUSING') {
      pendingOrderIndex = orderIndex
      return
    }
    if (orderIndex !== currentOrderIndex) {
      spawnVisitor(orderIndex)
      return
    }
    if (state === 'WAITING' && accepted) {
      state = 'ADMIRING'
      stateTime = 0
      if (rig) rig.crest.visible = false
    } else if (state === 'ADMIRING' && !accepted) {
      state = 'WAITING'
      stateTime = 0
    }
  }

  function onDelivered(deliveredBouquet: Bouquet3DData, nextOrderIndex: number) {
    pendingOrderIndex = nextOrderIndex
    accepted = false
    // A quick second order can be completed while the previous guest is leaving.
    if (!rig || currentOrderIndex !== nextOrderIndex - 1) spawnVisitor(nextOrderIndex - 1)
    if (!rig) return

    rig.root.visible = true
    rig.root.position.set(0, 0, stopZ)
    rig.root.rotation.set(0, 0, 0)
    applyFade(rig, 1)
    rig.crest.visible = false

    fill(rig.handSlot, deliveredBouquet, 1)
    rig.handSlot.traverse((o) => (o.castShadow = false))
    rig.handSlot.visible = true
    holdingBouquet = true
    portalExitPulsed = false
    state = 'BOWING'
    stateTime = 0
  }

  function applyPose(t: number, dt: number, moving: boolean, speedFactor: number) {
    if (!rig) return

    rig.blink(t)
    if (moving) {
      walkPhase += dt * 7.2 * speedFactor
      walkPose(rig, walkPhase, holdingBouquet)
      return
    }

    // Idle / breathing / waiting / admiring / bowing poses
    const lerpK = 1 - Math.exp(-dt * 10)
    rig.torso.rotation.y *= 1 - lerpK
    rig.cloakBack.rotation.z *= 1 - lerpK
    rig.leftLeg.rotation.x = T.MathUtils.lerp(rig.leftLeg.rotation.x, 0, lerpK)
    rig.rightLeg.rotation.x = T.MathUtils.lerp(rig.rightLeg.rotation.x, 0, lerpK)
    rig.body.position.y = T.MathUtils.lerp(rig.body.position.y, Math.sin(t * 2.1) * 0.008, lerpK)
    rig.cloakBack.rotation.x = T.MathUtils.lerp(
      rig.cloakBack.rotation.x,
      0.04 + Math.sin(t * 1.4) * 0.025,
      lerpK,
    )

    if (state === 'BOWING') {
      const p = Math.min(1, stateTime / 0.85)
      const bow = Math.sin(p * Math.PI)
      rig.torso.rotation.x = bow * 0.28
      rig.torso.rotation.z = 0
      rig.head.rotation.x = bow * 0.22
      rig.head.rotation.y = 0
      rig.leftArm.rotation.set(-0.86 - bow * 0.1, 0.22, 0.3)
      rig.rightArm.rotation.set(-0.86 - bow * 0.1, -0.22, -0.3)
      rig.body.position.y = Math.sin(p * Math.PI * 2) * 0.018
    } else if (state === 'TURNING') {
      rig.torso.rotation.x = T.MathUtils.lerp(rig.torso.rotation.x, 0, lerpK)
      rig.torso.rotation.z = T.MathUtils.lerp(rig.torso.rotation.z, 0, lerpK)
      rig.head.rotation.x = T.MathUtils.lerp(rig.head.rotation.x, 0, lerpK)
      rig.head.rotation.y = T.MathUtils.lerp(rig.head.rotation.y, 0, lerpK)
      rig.leftArm.rotation.set(-0.82, 0.18, 0.28)
      rig.rightArm.rotation.set(-0.82, -0.18, -0.28)
    } else if (state === 'ADMIRING') {
      rig.torso.rotation.x = T.MathUtils.lerp(rig.torso.rotation.x, 0, lerpK)
      rig.torso.rotation.z = Math.sin(t * 1.15) * 0.032
      rig.head.rotation.y = Math.sin(t * 0.85) * 0.24
      rig.head.rotation.x = -0.04 + Math.sin(t * 1.7) * 0.06
      rig.leftArm.rotation.set(-0.18, 0.08, 0.12)
      rig.rightArm.rotation.set(-0.18, -0.08, -0.12)
    } else {
      // WAITING
      rig.torso.rotation.x = T.MathUtils.lerp(rig.torso.rotation.x, 0, lerpK)
      rig.torso.rotation.z = Math.sin(t * 0.95) * 0.016
      rig.head.rotation.y = Math.sin(t * 0.65) * 0.14
      rig.head.rotation.x = Math.sin(t * 1.3) * 0.04
      rig.leftArm.rotation.set(-0.12, 0, -0.09)
      rig.rightArm.rotation.set(-0.12, 0, 0.09)
    }
  }

  function update(t: number, dtRaw: number) {
    const dt = Math.min(Math.max(dtRaw, 0), 0.15)
    stateTime += dt

    if (state === 'PAUSING') {
      if (stateTime >= 1.2) {
        spawnVisitor(pendingOrderIndex)
      }
      return
    }

    if (!rig) return

    if (state === 'ENTERING') {
      if (stateTime < 0.8) applyFade(rig, stateTime / 0.45)
      follow(rig.root, route, 2.25, dt)
      applyPose(t, dt, true, 1.18)
      if (!route.length) {
        applyFade(rig, 1)
        state = accepted ? 'ADMIRING' : 'WAITING'
        stateTime = 0
      }
    } else if (state === 'WAITING' || state === 'ADMIRING') {
      rig.root.position.z = stopZ
      const turn = -rig.root.rotation.y
      rig.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8)
      applyPose(t, dt, false, 0)

      const showCrest = state === 'WAITING'
      rig.crest.visible = showCrest
      if (showCrest) {
        rig.crest.position.y = 2.02 + Math.sin(t * 2.6) * 0.055
        rig.crest.rotation.y = t * 1.15
        const pulse = 1 + Math.sin(t * 3.4) * 0.06
        rig.crestRing.scale.setScalar(pulse)
        rig.crestOrb.scale.setScalar(1 + Math.sin(t * 4.8) * 0.14)
      }
    } else if (state === 'BOWING') {
      applyPose(t, dt, false, 0)
      if (stateTime >= 0.85) {
        state = 'TURNING'
        stateTime = 0
      }
    } else if (state === 'TURNING') {
      const p = Math.min(1, stateTime / 0.55)
      const ease = p * p * (3 - 2 * p)
      rig.root.rotation.y = Math.PI * ease
      applyPose(t, dt, false, 0)
      if (p >= 1) {
        route = approach.slice(0, -1).reverse()
        state = 'DEPARTING'
        stateTime = 0
      }
    } else if (state === 'DEPARTING') {
      follow(rig.root, route, 2.2, dt)
      applyPose(t, dt, true, 1)

      const remaining = gap(rig.root.position, entrance)
      if (remaining < 1) {
        if (!portalExitPulsed) {
          portalExitPulsed = true
          portal.pulse(1.0)
        }
        applyFade(rig, remaining)
      }

      if (!route.length) {
        rig.root.visible = false
        release(rig.handSlot)
        rig.handSlot.visible = false
        holdingBouquet = false
        state = 'PAUSING'
        stateTime = 0
      }
    }
    shadow(0, rig.root.position, rig.root.visible ? 0.48 : 0)
  }

  function setVisible(visible: boolean) {
    systemVisible = visible
    group.visible = visible
  }

  function getHitCenter(): T.Vector3 | null {
    if (!systemVisible || !rig || !['ENTERING', 'WAITING', 'ADMIRING'].includes(state)) return null
    return hitPos.copy(rig.root.position).setY(rig.root.position.y + 1.02)
  }

  function currentName(): string {
    return orders[((currentOrderIndex % orders.length) + orders.length) % orders.length][0]
  }

  return {
    group,
    update,
    syncOrder,
    onDelivered,
    setVisible,
    getHitCenter,
    currentName,
  }
}
