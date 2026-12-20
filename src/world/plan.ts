import { flowers } from '../flowers/profiles'
export const quarters = ['Vườn hương', 'Vườn nắng', 'Vườn gió', 'Vườn nhiệt đới']
const smooth = (t: number) => t * t * (3 - 2 * t)

export const rotunda = {
  cx: 0,
  cz: 3.82,
  innerR: 4.55,
  outerR: 4.95,
  customerZ: 3.46,
}

// Rotating the shop by half a turn around its centre is its own inverse.
export const shopZ = (z: number) => 2 * rotunda.cz - z

// North entrance, beyond the last row of harvestable flowers.
export const gate = { x: 3, z: -39 }

export const outdoorBench = {
  x: 6.2,
  z: -1.2,
  w: 2.6,
  d: 1.05,
  tableY: 1.04,
  r: 1.35,
  chairOffset: { x: -1.05, z: 0.72 },
}

export function inRotunda(x: number, z: number): boolean {
  return Math.hypot(x - rotunda.cx, z - rotunda.cz) < rotunda.innerR + 0.12
}

export function ground(x: number, z: number) {
  const rd = Math.hypot(x - rotunda.cx, z - rotunda.cz)
  const rotundaFade = smooth(Math.min(1, Math.max(0, (rd - 6.0) / 4.2)))
  const wellFade = smooth(Math.min(1, Math.max(0, (Math.hypot(x - wellX, z - wellZ) - 3.2) / 3.6)))
  const benchFade = smooth(
    Math.min(1, Math.max(0, (Math.hypot(x - outdoorBench.x, z - outdoorBench.z) - 2.65) / 3.0)),
  )
  const flatMask = rotundaFade * wellFade * benchFade
  const ripple = 0.28 * Math.sin(0.24 * x + 0.14 * z) + 0.22 * Math.cos(0.32 * z - 0.21 * x)
  const dist = Math.min(Math.hypot(x, z + 7), 55)
  const hillRise = smooth(Math.min(1, Math.max(0, (dist - 15) / 28)))
  const hills =
    hillRise *
    (2.6 +
      1.35 * Math.sin(x * 0.13 + z * 0.11) +
      0.95 * Math.cos(0.19 * x - 0.14 * z) +
      0.45 * Math.sin(x * 0.07 - z * 0.09 + 1.2))
  const height = flatMask * (ripple + hills)
  if (z > gate.z + 4.7) return height
  const apron = smooth(Math.min(1, Math.max(0, (Math.hypot(x - gate.x, z - gate.z) - 1.7) / 3)))
  return 2.4 + (height - 2.4) * apron
}
export const limits = { width: 44, depth: 46 }
export const wellX = -6.65, wellZ = -6.32

export const treeSpots: Array<{
  x: number
  z: number
  kind: 'banyan' | 'flamboyant'
  scale: number
  r: number
}> = [
  { x: -12.6, z: 2.0, kind: 'banyan', scale: 1.18, r: 0.95 },
  { x: 11.94, z: 5.4, kind: 'flamboyant', scale: 1.08, r: 0.62 },
  { x: 15.8, z: -3.2, kind: 'banyan', scale: 1.12, r: 0.9 },
  { x: -16.2, z: -6.8, kind: 'flamboyant', scale: 1.12, r: 0.65 },
  { x: 16.8, z: -15.2, kind: 'flamboyant', scale: 1.15, r: 0.68 },
  { x: -15.8, z: -19.5, kind: 'banyan', scale: 1.22, r: 0.98 },
  { x: -5.2, z: 17.5, kind: 'flamboyant', scale: 1.06, r: 0.6 },
  { x: 11.2, z: 13.8, kind: 'banyan', scale: 1.14, r: 0.92 },
  { x: -1.8, z: -31.5, kind: 'banyan', scale: 1.28, r: 1.05 },
  { x: 10.5, z: -29.5, kind: 'flamboyant', scale: 1.1, r: 0.64 },
]

export const treeAt = (x: number, z: number) =>
  treeSpots.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + 0.35) ** 2)

// The larger stones occupy gaps between walking and book destinations.
export const stones = [
  [-4.35, -13.49, 0.85],
  [8.68, -19.28, 0.86],
  [14.66, -8, 1.07],
  [-14.45, -23, 1.29],
  [0.8, -30, 1.23],
  [-9, -3, 0.87],
  [6, -32, 1.45],
  [-20, -16, 1.74],
  [21, -19, 1.47],
  [-10.5, 6.2, 1.15],
  [10.8, 1.2, 1.05],
  [-8.8, 12.2, 1.28],
  [6.8, 14.8, 1.32],
  [-12.5, -31.0, 1.55],
  [22.5, -5.5, 1.62],
]
// Store the same footprints for generated stones, walking and planting.
// Limit each mesh to its assigned radius, leaving all journal destinations free.
export const stoneDiscs = stones.map(([x, z, r]) => ({ x, z, r: r * 1.15 }))
export const rockAt = (x: number, z: number, margin = 0.178) =>
  stoneDiscs.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + margin) ** 2)

export const door = { x: 0.88, z: 7.82, angle: 1.62, width: 0.84 }
export const trusses = [1.25, 2.85, 4.45, 6.05]
export const tieBase = 3.55

export const plinths = [0.68, 0.889, 0.723].map((h, i) => ({
  x: 3.46,
  z: 1.05 + i * 1.03,
  w: 0.728,
  d: 0.78,
  h,
}))
export const rearPots = [-3.44, -2.01, -0.68, 3.39]

export const ruins: Array<{
  x: number
  z: number
  rot: number
  kind: 'arch' | 'brokenArch' | 'waystone'
}> = [
  { x: -23.5, z: -26.5, rot: 0.52, kind: 'arch' },
  { x: 24.5, z: -23.5, rot: -0.68, kind: 'brokenArch' },
  { x: -16.5, z: 16.5, rot: 0.92, kind: 'waystone' },
]

export const toolsOrigin = { x: wellX + 1.32, z: wellZ + 1.87 }
const cabinetAngle = Math.PI * 2 / 3
export const wrappingCabinet = {
  x: rotunda.cx + 3.95 * Math.sin(cabinetAngle),
  z: rotunda.cz + 3.95 * Math.cos(cabinetAngle),
  yaw: cabinetAngle + Math.PI,
  width: 2.08,
  depth: 0.64,
}
// Locations in the unrotated shop model. The same footprints drive walking.
export const flowerStands = [310, 47, -21, 21].map((angle, index) => {
  const a = angle * Math.PI / 180
  const outside = index >= 2
  const radius = outside ? 5.46 : 3.88
  return {
    x: radius * Math.sin(a), z: rotunda.cz + radius * Math.cos(a),
    yaw: a + (outside ? 0 : Math.PI), outside, width: 1.55, depth: 0.86,
  }
})
export const troughPose = { x: wellX + 1.46, z: wellZ + 0.62, yaw: -0.44 }
function rect(x: number, z: number, w: number, d: number, yaw = 0) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return (px: number, pz: number, m: number) => {
    const dx = px - x,
      dz = pz - z
    const u = Math.abs(c * dx - s * dz) - w * 0.5
    const v = Math.abs(s * dx + c * dz) - d * 0.5
    return u < m && v < m && Math.max(0, u) ** 2 + Math.max(0, v) ** 2 < m * m
  }
}
function disc(x: number, z: number, r: number) {
  return (px: number, pz: number, m: number) => (px - x) ** 2 + (pz - z) ** 2 < (r + m) ** 2
}
const shopFixtures = [
  ...flowerStands.map(s => rect(s.x, s.z, s.width, s.depth, s.yaw)),
  // Outer west stone chimney on the circular rotunda exterior
  rect(-5.05, 4.35, 0.96, 1.56),
  rect(wrappingCabinet.x, wrappingCabinet.z, wrappingCabinet.width, wrappingCabinet.depth, wrappingCabinet.yaw),
  // West curved display shelf arc inside the circular rotunda
  rect(-3.15, 2.05, 1.55, 0.72, 0.58),
  rect(-3.72, 3.22, 1.22, 0.68, 1.18),
  // South-west curved panoramic bay windowsill (x < -0.2, z ~ 0.3..1.0)
  rect(-1.15, 0.42, 1.85, 0.62, -0.24),
  rect(-2.32, 0.92, 1.35, 0.58, -0.52),
  // Curved crescent florist counter centered around (0, 2.23) — stops north walk at z ~ 3.31
  rect(0, 2.38, 2.1, 1.34),
  rect(-1.18, 2.08, 0.92, 1.04, -0.34),
  rect(1.18, 2.08, 0.92, 1.04, 0.34),
]
const obstacles = [
  rect(outdoorBench.x, outdoorBench.z, outdoorBench.w + 0.1, outdoorBench.d + 0.1),
  disc(outdoorBench.x + outdoorBench.chairOffset.x, outdoorBench.z + outdoorBench.chairOffset.z, 0.34),
  rect(toolsOrigin.x + 0.14, toolsOrigin.z + 0.28, 1.21, 0.727),
  rect(toolsOrigin.x - 0.681, toolsOrigin.z + 0.202, 0.324, 0.242),
  rect(troughPose.x, troughPose.z, 0.76, 0.47, troughPose.yaw),
]
for (const { x, z, rot, kind } of ruins) {
  const add = (u: number, v: number, w: number, d: number, yaw = 0) =>
    obstacles.push(
      rect(
        x + Math.cos(rot) * u + Math.sin(rot) * v,
        z - Math.sin(rot) * u + Math.cos(rot) * v,
        w,
        d,
        rot + yaw,
      ),
    )
  if (kind === 'waystone') {
    add(0, 0, 1, 0.8)
    add(0.84, 0.26, 0.59, 0.46, -0.42)
  } else {
    for (const s of [-1, 1]) add(s * 1.32, 0, 0.91, 0.94)
    if (kind === 'brokenArch') add(1.68, 0.78, 1.31, 0.726, 0.58)
  }
}
const gateFootprint = rect(gate.x, gate.z, 2.8, 0.78)
export function solidAt(x: number, z: number, margin = 0.229) {
  if (gateFootprint(x, z, margin)) return true
  if (rockAt(x, z, margin) || treeAt(x, z) || (x - wellX) ** 2 + (z - wellZ) ** 2 < (1.155 + margin) ** 2)
    return true
  if (Math.abs(x) > 27 || z < -29 || z > 19) return false
  if (Math.hypot(x, z - rotunda.cz) < 7 && shopFixtures.some(test => test(-x, shopZ(z), margin))) return true
  return obstacles.some((test) => test(x, z, margin))
}

function hash01(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return s - Math.floor(s)
}

function isMeadowSpotClear(
  x: number,
  z: number,
  avoid?: Array<{ x: number; z: number }>,
  minGap = 2.1,
) {
  // Keep well inside the 44m walkable world boundary (centered at (0, -10))
  if (x * x + (z + 10) ** 2 >= 39.5 * 39.5 || x * x + (z + 10 + 1.42) ** 2 >= 39.5 * 39.5)
    return false
  // Outside Circular Rotunda & exterior wall perimeter (both plant & player view spot)
  if (
    Math.hypot(x - rotunda.cx, z - rotunda.cz) <= rotunda.outerR + 1.85 ||
    Math.hypot(x - rotunda.cx, z + 1.42 - rotunda.cz) <= rotunda.outerR + 0.85
  )
    return false
  // Outside Outdoor Bench patio & chair
  if (
    Math.hypot((x - outdoorBench.x) / 2.7, (z - outdoorBench.z) / 2.2) <= 1.0 ||
    Math.hypot((x - outdoorBench.x) / 2.35, (z + 1.42 - outdoorBench.z) / 1.75) <= 1.0
  )
    return false
  // Outside Well, tools, and front/back pathways
  if (
    Math.hypot(x - wellX, z - wellZ) <= 2.8 ||
    (x > -1.5 && x < 3 && z > -8 && z < -2) ||
    (x > wellX && x < 0 && Math.abs(z - wellZ) < 1.2) ||
    Math.hypot(x - toolsOrigin.x, z - toolsOrigin.z) <= 2.2 ||
    (Math.abs(x) < 1.6 && z >= 7.5 && z <= 11.8) ||
    (x > 0.6 && x < 2.6 && z >= -2.6 && z <= 0.4)
  )
    return false
  // Clear of stoneDiscs, treeSpots, ruins, and solidAt at both plant & view spot
  if (
    solidAt(x, z, 0.72) ||
    solidAt(x, z + 1.42, 0.42) ||
    treeSpots.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 1.45) ||
    stoneDiscs.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.35)
  )
    return false
  if (avoid && avoid.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < minGap * minGap)) return false
  return true
}

export function randomMeadowSpot(
  seed: number,
  avoid?: Array<{ x: number; z: number }>,
  minGap = 2.1,
): { x: number; z: number } {
  const golden = 2.399963229728653
  for (let attempt = 0; attempt < 260; attempt++) {
    const k = seed * 17.31 + attempt * 1.6180339
    const u = hash01(k + 0.13)
    const v = hash01(k * 1.97 + 4.71)
    const angle = (seed * golden + attempt * golden + (v - 0.5) * 0.9) % (Math.PI * 2)
    // Area-balanced radial distribution across [6.2, 31.5] around (0, -6)
    const r = Math.sqrt(6.2 * 6.2 + u * (31.5 * 31.5 - 6.2 * 6.2))
    const x = Math.cos(angle) * r
    const z = -6 + Math.sin(angle) * r
    if (isMeadowSpotClear(x, z, avoid, minGap)) return { x, z }
  }
  // Relaxed fallback with smaller gap if crowded
  for (let attempt = 0; attempt < 180; attempt++) {
    const k = seed * 29.17 + attempt * 2.71828
    const u = hash01(k + 7.3)
    const angle = hash01(k + 13.7) * Math.PI * 2
    const r = 7.2 + u * 23.0
    const x = Math.cos(angle) * r
    const z = -6 + Math.sin(angle) * r
    if (isMeadowSpotClear(x, z, avoid, Math.max(1.2, minGap * 0.6))) return { x, z }
  }
  return { x: -8.5, z: -12.5 }
}

function speciesHeight(f: (typeof flowers)[number], i: number) {
  const h =
    f.role === 'line'
      ? 1.19
      : f.id === 'sun'
        ? 1.58
        : f.role === 'foliage'
          ? 1.02
          : 0.86 + 0.27 * (0.5 + 0.5 * Math.sin(71 * i + 1))
  return h * 0.73
}

const placedPlots: Array<{ x: number; z: number; h: number; section: number; id: string }> = []
for (let i = 0; i < flowers.length; i++) {
  const f = flowers[i]
  const section = Math.floor(i / 20)
  // Seeded organic 360° scatter across the entire meadow (front, sides, back, hills)
  const pt = randomMeadowSpot(101 + i * 3.17, placedPlots, 2.45)
  placedPlots.push({
    x: +pt.x.toFixed(3),
    z: +pt.z.toFixed(3),
    h: speciesHeight(f, i),
    section,
    id: f.id,
  })
}
export const plots = placedPlots
export const locate = (id: string) => plots.find((p) => p.id === id)!

const wildOccupied: Array<{ x: number; z: number }> = plots.map((p) => ({ x: p.x, z: p.z }))
export const initialWildSpots: Array<{ x: number; z: number; id: string; h: number }> = []
for (let i = 0; i < 52; i++) {
  const idx = (i * 19 + 7) % flowers.length
  const f = flowers[idx]
  const pt = randomMeadowSpot(900 + i * 5.43, wildOccupied, 2.15)
  wildOccupied.push(pt)
  initialWildSpots.push({
    x: +pt.x.toFixed(3),
    z: +pt.z.toFixed(3),
    id: f.id,
    h: speciesHeight(f, idx),
  })
}
