import * as T from 'three'
import { rotunda } from './plan'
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

type VisitorState = 'ENTERING' | 'WAITING' | 'ADMIRING' | 'BOWING' | 'TURNING' | 'DEPARTING' | 'PAUSING'

interface VisitorPalette {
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
  // 5: Bà Sen / Pháp sư lữ hành — Frieren-inspired midnight-teal cloak & pointed wizard hat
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
  opts: { roughness?: number; metalness?: number; emissive?: string; emissiveIntensity?: number; side?: T.Side } = {},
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
  const pal = { ...ARCHETYPES[((orderIndex % ARCHETYPES.length) + ARCHETYPES.length) % ARCHETYPES.length], ...outfit }
  const materials: T.MeshStandardMaterial[] = []
  const geometries: T.BufferGeometry[] = []

  const skinMat = makeMat(pal.skin, { roughness: 0.72 }, materials)
  const hairMat = makeMat(pal.hair, { roughness: 0.78 }, materials)
  const tunicMat = makeMat(pal.tunic, { roughness: 0.88 }, materials)
  const cloakMat = makeMat(pal.cloak, { roughness: 0.85, side: T.DoubleSide }, materials)
  const trimMat = makeMat(pal.trim, { roughness: 0.42, metalness: 0.35 }, materials)
  const skirtMat = makeMat(pal.skirt, { roughness: 0.88, side: T.DoubleSide }, materials)
  const bootMat = makeMat(pal.boots, { roughness: 0.68 }, materials)
  const hatMat = makeMat(pal.hatColor, { roughness: 0.82, side: T.DoubleSide }, materials)
  const bandMat = makeMat(pal.hatBand, { roughness: 0.62, metalness: 0.15 }, materials)
  const eyeMat = makeMat('#2b1e18', { roughness: 0.25 }, materials)
  const catchlightMat = makeMat('#fffcf2', { roughness: 0.1, emissive: '#fffcf2', emissiveIntensity: 0.45 }, materials)
  const blushMat = makeMat('#e98e86', { roughness: 0.9 }, materials)
  const inkMat = makeMat('#3a2b22', { roughness: 0.75 }, materials)

  const root = new T.Group()
  const body = new T.Group()
  body.scale.setScalar(pal.heightScale)
  root.add(body)

  // --- Articulated Legs (hip pivot at y = 0.62, boot soles at y = 0) ---
  const buildLeg = (side: number) => {
    const leg = new T.Group()
    leg.position.set(side * 0.088, 0.62, 0)
    body.add(leg)
    // Upper/lower leg
    addMesh(leg, new T.CylinderGeometry(0.056, 0.044, 0.46, 12), skirtMat, geometries, 0, -0.23, 0)
    // Traveler boot shaft
    addMesh(leg, new T.CylinderGeometry(0.05, 0.046, 0.16, 12), bootMat, geometries, 0, -0.5, 0)
    // Boot foot
    const foot = addMesh(leg, new T.SphereGeometry(0.054, 12, 10), bootMat, geometries, 0, -0.58, 0.036)
    foot.scale.set(0.95, 0.68, 1.42)
    // Boot cuff trim
    addMesh(leg, new T.TorusGeometry(0.05, 0.011, 8, 16), trimMat, geometries, 0, -0.43, 0).rotation.x = Math.PI / 2
    return leg
  }
  const leftLeg = buildLeg(-1)
  const rightLeg = buildLeg(1)

  // --- Torso Pivot (at waist/hips y = 0.62) ---
  const torso = new T.Group()
  torso.position.set(0, 0.62, 0)
  body.add(torso)

  // Lower skirt / coat flare via LatheGeometry
  const flare = pal.skirtFlare
  const skirtPts = [
    new T.Vector2(0.11, 0.08),
    new T.Vector2(0.145 * flare, -0.04),
    new T.Vector2(0.195 * flare, -0.2),
    new T.Vector2(0.245 * flare, -0.38),
    new T.Vector2(0.235 * flare, -0.4),
  ]
  addMesh(torso, new T.LatheGeometry(skirtPts, 24), skirtMat, geometries, 0, 0, 0)
  // Gold hem border
  const hemRing = addMesh(torso, new T.TorusGeometry(0.238 * flare, 0.01, 8, 28), trimMat, geometries, 0, -0.385, 0)
  hemRing.rotation.x = Math.PI / 2

  // Upper bodice / tunic
  const bodicePts = [
    new T.Vector2(0.12, 0.0),
    new T.Vector2(0.142, 0.14),
    new T.Vector2(0.168, 0.34),
    new T.Vector2(0.155, 0.48),
    new T.Vector2(0.075, 0.53),
  ]
  const bodice = addMesh(torso, new T.LatheGeometry(bodicePts, 22), tunicMat, geometries, 0, 0, 0)
  bodice.scale.set(1.06, 1.0, 0.86)

  // Waist sash & brass clasp
  const belt = addMesh(torso, new T.TorusGeometry(0.142, 0.022, 10, 24), bandMat, geometries, 0, 0.05, 0)
  belt.rotation.x = Math.PI / 2
  belt.scale.set(1.04, 0.9, 1)
  addMesh(torso, new T.BoxGeometry(0.052, 0.044, 0.024), trimMat, geometries, 0, 0.05, 0.132)

  // Layered traveler mantle / shoulder capelet
  const mantlePts = [
    new T.Vector2(0.078, 0.52),
    new T.Vector2(0.185, 0.48),
    new T.Vector2(0.228, 0.38),
    new T.Vector2(0.242, 0.27),
  ]
  const mantle = addMesh(torso, new T.LatheGeometry(mantlePts, 24), cloakMat, geometries, 0, 0, 0)
  mantle.scale.set(1.05, 1, 0.9)
  // Capelet trim & collar clasp
  const collarTrim = addMesh(torso, new T.TorusGeometry(0.238, 0.011, 8, 28), trimMat, geometries, 0, 0.272, 0)
  collarTrim.rotation.x = Math.PI / 2
  collarTrim.scale.set(1.05, 0.9, 1)
  addMesh(torso, new T.SphereGeometry(0.026, 12, 10), trimMat, geometries, 0, 0.47, 0.142)

  // Flowing back cloak panel (hinged for walking sway)
  const cloakBack = new T.Group()
  cloakBack.position.set(0, 0.47, -0.1)
  torso.add(cloakBack)
  const cloakPanel = addMesh(
    cloakBack,
    new T.CylinderGeometry(0.14, 0.25, 0.72, 14, 1, true, Math.PI * 0.62, Math.PI * 0.76),
    cloakMat,
    geometries,
    0,
    -0.36,
    0.04,
  )
  cloakPanel.rotation.x = 0.06

  // Scarf accent for Anh Sơn
  if (pal.hatKind === 'scarf') {
    const scarf = addMesh(torso, new T.TorusGeometry(0.115, 0.036, 10, 20), hatMat, geometries, 0, 0.505, 0.01)
    scarf.rotation.x = Math.PI / 2
    const tail = addMesh(torso, new T.BoxGeometry(0.065, 0.22, 0.022), hatMat, geometries, 0.065, 0.38, 0.14)
    tail.rotation.z = -0.14
  }

  // --- Articulated Arms (shoulder pivots at y = 0.44) ---
  const buildArm = (side: number) => {
    const arm = new T.Group()
    arm.position.set(side * 0.215, 0.44, 0)
    torso.add(arm)
    // Shoulder puff
    addMesh(arm, new T.SphereGeometry(0.056, 12, 10), cloakMat, geometries, 0, -0.02, 0)
    // Upper sleeve
    addMesh(arm, new T.CylinderGeometry(0.048, 0.044, 0.2, 12), tunicMat, geometries, 0, -0.12, 0)
    // Forearm sleeve
    addMesh(arm, new T.CylinderGeometry(0.044, 0.038, 0.19, 12), tunicMat, geometries, 0, -0.29, 0.02).rotation.x = -0.16
    // Sleeve cuff trim
    const cuff = addMesh(arm, new T.TorusGeometry(0.04, 0.01, 8, 16), trimMat, geometries, 0, -0.37, 0.035)
    cuff.rotation.x = Math.PI / 2 - 0.16
    // Warm stylized hand
    const hand = addMesh(arm, new T.SphereGeometry(0.04, 12, 10), skinMat, geometries, 0, -0.415, 0.044)
    hand.scale.set(0.92, 1.06, 0.92)
    return arm
  }
  const leftArm = buildArm(-1)
  const rightArm = buildArm(1)

  // --- Hand Bouquet Slot (cradled warmly in front of chest when delivered) ---
  const handSlot = new T.Group()
  handSlot.position.set(0, 0.15, 0.31)
  handSlot.rotation.set(0.22, 0, 0)
  handSlot.scale.setScalar(0.42)
  handSlot.visible = false
  torso.add(handSlot)

  // --- Sculpted Head (neck pivot at y = 0.54) ---
  const head = new T.Group()
  head.position.set(0, 0.54, 0)
  torso.add(head)

  // Neck
  addMesh(head, new T.CylinderGeometry(0.046, 0.052, 0.09, 12), skinMat, geometries, 0, 0.03, 0)

  // Stylized warm head
  const cranium = addMesh(head, new T.SphereGeometry(0.142, 22, 18), skinMat, geometries, 0, 0.175, 0)
  cranium.scale.set(0.97, 1.04, 0.98)

  // Ears
  for (const s of [-1, 1]) {
    const ear = addMesh(head, new T.SphereGeometry(0.028, 10, 8), skinMat, geometries, s * 0.132, 0.165, -0.008)
    ear.scale.set(0.65, 1.0, 0.85)
  }

  // Expressive eyes + luminous catchlights + gentle brows + rosy cheeks + warm smile
  for (const s of [-1, 1]) {
    const eye = addMesh(head, new T.SphereGeometry(0.02, 12, 10), eyeMat, geometries, s * 0.052, 0.178, 0.124)
    eye.scale.set(0.92, 1.12, 0.65)
    addMesh(head, new T.SphereGeometry(0.0068, 8, 8), catchlightMat, geometries, s * 0.046, 0.186, 0.138)

    // Soft brow
    const brow = addMesh(head, new T.BoxGeometry(0.036, 0.007, 0.008), inkMat, geometries, s * 0.052, 0.214, 0.126)
    brow.rotation.z = -s * 0.11

    // Rosy watercolor cheek
    const cheek = addMesh(head, new T.SphereGeometry(0.022, 10, 8), blushMat, geometries, s * 0.078, 0.146, 0.116)
    cheek.scale.set(1.15, 0.68, 0.42)
  }

  // Delicate nose
  const nose = addMesh(head, new T.SphereGeometry(0.013, 10, 8), skinMat, geometries, 0, 0.156, 0.138)
  nose.scale.set(0.85, 0.95, 1.05)

  // Warm gentle smile arc
  const smile = addMesh(head, new T.TorusGeometry(0.024, 0.0045, 6, 14, Math.PI * 0.8), inkMat, geometries, 0, 0.132, 0.126)
  smile.rotation.z = Math.PI * 1.1
  smile.rotation.x = 0.25

  // Optional gentle mustache (Bác Tư)
  if (pal.mustache) {
    for (const s of [-1, 1]) {
      const stache = addMesh(head, new T.SphereGeometry(0.024, 10, 8), hairMat, geometries, s * 0.026, 0.136, 0.134)
      stache.scale.set(1.4, 0.55, 0.65)
      stache.rotation.z = -s * 0.22
    }
  }

  // --- Hair Sculpting ---
  const hairCap = addMesh(
    head,
    new T.SphereGeometry(0.15, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
    geometries,
    0,
    0.182,
    -0.01,
  )
  hairCap.scale.set(1.0, 1.04, 1.02)
  hairCap.rotation.x = -0.84

  // Front framing bangs
  for (let i = -2; i <= 2; i++) {
    const bang = addMesh(
      head,
      new T.ConeGeometry(0.032, 0.088, 8),
      hairMat,
      geometries,
      i * 0.036,
      0.236 - Math.abs(i) * 0.01,
      0.115 - Math.abs(i) * 0.014,
    )
    bang.rotation.x = Math.PI + 0.18
    bang.rotation.z = -i * 0.14
  }

  // Hair variations
  if (pal.hairKind === 'bun') {
    addMesh(head, new T.SphereGeometry(0.068, 14, 12), hairMat, geometries, 0, 0.22, -0.155)
    const tie = addMesh(head, new T.TorusGeometry(0.056, 0.012, 8, 16), bandMat, geometries, 0, 0.22, -0.135)
    tie.rotation.y = Math.PI / 2
  } else if (pal.hairKind === 'long' || pal.hairKind === 'silver') {
    const backHair = addMesh(head, new T.CylinderGeometry(0.125, 0.145, 0.34, 16), hairMat, geometries, 0, 0.02, -0.055)
    backHair.scale.set(1.02, 1, 0.66)
    for (const s of [-1, 1]) {
      const sideLock = addMesh(head, new T.CylinderGeometry(0.028, 0.018, 0.24, 10), hairMat, geometries, s * 0.115, 0.07, 0.04)
      sideLock.rotation.z = s * 0.08
    }
  } else if (pal.hairKind === 'braids') {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        addMesh(
          head,
          new T.SphereGeometry(0.032 - k * 0.003, 10, 8),
          hairMat,
          geometries,
          s * (0.115 + k * 0.008),
          0.11 - k * 0.052,
          0.025 + k * 0.01,
        )
      }
      addMesh(head, new T.SphereGeometry(0.018, 8, 8), bandMat, geometries, s * 0.138, -0.075, 0.055)
    }
  } else if (pal.hairKind === 'tousled') {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2
      const tuft = addMesh(
        head,
        new T.ConeGeometry(0.042, 0.085, 8),
        hairMat,
        geometries,
        Math.cos(ang) * 0.09,
        0.295,
        Math.sin(ang) * 0.09 - 0.01,
      )
      tuft.rotation.z = -Math.cos(ang) * 0.45
      tuft.rotation.x = Math.sin(ang) * 0.45
    }
  }

  // --- Archetype Headwear ---
  if (pal.hatKind === 'straw') {
    const brim = addMesh(head, new T.CylinderGeometry(0.285, 0.305, 0.022, 26), hatMat, geometries, 0, 0.285, -0.01)
    brim.rotation.x = -0.1
    const crown = addMesh(head, new T.CylinderGeometry(0.125, 0.148, 0.11, 20), hatMat, geometries, 0, 0.34, -0.015)
    crown.rotation.x = -0.1
    const ribbon = addMesh(head, new T.TorusGeometry(0.142, 0.014, 8, 24), bandMat, geometries, 0, 0.3, -0.012)
    ribbon.rotation.x = Math.PI / 2 - 0.1
  } else if (pal.hatKind === 'cap') {
    const crown = addMesh(head, new T.SphereGeometry(0.16, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hatMat, geometries, 0, 0.23, -0.005)
    crown.scale.set(1.04, 0.68, 1.12)
    const visor = addMesh(head, new T.CylinderGeometry(0.11, 0.12, 0.016, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9), bandMat, geometries, 0, 0.245, 0.105)
    visor.rotation.x = 0.16
  } else if (pal.hatKind === 'hairpin') {
    const pin = addMesh(head, new T.CylinderGeometry(0.007, 0.005, 0.22, 8), hatMat, geometries, 0.06, 0.28, -0.04)
    pin.rotation.z = -0.78
    addMesh(head, new T.SphereGeometry(0.022, 10, 8), bandMat, geometries, 0.135, 0.345, -0.04)
  } else if (pal.hatKind === 'hood') {
    const hood = addMesh(
      head,
      new T.SphereGeometry(0.175, 20, 16, -Math.PI * 0.35, Math.PI * 1.7, 0, Math.PI * 0.72),
      hatMat,
      geometries,
      0,
      0.195,
      -0.022,
    )
    hood.rotation.y = Math.PI
    const trim = addMesh(head, new T.TorusGeometry(0.166, 0.011, 8, 24), bandMat, geometries, 0, 0.2, 0.03)
    trim.scale.set(0.95, 1.05, 1)
  } else if (pal.hatKind === 'wizard') {
    const brim = addMesh(head, new T.CylinderGeometry(0.31, 0.33, 0.02, 28), hatMat, geometries, 0, 0.285, -0.015)
    brim.rotation.x = -0.12
    const rimGold = addMesh(head, new T.TorusGeometry(0.32, 0.009, 8, 32), bandMat, geometries, 0, 0.285, -0.015)
    rimGold.rotation.x = Math.PI / 2 - 0.12
    const cone = addMesh(head, new T.ConeGeometry(0.145, 0.36, 20), hatMat, geometries, 0, 0.455, -0.042)
    cone.rotation.x = -0.24
    const tip = addMesh(head, new T.ConeGeometry(0.046, 0.14, 12), hatMat, geometries, 0, 0.62, -0.105)
    tip.rotation.x = -0.62
    const hatBand = addMesh(head, new T.TorusGeometry(0.14, 0.016, 8, 24), bandMat, geometries, 0, 0.315, -0.02)
    hatBand.rotation.x = Math.PI / 2 - 0.12
    addMesh(head, new T.BoxGeometry(0.042, 0.036, 0.02), trimMat, geometries, 0, 0.32, 0.122)
  }

  // --- Floating Golden-Cream Circular Flower-Seal Crest (above head in WAITING state) ---
  const crest = new T.Group()
  crest.position.set(0, 2.04, 0)
  crest.visible = false
  root.add(crest)

  const crestGoldMat = makeMat('#f5d77f', {
    roughness: 0.28,
    metalness: 0.45,
    emissive: '#ffd978',
    emissiveIntensity: 0.55,
  }, materials)
  const crestCreamMat = makeMat('#fff7e2', {
    roughness: 0.35,
    emissive: '#ffefc2',
    emissiveIntensity: 0.42,
    side: T.DoubleSide,
  }, materials)

  const crestRing = addMesh(crest, new T.TorusGeometry(0.155, 0.014, 10, 32), crestGoldMat, geometries, 0, 0, 0)
  crestRing.castShadow = false
  crestRing.receiveShadow = false

  const innerRing = addMesh(crest, new T.TorusGeometry(0.112, 0.007, 8, 28), crestCreamMat, geometries, 0, 0, 0)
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
  const crestOrb = addMesh(crest, new T.SphereGeometry(0.026, 10, 8), crestGoldMat, geometries, 0, 0, 0)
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
    materials,
    geometries,
  }
}

export function walkPose(rig: VisitorRig, phase: number, carrying = false) {
  const stride = Math.sin(phase)
  rig.leftLeg.rotation.x = stride * 0.48
  rig.rightLeg.rotation.x = -stride * 0.48
  rig.body.position.y = Math.abs(Math.cos(phase)) * 0.032
  rig.torso.rotation.z = stride * 0.035
  rig.cloakBack.rotation.x = 0.14 + Math.abs(stride) * 0.18
  rig.head.rotation.x = 0.02
  rig.head.rotation.y = Math.sin(phase * 0.5) * 0.05
  if (carrying) {
    rig.leftArm.rotation.set(-0.82, 0.18, 0.28)
    rig.rightArm.rotation.set(-0.82, -0.18, -0.28)
  } else {
    rig.leftArm.rotation.set(-stride * 0.4, 0, 0.07)
    rig.rightArm.rotation.set(stride * 0.4, 0, -0.07)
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

  const startZ = rotunda.portalZ - 0.15
  const stopZ = rotunda.customerZ
  const exitZ = rotunda.portalZ - 0.05
  const hitPos = new T.Vector3()

  function spawnVisitor(orderIndex: number) {
    if (rig) disposeRig(rig)
    currentOrderIndex = orderIndex
    rig = buildVisitorRig(orderIndex)
    group.add(rig.root)
    rig.root.position.set(0, 0, startZ)
    rig.root.rotation.set(0, Math.PI, 0)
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
    if (!rig) spawnVisitor(currentOrderIndex)
    if (!rig) return

    rig.root.visible = true
    rig.root.position.set(0, 0, stopZ)
    rig.root.rotation.set(0, Math.PI, 0)
    applyFade(rig, 1)
    rig.crest.visible = false

    fill(rig.handSlot, deliveredBouquet, 1)
    rig.handSlot.visible = true
    holdingBouquet = true
    portalExitPulsed = false
    state = 'BOWING'
    stateTime = 0
  }

  function applyPose(t: number, dt: number, moving: boolean, speedFactor: number) {
    if (!rig) return

    if (moving) {
      walkPhase += dt * 7.2 * speedFactor
      walkPose(rig, walkPhase, holdingBouquet)
      return
    }

    // Idle / breathing / waiting / admiring / bowing poses
    const lerpK = 1 - Math.exp(-dt * 10)
    rig.leftLeg.rotation.x = T.MathUtils.lerp(rig.leftLeg.rotation.x, 0, lerpK)
    rig.rightLeg.rotation.x = T.MathUtils.lerp(rig.rightLeg.rotation.x, 0, lerpK)
    rig.body.position.y = T.MathUtils.lerp(rig.body.position.y, Math.sin(t * 2.1) * 0.008, lerpK)
    rig.cloakBack.rotation.x = T.MathUtils.lerp(rig.cloakBack.rotation.x, 0.04 + Math.sin(t * 1.4) * 0.025, lerpK)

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
      rig.leftArm.rotation.set(-0.12, 0, 0.09)
      rig.rightArm.rotation.set(-0.12, 0, -0.09)
    }
  }

  function update(t: number, dtRaw: number) {
    const dt = Math.min(Math.max(dtRaw, 0), 0.05)
    stateTime += dt

    if (state === 'PAUSING') {
      if (stateTime >= 1.2) {
        spawnVisitor(pendingOrderIndex)
      }
      return
    }

    if (!rig) return

    if (state === 'ENTERING') {
      const fadeAlpha = Math.min(1, stateTime / 0.45)
      applyFade(rig, fadeAlpha)

      const remaining = rig.root.position.z - stopZ
      const speed = remaining < 0.75 ? T.MathUtils.lerp(0.65, 1.85, remaining / 0.75) : 1.85
      rig.root.position.z = Math.max(stopZ, rig.root.position.z - speed * dt)
      rig.root.rotation.y = Math.PI
      applyPose(t, dt, true, speed / 1.85)

      if (rig.root.position.z <= stopZ + 0.002) {
        rig.root.position.z = stopZ
        applyFade(rig, 1)
        state = accepted ? 'ADMIRING' : 'WAITING'
        stateTime = 0
      }
    } else if (state === 'WAITING' || state === 'ADMIRING') {
      rig.root.position.z = stopZ
      rig.root.rotation.y = Math.PI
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
      rig.root.rotation.y = Math.PI * (1 - ease)
      applyPose(t, dt, false, 0)
      if (p >= 1) {
        rig.root.rotation.y = 0
        state = 'DEPARTING'
        stateTime = 0
      }
    } else if (state === 'DEPARTING') {
      const speed = 1.85
      rig.root.position.z = Math.min(exitZ, rig.root.position.z + speed * dt)
      rig.root.rotation.y = 0
      applyPose(t, dt, true, 1)

      const fadeStartZ = exitZ - 0.82
      if (rig.root.position.z >= fadeStartZ) {
        if (!portalExitPulsed) {
          portalExitPulsed = true
          portal.pulse(1.0)
        }
        const fade = 1 - (rig.root.position.z - fadeStartZ) / (exitZ - fadeStartZ)
        applyFade(rig, fade)
      }

      if (rig.root.position.z >= exitZ - 0.002) {
        rig.root.visible = false
        release(rig.handSlot)
        rig.handSlot.visible = false
        holdingBouquet = false
        state = 'PAUSING'
        stateTime = 0
      }
    }
  }

  function setVisible(visible: boolean) {
    systemVisible = visible
    group.visible = visible
  }

  function getHitCenter(): T.Vector3 | null {
    if (!systemVisible || !rig || (state !== 'WAITING' && state !== 'ADMIRING')) return null
    return hitPos.set(rig.root.position.x, 1.02, rig.root.position.z)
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
