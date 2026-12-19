import { ground, solidAt } from '../world/plan'
import * as T from 'three'
import { V, PI, TAU, cached, obj, bar, group, up } from '../world/shapes'
import { shadeFolds } from './occlusion'
import { sculpt } from './forms'
import { species, upright } from './catalog'
import { fieldAxis, fieldStem, stemGeometry } from './stems'
import { studyFoliage, studyPose, studySpecies } from './study'
import { botanic, stemMaterial, wind, flowerLight, studyMaterial, fieldLeaves } from './shader'

export { botanic, stemMaterial, wind, flowerLight }

const { sin, cos, abs, pow, sqrt, exp, min, max, round, floor, acos } = Math
const GOLDEN = 2.39996323
const C = (c: string) => new T.Color(c)
const clampOcc = (v: number) => T.MathUtils.clamp(v, 0, 0.85)
const smooth = T.MathUtils.smoothstep
const lerp = T.MathUtils.lerp

// Deterministic per-petal hash (0..1) and signed (-1..1) so no two petals are clones
function hash01(seed: number) {
  const x = sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - floor(x)
}
const hashS = (seed: number) => hash01(seed) * 2 - 1

// 3-octave non-periodic organic crepe wave seeded per petal
function crepeWave(u: number, t: number, seed: number) {
  const p1 = hash01(seed * 1.13 + 0.7) * TAU
  const p2 = hash01(seed * 2.41 + 3.1) * TAU
  const p3 = hash01(seed * 4.19 + 7.9) * TAU
  return (
    0.55 * sin(u * 2.73 + t * 2.17 + p1) +
    0.3 * sin(u * 5.81 - t * 3.43 + p2) +
    0.15 * cos(u * 10.37 + t * 5.19 + p3)
  )
}

// Smooth 3D rolled margin lip profile over the outer ~14% of t and lateral edges
function marginRollLip(u: number, t: number, sideRoll = 0.35) {
  const tipLip = smooth(t, 0.84, 1.0)
  const sideLip = smooth(abs(u), 0.78, 1.0) * smooth(t, 0.25, 0.92)
  const edgePhase = tipLip * PI * 0.85
  return {
    out: sin(edgePhase) * 0.72 + sideLip * sideRoll * 0.45,
    back: (1 - cos(edgePhase)) * 0.55 + sideLip * sideRoll * 0.25,
    mask: clamp01(tipLip + sideLip * sideRoll * 0.6),
  }
}

const foliage = ['#255b39', '#397c3e', '#6f9f3e', '#587f42'].map(C)
const mossDeep = C('#234f2c')
const mossMid = C('#3f7639')
const mossBright = C('#6a9e48')
const glaucousDeep = C('#38695c')
const glaucousLight = C('#8eb4a2')
const stemBaseCol = C('#36612e')
const stemTipCol = C('#649449')
const dewBase = C('#e6f5ff')
const dewHighlight = C('#ffffff')

export type PatchVertex =
  | [T.Vector3, T.Color]
  | [T.Vector3, T.Color, number]
  | [T.Vector3, T.Color, number, number]

export class Petals {
  p: number[] = []
  c: number[] = []
  uv: number[] = []
  m: number[] = []
  brush: number[] = []
  private patchIndex = 0
  i: number[] = []
  kind = 0
  occlusion = 0.18

  patch(cols: number, rows: number, fn: (u: number, t: number) => PatchVertex) {
    const cs = max(1, round(cols)),
      rs = max(1, round(rows))
    const n = this.p.length / 3
    // One byte per vertex, constant over a patch regardless of tessellation.
    const brush = (++this.patchIndex * 157) & 255
    for (let j = 0; j <= rs; j++) {
      const t = j / rs
      for (let i = 0; i <= cs; i++) {
        const u = (2 * i) / cs - 1
        const [v, c, occ, k] = fn(u, t)
        this.p.push(
          Number.isFinite(v.x) ? v.x : 0,
          Number.isFinite(v.y) ? v.y : 0,
          Number.isFinite(v.z) ? v.z : 0,
        )
        this.c.push(
          Number.isFinite(c.r) ? c.r : 0.5,
          Number.isFinite(c.g) ? c.g : 0.5,
          Number.isFinite(c.b) ? c.b : 0.5,
        )
        this.uv.push(i / cs, t)
        this.brush.push(brush)
        this.m.push(k ?? this.kind, clampOcc(occ ?? this.occlusion * (1 - 0.65 * t)))
        if (j && i) {
          const d = n + j * (cs + 1) + i,
            b = d - cs - 1
          this.i.push(b - 1, b, d, b - 1, d, d - 1)
        }
      }
    }
  }

  bead(o: T.Vector3, r: number, h: number, c: T.Color, n = 6, kind = 3, occ = 0.12) {
    const cols = max(3, round(n)),
      rows = max(3, min(8, round(cols * 0.72)))
    const rad = max(1e-4, r),
      hh = max(1e-4, h)
    this.patch(cols, rows, (u, t) => {
      const a = t * PI,
        sa = max(1e-4, sin(a)),
        ang = u * PI
      const shade = c.clone().multiplyScalar(0.74 + 0.34 * t)
      return [
        V(cos(ang) * sa * rad, -hh * cos(a), sin(ang) * sa * rad).add(o),
        shade,
        clampOcc(occ + 0.2 * (1 - t)),
        kind,
      ]
    })
  }

  build() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('aMeta', new T.Float32BufferAttribute(this.m, 2))
    g.setAttribute('aBrush', new T.Uint8BufferAttribute(this.brush, 1, true))
    g.setIndex(this.i)
    g.computeVertexNormals()
    sanitizeNormals(g)
    return g
  }
}

function sanitizeNormals(g: T.BufferGeometry) {
  const norm = g.attributes.normal
  if (!norm) return
  const arr = norm.array as Float32Array
  for (let k = 0; k < arr.length; k += 3) {
    const nx = arr[k],
      ny = arr[k + 1],
      nz = arr[k + 2]
    const lenSq = nx * nx + ny * ny + nz * nz
    if (!Number.isFinite(lenSq) || lenSq < 1e-10) {
      arr[k] = 0
      arr[k + 1] = 1
      arr[k + 2] = 0
    }
  }
  norm.needsUpdate = true
}

function framesAlong(curve: T.CatmullRomCurve3, steps: number) {
  const pts: T.Vector3[] = [],
    tangents: T.Vector3[] = [],
    normals: T.Vector3[] = [],
    binormals: T.Vector3[] = []
  let prevT = curve.getTangent(0).normalize()
  if (prevT.lengthSq() < 1e-8) prevT = V(0, 1, 0)
  const ref = abs(prevT.y) > 0.92 ? V(1, 0, 0) : V(0, 1, 0)
  const N = V().crossVectors(prevT, ref).normalize()
  const B = V().crossVectors(prevT, N).normalize()
  const q = new T.Quaternion()
  for (let j = 0; j <= steps; j++) {
    const t = j / steps
    const p = curve.getPoint(t)
    let curT = curve.getTangent(t).normalize()
    if (curT.lengthSq() < 1e-8) curT = prevT.clone()
    if (j > 0) {
      q.setFromUnitVectors(prevT, curT)
      N.applyQuaternion(q)
      N.addScaledVector(curT, -N.dot(curT))
      if (N.lengthSq() < 1e-8) N.set(1, 0, 0)
      else N.normalize()
      B.crossVectors(curT, N).normalize()
      prevT = curT
    }
    pts.push(p)
    tangents.push(curT.clone())
    normals.push(N.clone())
    binormals.push(B.clone())
  }
  return { pts, tangents, normals, binormals }
}

export function tubePatch(
  b: Petals,
  points: T.Vector3[],
  r0: number,
  r1: number,
  cols: number,
  rows: number,
  c0: T.Color,
  c1: T.Color,
  kind = 2,
  occ = 0.24,
) {
  const rs = max(1, round(rows)),
    cs = max(3, round(cols))
  const curve = new T.CatmullRomCurve3(points)
  const { pts, normals, binormals } = framesAlong(curve, rs)
  b.patch(cs, rs, (u, t) => {
    const idx = min(rs, max(0, round(t * rs)))
    const ang = u * PI
    const ca = cos(ang),
      sa = sin(ang)
    const r = max(2.5e-4, lerp(r0, r1, pow(t, 0.78)))
    const pos = pts[idx]
      .clone()
      .addScaledVector(normals[idx], ca * r)
      .addScaledVector(binormals[idx], sa * r)
    const normalY = ca * normals[idx].y + sa * binormals[idx].y
    const col = c0
      .clone()
      .lerp(c1, t)
      .multiplyScalar(0.84 + 0.16 * normalY)
    return [pos, col, clampOcc(occ * (1 - 0.45 * t)), kind]
  })
}

function placeDewdrop(b: Petals, surfacePos: T.Vector3, surfaceNormal: T.Vector3, r: number) {
  const nrm = surfaceNormal.clone()
  if (nrm.lengthSq() < 1e-8) nrm.set(0, 1, 0)
  else nrm.normalize()
  if (nrm.y < -0.15) nrm.negate()
  const rot = new T.Quaternion().setFromUnitVectors(up, nrm)
  const center = surfacePos.clone().addScaledVector(nrm, r * 0.42)
  b.patch(10, 5, (u, t) => {
    const a = t * PI,
      sa = max(1.5e-4, sin(a)),
      ang = u * PI
    const squash = cos(a) > 0 ? 0.52 : 0.88
    const local = V(cos(ang) * sa * r, -r * squash * cos(a), sin(ang) * sa * r)
      .applyQuaternion(rot)
      .add(center)
    const col = dewBase.clone().lerp(dewHighlight, 0.35 + 0.65 * t)
    return [local, col, 0.02, 4]
  })
}

interface LeafSpec {
  origin: T.Vector3
  angle: number
  length: number
  width: number
  lift: number
  arch?: number
  recurve?: number
  fold?: number
  twist?: number
  point?: number
  cordate?: number
  serrateAmp?: number
  serrateFreq?: number
  lobeAmp?: number
  lobeFreq?: number
  sheath?: number
  cBase: T.Color
  cTip: T.Color
  occ?: number
  cols?: number
  rows?: number
  rot?: T.Quaternion
  kind?: number
  waveAmp?: number
  waveSeed?: number
}

export function sculptLeafBlade(b: Petals, s: LeafSpec) {
  const cols = s.cols ?? 6,
    rows = s.rows ?? 10
  const arch = s.arch ?? 0.16,
    recurve = s.recurve ?? 0.08,
    fold = s.fold ?? 0.24,
    twist = s.twist ?? 0,
    point = s.point ?? 0.82,
    cordate = s.cordate ?? 0,
    serrateAmp = s.serrateAmp ?? 0,
    serrateFreq = s.serrateFreq ?? 9,
    lobeAmp = s.lobeAmp ?? 0,
    lobeFreq = s.lobeFreq ?? 4.5,
    sheath = s.sheath ?? 0,
    baseOcc = s.occ ?? 0.24,
    kind = s.kind ?? 1,
    waveAmp = s.waveAmp ?? 0,
    waveSeed = s.waveSeed ?? 0
  const ca = cos(s.angle),
    sa = sin(s.angle)
  b.patch(cols, rows, (u, t) => {
    const au = abs(u)
    let env = pow(max(0, sin(t * PI)), point)
    if (cordate > 0 && t < 0.24) {
      env = max(env, cordate * sin((t / 0.24) * PI * 0.65) * (0.45 + 0.55 * au))
    }
    if (serrateAmp > 0 && t > 0.12 && t < 0.96) {
      const saw = 1 - abs(((t * serrateFreq) % 1) * 2 - 1)
      env *= 1 + serrateAmp * (saw - 0.35) * smooth(au, 0.35, 1)
    }
    if (lobeAmp > 0 && t > 0.08 && t < 0.95) {
      env *= 1 + lobeAmp * sin(t * lobeFreq * PI) * smooth(au, 0.25, 1)
    }
    const halfW = max(3.5e-4 * s.width, s.width * env)
    const w = u * halfW
    let d = s.length * t
    if (cordate > 0 && t < 0.18) {
      d -= cordate * s.length * 0.13 * sin((PI * t) / 0.18) * au
    }
    // Pin the blade to its petiole. At the tip the fold must narrow with
    // the blade, otherwise the last row forms a thin vertical spike.
    const edge = min(1, env * 3.2)
    const sheathCup = sheath * (1 - smooth(t, 0, 0.38)) * u * u * s.width * 0.8 * edge
    const dihedral = fold * au * s.width * (0.3 + 0.7 * sin(t * PI)) * edge
    const tipDrop = recurve * pow(t, 2.35) * s.length
    const organicWave =
      waveAmp > 0
        ? waveAmp * s.width * crepeWave(u, t, waveSeed) * smooth(t, 0.12, 0.95) * (0.35 + 0.65 * au)
        : 0
    const y =
      s.lift * t +
      arch * sin(t * PI) * s.length -
      tipDrop +
      dihedral +
      sheathCup +
      twist * u * t * s.width * edge +
      organicWave
    // Only full leaf blades have a petiole frame or a wave seed. Keep
    // sepals and tiny bracts on their original socket.
    const drift =
      s.rot || waveSeed ? s.width * 0.16 * sin(s.angle * 7.3 + waveSeed) * sin(PI * t) : 0
    const local = V(d * ca - (w + drift) * sa, y, d * sa + (w + drift) * ca)
    if (s.rot) local.applyQuaternion(s.rot)
    local.add(s.origin)
    const midribBright = 1 - smooth(au, 0, 0.18)
    const col = s.cBase
      .clone()
      .lerp(s.cTip, clamp01(0.15 + 0.78 * t + 0.12 * au))
      .multiplyScalar(0.76 + 0.26 * t + 0.12 * midribBright)
    return [local, col, clampOcc(baseOcc * (1 - 0.58 * t) + 0.08 * (1 - au)), kind]
  })
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)

function buildReceptacle(
  b: Petals,
  socketY: number,
  topY: number,
  neckR: number,
  bellyR: number,
  rimR: number,
  lod: number,
  c0 = mossDeep,
  c1 = mossMid,
) {
  const cols = lod === 0 ? 12 : lod === 2 ? 6 : 8,
    rows = lod === 0 ? 5 : 3
  b.patch(cols, rows, (u, t) => {
    const ang = u * PI
    const swell = sin(t * PI * 0.82)
    const r = max(2e-4, lerp(neckR, rimR, t) + (bellyR - lerp(neckR, rimR, 0.5)) * swell * 0.85)
    const rib = 1 + 0.04 * cos(ang * 5)
    const y = lerp(socketY, topY, t)
    const col = c0
      .clone()
      .lerp(c1, t)
      .multiplyScalar(0.78 + 0.22 * t)
    return [V(cos(ang) * r * rib, y, sin(ang) * r * rib), col, clampOcc(0.46 - 0.18 * t), 1]
  })
}

function buildSepals(
  b: Petals,
  count: number,
  baseY: number,
  baseR: number,
  len: number,
  wid: number,
  lift: number,
  recurve: number,
  lod: number,
  phaseOffset = 0.3,
  serrate = 0,
  c0 = mossMid,
  c1 = mossBright,
) {
  const cols = lod === 0 ? 6 : 4,
    rows = lod === 0 ? 7 : 4
  for (let k = 0; k < count; k++) {
    const a = (k * TAU) / count + phaseOffset + 0.05 * sin(k * 4.1)
    sculptLeafBlade(b, {
      origin: V(cos(a) * baseR, baseY, sin(a) * baseR),
      angle: a,
      length: len * (0.94 + 0.08 * sin(k * 2.9)),
      width: wid,
      lift,
      arch: 0.14,
      recurve,
      fold: 0.28,
      twist: 0.08 * sin(k * 3.3),
      point: 1.05,
      serrateAmp: serrate,
      serrateFreq: 5,
      cBase: c0,
      cTip: c1,
      occ: 0.42,
      cols,
      rows,
      kind: 1,
    })
  }
}

// ============================================================================
// 1. ROSE (Hoa Hồng) — 62-petal Ecuador / Garden Rose with cabbaged silk heart
// ============================================================================
function sculptRose(b: Petals, lo: T.Color, hi: T.Color, lod: number) {
  const high = lod === 0,
    low = lod === 2
  const deepHeart = lo.clone().multiplyScalar(0.48).lerp(C('#690620'), 0.48)
  const midRose = lo.clone()
  const blushRim = hi.clone().lerp(C('#ffd4da'), 0.36)

  // Glossy rose-hip hypanthium + 5 pointed reflexed foliaceous sepals
  buildReceptacle(b, -0.52, -0.27, 0.055, 0.18, 0.145, lod)
  buildSepals(
    b,
    5,
    -0.28,
    0.13,
    0.48,
    0.098,
    -0.06,
    0.28,
    lod,
    0.24,
    high ? 0.22 : 0,
    mossDeep,
    mossBright,
  )

  const count = high ? 62 : low ? 16 : 32
  const innerCut = high ? 16 : low ? 4 : 8
  // 3 asymmetrically tucked swirling inner silk pleat centers for authentic cabbaged heart
  const heartCenters = [
    [0.048, 0.022],
    [-0.036, 0.042],
    [-0.014, -0.048],
  ] as const

  const evalRosePetal = (i: number, u: number, t: number): PatchVertex => {
    const s = i / max(1, count - 1)
    const k = pow(s, 1.24)
    const h1 = hashS(i * 1.73 + 0.4)
    const h2 = hashS(i * 3.19 + 2.7)
    const h3 = hashS(i * 5.47 + 8.1)
    const h4 = hashS(i * 7.83 + 4.3)
    const p = i * GOLDEN + 0.11 * h1
    const au = abs(u),
      u2 = u * u
    const isHeart = 1 - smooth(s, 0.14, 0.34)
    const isMid = smooth(s, 0.18, 0.42) * (1 - smooth(s, 0.64, 0.88))
    const isOuter = smooth(s, 0.56, 0.96)
    const edge = smooth(t, 0.62, 1.0)
    const lip = marginRollLip(u, t, 0.32)
    const wave = crepeWave(u, t, i * 1.37 + 11.7)

    // Asymmetric cheek tuck: one lateral cheek tucks inside neighbor while opposite billows out
    const cheekSign = h2 >= 0 ? 1 : -1
    const cheekBillow =
      u * cheekSign * (0.042 * isMid + 0.032 * isOuter + 0.024 * isHeart) * sin(t * PI)

    // Bowl & scroll radial profile: cabbaged inner fold -> deeply cupped mid -> plush recurved outer
    const baseR = 0.022 + 0.132 * k
    const bellySwell = (0.13 + 0.74 * k) * (0.94 + 0.09 * h3) * sin(t * (1.92 - 0.4 * isOuter))
    // Soft heart-pinched recurved lip: lateral shoulders roll outward & back smoothly over outer 14%
    const shoulderRoll =
      (edge * (0.16 + 0.3 * isOuter) + lip.out * (0.048 + 0.072 * isOuter)) *
      k *
      (0.36 + 0.82 * u2 - 0.34 * u2 * u2)
    const heartInfold = -0.055 * isHeart * smooth(t, 0.55, 1.0) * (1 - 0.55 * u2)
    const asymWave = (0.024 * s + 0.012 * isHeart) * wave * smooth(t, 0.18, 0.96)
    const r = max(2e-4, baseR + bellySwell + shoulderRoll + heartInfold + asymWave + cheekBillow)

    // Height profile with subtle gravity sag on broad outer guard petals & rolled plush lip
    const heightSpan = (0.78 - 0.24 * k + 0.11 * isHeart) * (0.94 + 0.09 * h4)
    const cupLift = -0.13 * (0.35 + 0.65 * s) * pow(au, 2.25) * t * t
    const bellyDome = 0.155 * k * sin(t * 2.7)
    const gravitySag = -0.095 * isOuter * pow(t, 2.15) * (0.85 + 0.3 * hash01(i * 4.13))
    const lipRecurve =
      (edge * (0.075 + 0.22 * isOuter) + lip.back * (0.055 + 0.095 * isOuter)) *
      k *
      (0.24 + 0.88 * u2 - 0.28 * u2 * u2 + 0.08 * wave)
    // Small scallops break the line of light along the rolled rose rims.
    const scallop =
      (0.022 * sin(8 * u + i * 2.4) + 0.009 * sin(18 * u + 5 * h2)) * edge * (0.34 + s)
    const h =
      -0.29 + 0.035 * (1 - s) + t * heightSpan + cupLift + bellyDome + gravitySag - lipRecurve +
      scallop

    // Angular wrap & off-axis cabbaged heart pleat offset
    const arc = lerp(1.72, 0.94, pow(s, 0.7)) * (0.94 + 0.1 * h2)
    const widthEnv = max(2e-4, 0.32 + 0.72 * sin(t * 2.15 + 0.18))
    const scrollTwist = (0.48 * isHeart + 0.16) * (1 - t) + 0.085 * h1 * t * (1 - isHeart)
    const a = p + arc * u * widthEnv + scrollTwist

    const rimRadius = r + scallop * 0.64
    let x = cos(a) * rimRadius
    let z = sin(a) * rimRadius
    if (i < innerCut) {
      const hc = heartCenters[i % heartCenters.length]
      const fade = (1 - i / innerCut) * smooth(t, 0.05, 0.85)
      x += hc[0] * fade
      z += hc[1] * fade
    }

    // 3-stop deep velvet heart -> luminous mid -> delicate edge blush gradient
    const cPetal = deepHeart.clone().lerp(midRose, clamp01(0.18 + 0.88 * s * (0.42 + 0.58 * t)))
    cPetal.lerp(
      blushRim,
      clamp01(0.46 * edge * (0.32 + 0.68 * s) + 0.18 * lip.mask * s + 0.12 * s * au * t),
    )
    cPetal.multiplyScalar(0.6 + 0.44 * t * (0.52 + 0.48 * s))

    const occ = clampOcc(
      lerp(0.74, 0.26, s) * (1 - 0.64 * t) + 0.18 * (1 - s) * (1 - au) + 0.08 * (1 - t),
    )
    return [V(x, h, z), cPetal, occ, 0]
  }

  for (let i = 0; i < count; i++) {
    const s = i / max(1, count - 1)
    const nx = high ? (s < 0.28 ? 14 : s < 0.66 ? 20 : 24) : low ? 5 : 10
    const ny = high ? (s < 0.28 ? 10 : s < 0.66 ? 14 : 16) : low ? 4 : 7
    b.patch(nx, ny, (u, t) => evalRosePetal(i, u, t))
  }

  // Hero close-up morning dewdrops resting flush on outer petals
  if (high) {
    for (const [idx, du, dt, dr] of [
      [count - 2, 0.16, 0.66, 0.036],
      [count - 7, -0.22, 0.58, 0.029],
      [count - 14, 0.12, 0.71, 0.025],
    ] as const) {
      const [p0] = evalRosePetal(idx, du, dt)
      const [pu] = evalRosePetal(idx, du + 0.04, dt)
      const [pt] = evalRosePetal(idx, du, dt + 0.04)
      const nrm = V().crossVectors(pt.clone().sub(p0), pu.clone().sub(p0))
      placeDewdrop(b, p0, nrm, dr)
    }
  }
}

// ============================================================================
// 2. TULIP (Hoa Tulip) — 10 lush silky double-cupped tepals with living asymmetry
// ============================================================================
function sculptTulip(b: Petals, lo: T.Color, hi: T.Color, lod: number) {
  const high = lod === 0,
    low = lod === 2

  // Waxy pale-green perianth stem-neck collar
  buildReceptacle(b, -0.6, -0.45, 0.058, 0.102, 0.132, lod, mossMid, mossBright)

  // Interior botanical reproductive center: 3-fluted pale green ovary + 3-lobed stigma + 6 dark anthers
  if (!low) {
    const ovaryCols = high ? 12 : 6
    b.patch(ovaryCols, high ? 6 : 4, (u, t) => {
      const ang = u * PI
      const flute = 1 + 0.16 * cos(3 * ang)
      const r = max(2e-4, (0.068 - 0.016 * t) * flute)
      const y = lerp(-0.45, -0.05, t)
      const col = C('#7eb356').lerp(C('#c4e386'), t)
      return [V(cos(ang) * r, y, sin(ang) * r), col, 0.34 * (1 - 0.5 * t), 1]
    })
    const stigmaCol = C('#e8f29b')
    for (let s = 0; s < 3; s++) {
      const sa = (s * TAU) / 3 + 0.3
      sculptLeafBlade(b, {
        origin: V(cos(sa) * 0.015, -0.058, sin(sa) * 0.015),
        angle: sa,
        length: 0.092,
        width: 0.034,
        lift: 0.022,
        arch: 0.18,
        recurve: 0.06,
        fold: -0.22,
        point: 0.55,
        cBase: C('#c7e381'),
        cTip: stigmaCol,
        occ: 0.18,
        cols: 4,
        rows: 4,
        kind: 3,
      })
    }
    const filamentCol = C('#fff0a6'),
      antherCol = C('#2b1530')
    for (let k = 0; k < 6; k++) {
      const ka = (k * TAU) / 6 + 0.52 + 0.05 * hashS(k * 2.9)
      const tip = V(cos(ka) * 0.148, -0.165 + 0.015 * hashS(k * 5.1), sin(ka) * 0.148)
      tubePatch(
        b,
        [
          V(cos(ka) * 0.075, -0.44, sin(ka) * 0.075),
          V(cos(ka) * 0.138, -0.3, sin(ka) * 0.138),
          tip,
        ],
        0.013,
        0.0085,
        high ? 5 : 4,
        3,
        C('#dce88e'),
        filamentCol,
        3,
        0.35,
      )
      b.bead(tip.clone().add(V(0, 0.05, 0)), 0.028, 0.072, antherCol, high ? 7 : 4, 3, 0.22)
    }
  } else {
    b.bead(V(0, -0.24, 0), 0.09, 0.18, C('#85b858'), 5, 1, 0.35)
  }

  // 10 lush silky tepals at LOD0 (4 inner + 3 mid + 3 outer), 8 at LOD1, 6 at LOD2
  const count = high ? 10 : low ? 6 : 8
  const nx = high ? 26 : low ? 6 : 12,
    ny = high ? 18 : low ? 5 : 9
  const blotchDark = C('#2c1133'),
    blotchGold = C('#ffe978'),
    rimGlow = hi.clone().lerp(C('#ffebd4'), 0.34)

  const evalTepal = (k: number, u: number, t: number): PatchVertex => {
    const tier = high ? (k < 4 ? 0 : k < 7 ? 1 : 2) : low ? (k % 2 === 1 ? 0 : 2) : k < 4 ? 0 : 2
    const tierFrac = tier / 2
    const tierCount = high ? (tier === 0 ? 4 : 3) : low ? 3 : 4
    const idxInTier = high
      ? tier === 0
        ? k
        : tier === 1
          ? k - 4
          : k - 7
      : low
        ? floor(k / 2)
        : k % 4
    const tierPhase = tier === 0 ? 0.18 : tier === 1 ? 0.85 : 1.92
    const h1 = hashS(k * 3.17 + 1.4)
    const h2 = hashS(k * 6.41 + 5.2)
    const h3 = hashS(k * 9.13 + 2.9)
    const baseAz = (idxInTier * TAU) / tierCount + tierPhase + 0.09 * h1
    const au = abs(u),
      u2 = u * u
    const lip = marginRollLip(u, t, 0.28)
    const wave = crepeWave(u, t, k * 4.3 + 2.1)

    // Supple S-curved longitudinal posture with living per-tepal opening variation
    const relax = (0.04 + 0.065 * tierFrac) * (0.45 + 0.55 * hash01(k * 5.7 + 0.8))
    const cupCurve = sin(0.18 + t * (2.48 - 0.22 * tierFrac))
    const sPosture = 0.045 * sin(t * PI * 1.45 - 0.35) * (0.6 + 0.4 * tierFrac)
    const layerOffset = lerp(-0.042, 0.032, tierFrac) * (1 - 0.35 * t)
    const keel = (tier === 0 ? -0.014 : 0.018) * (1 - min(1, au * 2.4)) * sin(t * PI)
    const hoodIncurve = smooth(t, 0.68, 1.0) * lerp(0.088, 0.036, tierFrac) * (1 - 0.42 * u2)
    // Soft plush rolled upper lip (inner curls slightly in, outer gently flares/rolls)
    const plushLipR = lip.out * lerp(-0.022, 0.036, tierFrac) * (0.55 + 0.45 * u2)
    const asymWave = (0.016 + 0.018 * tierFrac) * wave * smooth(t, 0.22, 0.96)
    const r = max(
      2e-4,
      0.105 +
        lerp(0.39, 0.455, tierFrac) * cupCurve +
        relax * pow(t, 1.6) +
        sPosture +
        layerOffset +
        keel -
        hoodIncurve +
        plushLipR +
        asymWave,
    )

    // Height with supple asymmetric crown, gentle outer droop on relaxed tepal, and rolled lip
    const tipShape =
      tier === 0
        ? -0.092 * u2 * t * t - 0.015 * smooth(t, 0.88, 1) * (1 - min(1, au * 3.8))
        : -0.132 * pow(au, 1.72) * t * t
    const heightVar = 1.0 + 0.045 * h2 - 0.035 * tierFrac
    const lipSoftDrop = -lip.back * (0.018 + 0.028 * tierFrac) * (0.4 + 0.6 * u2)
    const h =
      -0.46 +
      t * 1.06 * heightVar +
      tipShape +
      0.034 * sin(t * PI) * (1 - u2) +
      0.018 * wave * smooth(t, 0.45, 1.0) +
      lipSoftDrop

    // Generous imbricate angular width with delicate longitudinal twist
    const widthProfile = pow(max(1e-4, sin(0.14 + t * 2.68)), tier === 0 ? 0.46 : 0.56)
    const span = lerp(0.68, 0.64, tierFrac) * (0.94 + 0.08 * h3) * widthProfile
    const a = baseAz + u * span + (0.045 * h3 * t + 0.028 * sin(t * 3.2 + k)) * u

    // Basal midnight-velvet & gold star blotch + silky flame feathering gradient
    const feather = 0.5 + 0.5 * sin(u * 26 + k * 1.9 + t * 3.8 + 0.5 * wave)
    const flameT = clamp01(0.1 + 0.72 * t + 0.22 * au * t + 0.16 * feather * smooth(t, 0.22, 0.9))
    const col = lo
      .clone()
      .lerp(hi, flameT)
      .lerp(rimGlow, smooth(t, 0.76, 1.0) * 0.46 + lip.mask * 0.14)

    if (t < 0.26) {
      const starShape = t + 0.055 * u2
      const goldRing = smooth(starShape, 0.13, 0.19) * (1 - smooth(starShape, 0.2, 0.27))
      const darkCore = 1 - smooth(starShape, 0.11, 0.175)
      col.lerp(blotchGold, goldRing * 0.88)
      col.lerp(blotchDark, darkCore * 0.86)
    }
    col.multiplyScalar(0.68 + 0.36 * t)

    const occ = clampOcc(lerp(0.46, 0.28, tierFrac) * (1 - 0.68 * t) + 0.12 * (1 - au) * (1 - t))
    return [V(cos(a) * r, h, sin(a) * r), col, occ, 0]
  }

  for (let k = 0; k < count; k++) {
    b.patch(nx, ny, (u, t) => evalTepal(k, u, t))
  }

  if (high) {
    for (const [k, du, dt, dr] of [
      [7, 0.15, 0.54, 0.034],
      [9, -0.18, 0.62, 0.027],
    ] as const) {
      const [p0] = evalTepal(k, du, dt)
      const [pu] = evalTepal(k, du + 0.04, dt)
      const [pt] = evalTepal(k, du, dt + 0.04)
      placeDewdrop(b, p0, V().crossVectors(pt.clone().sub(p0), pu.clone().sub(p0)), dr)
    }
  }
}

// ============================================================================
// 3. PINK / CARNATION (Hoa Cẩm Chướng) — 48-petal billowing ruffled crepe cloud
// ============================================================================
function sculptCarnation(b: Petals, lo: T.Color, hi: T.Color, lod: number) {
  const high = lod === 0,
    low = lod === 2

  // Pedicel receptacle + characteristic cylindrical ribbed green calyx tube
  buildReceptacle(b, -0.62, -0.48, 0.052, 0.135, 0.155, lod, mossDeep, mossMid)
  const tubeCols = high ? 18 : low ? 6 : 10,
    tubeRows = high ? 6 : 3
  b.patch(tubeCols, tubeRows, (u, t) => {
    const ang = u * PI
    const toothWave = 0.5 + 0.5 * cos(5 * ang)
    const yTop = -0.14 + 0.095 * toothWave
    const y = lerp(-0.49, yTop, t)
    const rib = 1 + 0.035 * cos(15 * ang)
    const r = lerp(0.154, 0.182, t) * rib * (t > 0.82 ? 1 - 0.16 * (1 - toothWave) : 1)
    const col = mossMid
      .clone()
      .lerp(glaucousLight, 0.25 + 0.25 * t)
      .multiplyScalar(0.75 + 0.25 * t)
    return [V(cos(ang) * r, y, sin(ang) * r), col, clampOcc(0.38 - 0.16 * t), 1]
  })

  // 4 overlapping diamond basal epicalyx bract scales at 90 deg
  for (let k = 0; k < 4; k++) {
    const a = (k * TAU) / 4 + 0.39
    const pairY = k % 2 === 0 ? -0.5 : -0.44
    sculptLeafBlade(b, {
      origin: V(cos(a) * 0.148, pairY, sin(a) * 0.148),
      angle: a,
      length: 0.22,
      width: 0.105,
      lift: 0.17,
      arch: 0.05,
      recurve: 0.04,
      fold: 0.25,
      point: 0.88,
      cBase: mossDeep,
      cTip: glaucousLight,
      occ: 0.42,
      cols: high ? 5 : 3,
      rows: high ? 5 : 3,
      kind: 1,
    })
  }

  // 48 billowing crumpled crepe-taffy clawed petals grouped into 5 organic ruffled sub-clusters
  const count = high ? 48 : low ? 14 : 26
  const nx = high ? 20 : low ? 6 : 10,
    ny = high ? 12 : low ? 4 : 7
  const deepCarnation = lo.clone().multiplyScalar(0.58).lerp(C('#9e193b'), 0.42)
  const picoteeTip = hi.clone().lerp(C('#fff2ea'), 0.56)

  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) / count
    const k = pow(s, 1.12)
    const clusterIdx = i % 5
    const cAng = (clusterIdx * TAU) / 5 + 0.3
    const cOffX = 0.055 * cos(cAng) * (1 - 0.4 * s)
    const cOffZ = 0.055 * sin(cAng) * (1 - 0.4 * s)
    const cHeightBias = 0.042 * sin(clusterIdx * 2.4 + 0.7)
    const h1 = hashS(i * 2.13 + 0.9)
    const h2 = hashS(i * 4.71 + 3.3)
    const h3 = hashS(i * 7.29 + 6.1)
    const p = i * GOLDEN + 0.16 * h1

    b.patch(nx, ny, (u, t) => {
      const au = abs(u)
      const fanOpen = smooth(t, 0.14, 0.88)
      const edge = smooth(t, 0.7, 1.0)
      const lip = marginRollLip(u, t, 0.4)
      const wave = crepeWave(u, t, i * 2.11 + 5.3)

      // Finely pinked crepe sawtooth fringe + deep irregular 2-frequency accordion folds
      const teethFreq = high ? 8.5 : 4.5
      const tooth = 1 - abs((((u + 1) * teethFreq + 0.18 * h2) % 1) * 2 - 1)
      const accordion =
        (0.65 * sin(u * (5.2 + 1.4 * h3) + p) + 0.35 * cos(u * 9.8 - p * 1.3 + t * 2.4)) * fanOpen

      const domeTheta = lerp(0.12, 1.36, k) + 0.14 * h2 * fanOpen
      const limbLen = (0.48 + 0.46 * k) * (0.92 + 0.14 * h3) * fanOpen + 0.056 * edge * tooth
      const clawR = 0.032 + 0.105 * k
      const r = max(
        2e-4,
        clawR +
          limbLen * sin(domeTheta) +
          (0.052 * accordion + 0.034 * wave) * sin(domeTheta + 0.35) +
          0.032 * lip.out * k +
          0.03 * u * h1 * t,
      )
      const h =
        -0.23 +
        cHeightBias * fanOpen +
        0.16 * smooth(t, 0, 0.28) +
        limbLen * cos(domeTheta) +
        (0.074 * accordion + 0.042 * wave) * (0.4 + 0.6 * edge) +
        0.032 * edge * (tooth - 0.5) -
        0.08 * k * (edge + 0.5 * lip.back) * au * au

      const arc = (0.36 + 0.92 * fanOpen) * lerp(1.08, 0.72, s)
      const asymTwist = 0.18 * h2 * t * fanOpen
      const a = p + u * arc + asymTwist

      const col = deepCarnation
        .clone()
        .lerp(lo, smooth(t, 0.1, 0.52))
        .lerp(hi, clamp01(0.24 * fanOpen + 0.44 * edge + 0.16 * accordion))
        .lerp(picoteeTip, clamp01(edge * (0.42 + 0.48 * tooth) + lip.mask * 0.18))
        .multiplyScalar(0.62 + 0.42 * t)

      const occ = clampOcc(lerp(0.7, 0.24, s) * (1 - 0.66 * t) + 0.14 * (1 - accordion) * 0.5)
      return [V(cos(a) * r + cOffX * fanOpen, h, sin(a) * r + cOffZ * fanOpen), col, occ, 0]
    })
  }
}

// ============================================================================
// 4. LISIANTHUS (Hoa Cát Tường Kép) — 32-petal billowing double-ruffled chiffon
// ============================================================================
function sculptLisianthus(b: Petals, lo: T.Color, hi: T.Color, lod: number) {
  const high = lod === 0,
    low = lod === 2

  // Compact conical receptacle + 5 slender awl-pointed keeled green calyx lobes
  buildReceptacle(b, -0.46, -0.28, 0.048, 0.125, 0.14, lod, mossDeep, mossMid)
  buildSepals(b, 5, -0.29, 0.125, 0.45, 0.066, 0.18, 0.11, lod, 0.15, 0, mossDeep, mossBright)

  // Central pale chartreuse style + bilobed golden-cream stigma + 5 throat stamens
  if (!low) {
    tubePatch(
      b,
      [V(0, -0.27, 0), V(0.012, -0.12, 0.006), V(-0.006, 0.03, 0)],
      0.018,
      0.012,
      4,
      2,
      C('#7cb053'),
      C('#dff099'),
      3,
      0.4,
    )
    b.bead(V(-0.022, 0.045, 0), 0.028, 0.016, C('#fff2a6'), 5, 3, 0.2)
    b.bead(V(0.018, 0.045, 0.005), 0.028, 0.016, C('#fff2a6'), 5, 3, 0.2)
    for (let k = 0; k < 5; k++) {
      const ka = (k * TAU) / 5 + 0.4
      b.bead(V(cos(ka) * 0.075, -0.06, sin(ka) * 0.075), 0.022, 0.035, C('#f5be36'), 4, 3, 0.35)
    }
  }

  const count = high ? 32 : low ? 9 : 18
  const throatGreen = C('#d6e8b0')
  const throatEye = C('#3a155f')
  const satinIvory = hi.clone().lerp(C('#fff9ff'), 0.52)
  const picoteeViolet = lo.clone().lerp(C('#783ab5'), 0.26)

  const evalLisPetal = (i: number, u: number, t: number): PatchVertex => {
    const s = i / max(1, count - 1)
    const k = pow(s, 1.15)
    const h1 = hashS(i * 2.31 + 0.6)
    const h2 = hashS(i * 4.89 + 3.9)
    const h3 = hashS(i * 8.17 + 1.2)
    const p = i * GOLDEN + 0.12 * h1
    const au = abs(u),
      u2 = u * u
    const isBudSwirl = 1 - smooth(s, 0.16, 0.42)
    const isOuter = smooth(s, 0.52, 0.96)
    const edge = smooth(t, 0.58, 1.0)
    const lip = marginRollLip(u, t, 0.42)
    const wave = crepeWave(u, t, i * 1.93 + 9.4)

    // Weightlessly billowing chiffon funnel flaring into gracefully twisted ribbon margins
    const funnelFlare = pow(t, 1.28) * (0.24 + 0.72 * k) * (0.93 + 0.12 * h2)
    const bellSwell = (0.1 + 0.24 * k) * sin(t * 2.5)
    const chiffonRuffle =
      (edge * (0.062 + 0.068 * s) + lip.out * 0.048) * (0.65 * wave + 0.35 * sin(u * 5.4 + p))
    const cheekTwist = 0.045 * u * h3 * smooth(t, 0.25, 1.0) * (0.4 + 0.6 * s)
    const r = max(2e-4, 0.028 + 0.088 * k + funnelFlare + bellSwell + chiffonRuffle + cheekTwist)

    const h =
      -0.28 +
      t * (0.86 - 0.19 * k) * (0.94 + 0.09 * h1) +
      0.072 * sin(t * PI) * (1 - u2) +
      (0.064 * edge + 0.032 * lip.mask) * wave -
      (edge * k * (0.15 * u2 + 0.055) + 0.05 * isOuter * lip.back)

    // Swirling double-ruffled ribbon twist on both inner bud pleats and billowing outer margins
    const convoluteTwist =
      (0.92 * isBudSwirl + 0.28) * t + 0.16 * h2 * pow(t, 1.4) * (1 - isBudSwirl)
    const arc = lerp(1.58, 1.06, s) * (0.36 + 0.68 * sin(t * 1.92 + 0.24)) * (0.94 + 0.1 * h3)
    const a = p + convoluteTwist + u * arc + 0.06 * wave * edge * u

    // Pale green-cream base -> luminous ivory-lilac silk cup -> rich lavender/amethyst picotee rim
    const col = satinIvory.clone().lerp(picoteeViolet, smooth(t, 0.52, 0.98) * (0.52 + 0.48 * s))
    if (t < 0.34) {
      col.lerp(throatGreen, (1 - smooth(t, 0.1, 0.34)) * 0.52)
      col.lerp(throatEye, (1 - smooth(t, 0.05, 0.19)) * 0.68 * (1 - 0.35 * s))
    }
    col.lerp(hi, lip.mask * 0.22)
    col.multiplyScalar(0.68 + 0.36 * t)

    const occ = clampOcc(lerp(0.68, 0.2, s) * (1 - 0.7 * t) + 0.14 * (1 - au) * (1 - t))
    return [V(cos(a) * r, h, sin(a) * r), col, occ, 0]
  }

  for (let i = 0; i < count; i++) {
    const s = i / max(1, count - 1)
    const nx = high ? (s < 0.35 ? 18 : 24) : low ? 5 : 10
    const ny = high ? (s < 0.35 ? 12 : 16) : low ? 4 : 8
    b.patch(nx, ny, (u, t) => evalLisPetal(i, u, t))
  }

  if (high) {
    for (const [idx, du, dt, dr] of [
      [count - 2, 0.14, 0.68, 0.03],
      [count - 7, -0.2, 0.6, 0.024],
    ] as const) {
      const [p0] = evalLisPetal(idx, du, dt)
      const [pu] = evalLisPetal(idx, du + 0.04, dt)
      const [pt] = evalLisPetal(idx, du, dt + 0.04)
      placeDewdrop(b, p0, V().crossVectors(pt.clone().sub(p0), pu.clone().sub(p0)), dr)
    }
  }
}

// ============================================================================
// 5 & 6. DAISY & SUNFLOWER (Cúc Họa Mi & Hướng Dương)
// Organic twisted S-arched ray ligules + domed Fibonacci micro-star floret disc
// ============================================================================
function sculptCapitulum(b: Petals, id: string, lo: T.Color, hi: T.Color, lod: number) {
  const sun = id === 'sun'
  const high = lod === 0,
    low = lod === 2
  const d = sun ? 0.46 : 0.26

  // Broad convex green involucral receptacle cup
  buildReceptacle(b, -0.26, -0.04, 0.065, d * 0.86, d * 1.02, lod, mossDeep, mossMid)
  // Short bracts follow the back of the receptacle out from the stem.
  // They are visible when the player turns the vase around.
  if (!low) {
    const n = sun ? 11 : 7
    for (let j = 0; j < n; j++) {
      const a = (TAU * j) / n + 0.08 * hashS(j * 4.13)
      sculptLeafBlade(b, {
        origin: V(0.046 * cos(a), -0.255, 0.046 * sin(a)),
        angle: a,
        length: d * (0.83 + 0.14 * hashS(j * 2.41)),
        width: d * (0.155 + 0.023 * sin(j * 4.5)),
        lift: 0.086 + 0.025 * sin(j * 3.7),
        arch: -0.112,
        recurve: 0.061,
        fold: 0.29,
        twist: 0.25 * sin(j * 4.1),
        point: 0.85,
        waveSeed: j * 3.1,
        waveAmp: 0.066,
        cBase: C('#526b2a'),
        cTip: C('#789449'),
        occ: 0.19,
        cols: high ? 6 : 4,
        rows: high ? 8 : 4,
      })
    }
  }

  // 2 imbricate staggered rings of pointed green involucral phyllary bracts
  const bractRingCount = sun ? (high ? 14 : low ? 7 : 10) : high ? 10 : low ? 6 : 8
  for (let ringIdx = 0; ringIdx < 2; ringIdx++) {
    buildSepals(
      b,
      bractRingCount,
      -0.09 - ringIdx * 0.055,
      d * (0.94 - ringIdx * 0.14),
      sun ? 0.36 - ringIdx * 0.05 : 0.24 - ringIdx * 0.03,
      sun ? 0.125 : 0.075,
      -0.02 - ringIdx * 0.06,
      sun ? 0.18 : 0.11,
      lod,
      ringIdx * (PI / bractRingCount),
      0,
      mossDeep,
      mossBright,
    )
  }

  // Overlapping 2-row organic 3D ray ligules with individual pitch, S-arch, midrib twist & tip curl
  const rayCount = sun ? (high ? 38 : low ? 18 : 26) : high ? 26 : low ? 14 : 18
  const rayCols = high ? 12 : low ? 4 : 7,
    rayRows = high ? 14 : low ? 4 : 8
  const rayBaseCol = sun ? C('#9e4510') : lo.clone().lerp(C('#eef2be'), 0.35)
  const rayTipCol = sun ? C('#f7cb51') : hi.clone()
  const rayMiddle = sun ? C('#ed9e16') : lo

  for (let i = 0; i < rayCount; i++) {
    const row = i % 2
    const h1 = hashS(i * 2.17 + 0.5)
    const h2 = hashS(i * 4.93 + 3.1)
    const h3 = hashS(i * 7.61 + 6.7)
    const h4 = hashS(i * 9.37 + 1.9)
    const a = (i * TAU) / rayCount + 0.044 * h1
    const ca = cos(a),
      sa = sin(a)
    const L = (sun ? 0.66 : 0.74) * (1 + (sun ? 0.126 : 0.086) * h1 + (row ? -0.034 : 0.032))
    const W = (sun ? 0.119 : 0.13) * (1 + 0.16 * h4)
    const pitchTilt = (row ? 0.115 : -0.082) + (sun ? 0.193 : 0.13) * h2
    const rollTwist = (sun ? 0.65 : 0.38) * h3
    const tipCurlSign = 0.55 + 0.45 * h4

    b.patch(rayCols, rayRows, (u, t) => {
      const au = abs(u)
      const lip = marginRollLip(u, t, 0.28)
      const wave = crepeWave(u, t, i * 2.43 + 4.1)

      // Lanceolate-ovate (sunflower) vs oblong-elliptic (chamomile daisy) silhouette
      const env = pow(max(0, sin(t * PI * (sun ? 0.986 : 0.85))), sun ? 0.7 : 0.52)
      const halfW = max(3e-4 * W, W * env)
      const w0 = u * halfW + (sun ? L * (0.094 * h4 * t * t + 0.04 * h2 * sin(PI * t)) : 0)

      // Subtle bidentate / notched ligule tip + gentle tip curl back
      const tipNotch = -0.026 * L * smooth(t, 0.85, 1.0) * (1 - min(1, au * 2.8))
      const rBase =
        d * (0.85 + 0.04 * row) + L * t + tipNotch - 0.032 * u * u * t - 0.028 * lip.back * L

      // Dual longitudinal plicate grooves + S-arch + individual pitch & gentle tip curl
      const dualGroove = (sun ? 0.017 : 0.012) * cos(u * 2.15 * PI) * sin(t * PI)
      const sArch = sun
        ? 0.15 * sin(t * 2.75) - 0.075 * pow(t, 2.3) + 0.038 * sin(t * PI * 1.9) * h4
        : 0.12 * sin(t * 2.45) - 0.115 * pow(t, 2.15) + 0.03 * sin(t * PI * 1.8) * h4
      const tipCurlY = -(sun ? 0.113 : 0.045) * lip.out * L * tipCurlSign
      const localUp =
        dualGroove +
        0.04 * au * au * sin(t * PI) +
        (sun ? 0.022 : 0.018) * wave * smooth(t, 0.2, 1.0)

      // True 3D longitudinal midrib roll/twist around the radial ray axis
      const twistAng = rollTwist * pow(t, 1.32)
      const ct = cos(twistAng),
        st = sin(twistAng)
      const wTwisted = w0 * ct - localUp * st
      const yTwisted = w0 * st + localUp * ct

      const y = -0.024 + row * 0.026 + pitchTilt * L * t + sArch + tipCurlY + yTwisted

      const col = rayBaseCol
        .clone()
        .lerp(rayMiddle, smooth(t, 0, 0.36))
        .lerp(rayTipCol, smooth(t, 0.18, 0.9))
        .multiplyScalar((0.71 + 0.29 * t + dualGroove * 1.8) * (1 + 0.096 * h2 + 0.072 * wave))

      const occ = clampOcc((0.43 - 0.13 * row) * (1 - 0.82 * t) + 0.068 * au)
      return [V(rBase * ca - wTwisted * sa, y, rBase * sa + wTwisted * ca), col, occ, 0]
    })
  }

  // Sculpted 3D receptacle cushion dome beneath the Fibonacci disc florets
  const discHeight = (frac: number) =>
    sun
      ? d * (0.29 * sqrt(max(0, 1 - frac * 0.88)) - 0.055 * exp(-frac * 7.5))
      : d * 0.79 * cos(sqrt(frac) * PI * 0.47)

  const domeBaseCol = sun ? C('#3d1a0d') : C('#d9870b')
  b.patch(high ? 20 : 10, high ? 6 : 3, (u, t) => {
    const ang = u * PI
    const frac = t * t
    const r = max(2e-4, d * 0.93 * t)
    const y = discHeight(frac) - 0.015
    return [V(cos(ang) * r, y, sin(ang) * r), domeBaseCol, clampOcc(0.45 - 0.15 * t), 3]
  })

  // True Fibonacci phyllotaxis capitulum disc florets (with micro-star tubular tops at LOD0!)
  const floretCount = low ? 18 : high ? (sun ? 416 : 164) : 54
  const sunBudInner = C('#684120'),
    sunBudMid = C('#8e4816'),
    sunOpenGold = C('#bc6e18'),
    sunPollen = C('#ffc053')
  const daisyBudApex = C('#9bb825'),
    daisyMidAmber = C('#ee9c0d'),
    daisyPollen = C('#ffdc2e')

  for (let i = 0; i < floretCount; i++) {
    const frac = (i + 0.5) / floretCount
    const rad = d * 0.89 * sqrt(frac)
    const ang = i * GOLDEN + (sun ? 0.012 * hashS(i * 3.1) : 0)
    const baseH = discHeight(frac) + (sun ? 0.007 * hashS(i * 7.4) : 0)
    const rFloret = d * (low ? 0.155 : high ? (sun ? 0.041 : 0.057) : 0.092) * (0.86 + 0.24 * frac)
    const isOpen = frac > (sun ? 0.72 + 0.092 * hashS(i * 2.1) : 0.34)
    const hFloret = rFloret * (isOpen ? 1.52 : 1.05) * (1 + 0.24 * hashS(i * 0.812))

    let col: T.Color
    let occ: number
    if (sun) {
      if (frac < 0.32) {
        col = sunBudInner.clone().lerp(C('#71401b'), frac / 0.32)
        occ = 0.29
      } else if (frac < 0.62) {
        col = sunBudMid.clone().lerp(C('#b85914'), (frac - 0.32) / 0.3)
        occ = 0.36
      } else {
        col = (i % 2 === 0 ? sunOpenGold : sunPollen).clone()
        occ = 0.14
      }
    } else {
      if (frac < 0.28) {
        col = daisyBudApex.clone().lerp(C('#d1af15'), frac / 0.28)
        occ = 0.32
      } else {
        col = daisyMidAmber.clone().lerp(daisyPollen, (frac - 0.28) / 0.72)
        occ = 0.14
      }
    }

    if (sun) col.multiplyScalar(0.93 + 0.33 * hashS(i * 6.7))
    const fx = cos(ang) * rad,
      fz = sin(ang) * rad
    if (high && isOpen) {
      // Micro-star tubular floret top at LOD0 (5-pointed open golden corolla tube)
      const tilt = frac * (sun ? 0.36 : 0.52)
      const fDir = V(cos(ang) * sin(tilt), cos(tilt), sin(ang) * sin(tilt)).normalize()
      const fRot = new T.Quaternion().setFromUnitVectors(up, fDir)
      const origin = V(fx, baseH, fz)
      const colTip = col.clone().lerp(C('#fff08a'), sun ? 0.12 : 0.32)
      b.patch(5, 3, (u, t) => {
        const aStar = u * PI
        const starLobe = 1 + 0.36 * cos(5 * aStar + i) * smooth(t, 0.52, 1.0)
        const rTube = max(1.8e-4, rFloret * (0.45 + 0.72 * pow(t, 1.3)) * starLobe)
        const yTube = t * hFloret * (1 + 0.14 * cos(5 * aStar + i) * smooth(t, 0.6, 1.0))
        const pos = V(cos(aStar) * rTube, yTube, sin(aStar) * rTube)
          .applyQuaternion(fRot)
          .add(origin)
        const cStar = col
          .clone()
          .lerp(colTip, t)
          .multiplyScalar(0.76 + 0.3 * t)
        return [pos, cStar, clampOcc(occ + 0.22 * (1 - t)), 3]
      })
    } else {
      b.bead(V(fx, baseH + hFloret * 0.35, fz), rFloret, hFloret, col, high ? 5 : 4, 3, occ)
    }
  }
}

// ============================================================================
// 7. HYDRANGEA (Hoa Cẩm Tú Cầu) — 6 billowy sub-corymb clouds + 68 veined florets
// ============================================================================
function sculptHydrangea(b: Petals, lo: T.Color, hi: T.Color, lod: number) {
  const high = lod === 0,
    low = lod === 2

  // Main corymb peduncle base + 3 small green basal bractlets
  const hubBase = V(0, -0.36, 0),
    hubSplit = V(0, -0.15, 0)
  tubePatch(
    b,
    [hubBase, V(0.012, -0.26, -0.008), hubSplit],
    0.048,
    0.034,
    high ? 7 : 5,
    2,
    mossDeep,
    mossMid,
    2,
    0.45,
  )
  buildSepals(b, 3, -0.3, 0.045, 0.26, 0.075, -0.02, 0.12, lod, 0.5, 0, mossDeep, mossBright)

  // 6 organic asymmetric sub-corymb cloud hubs (1 crown pillow + 5 billowing lateral pillows)
  const subClouds: { hub: T.Vector3; lobeDir: T.Vector3; radius: number }[] = []
  const crownHub = V(0.03, 0.36, -0.02)
  subClouds.push({ hub: crownHub, lobeDir: V(0.06, 1, -0.04).normalize(), radius: 0.44 })
  tubePatch(
    b,
    [hubSplit, V(0.015, 0.1, -0.01), crownHub],
    0.024,
    0.014,
    high ? 5 : 4,
    2,
    mossMid,
    mossBright,
    2,
    0.48,
  )

  for (let h = 0; h < 5; h++) {
    const ha = (h * TAU) / 5 + 0.22 + 0.14 * hashS(h * 3.7)
    const reach = 0.34 + 0.07 * hashS(h * 5.3)
    const yH = 0.07 + 0.11 * hash01(h * 7.1)
    const sub = V(cos(ha) * reach, yH, sin(ha) * reach)
    subClouds.push({
      hub: sub,
      lobeDir: V(cos(ha) * 0.72, 0.64 + 0.15 * hashS(h * 2.9), sin(ha) * 0.72).normalize(),
      radius: 0.42 + 0.05 * hashS(h * 4.3),
    })
    tubePatch(
      b,
      [hubSplit, V(cos(ha) * reach * 0.52, yH * 0.35 - 0.05, sin(ha) * reach * 0.52), sub],
      0.023,
      0.014,
      high ? 5 : 4,
      2,
      mossMid,
      mossBright,
      2,
      0.48,
    )
  }

  const n = high ? 68 : low ? 20 : 36
  const sepalCols = high ? 8 : low ? 4 : 5,
    sepalRows = high ? 7 : low ? 3 : 4
  const violetTint = C('#8464e3'),
    creamThroat = C('#e9f7dc'),
    pearlCol = C('#eef5ff')
  let dewPlaced = 0

  for (let i = 0; i < n; i++) {
    const cloudIdx = i % subClouds.length
    const localIdx = floor(i / subClouds.length)
    const localCount = max(1, Math.ceil((n - cloudIdx) / subClouds.length))
    const cloud = subClouds[cloudIdx]

    // Distribute florets in a billowy organic cap on each sub-corymb cloud
    const frac = (localIdx + 0.45) / localCount
    const phi = acos(1 - 0.82 * frac) * (cloudIdx === 0 ? 0.82 : 0.94)
    const theta = localIdx * GOLDEN + cloudIdx * 1.9 + 0.16 * hashS(i * 3.1)
    const cRot = new T.Quaternion().setFromUnitVectors(up, cloud.lobeDir)
    const localDir = V(sin(phi) * cos(theta), cos(phi), sin(phi) * sin(theta))
      .applyQuaternion(cRot)
      .normalize()

    // Varied pedicel heights so neighboring florets nestle in 3D layers without flat z-fighting
    const pedLen = cloud.radius * (0.82 + 0.28 * hash01(i * 6.13 + 0.7))
    const center = cloud.hub.clone().addScaledVector(localDir, pedLen)
    // Gently pull extreme bottom florets upward so the hydrangea keeps a lush cushion silhouette
    if (center.y < -0.14) center.y = lerp(center.y, -0.1, 0.55)

    if (!low) {
      const midP = cloud.hub
        .clone()
        .lerp(center, 0.5)
        .add(V(0.015 * hashS(i * 2.3), 0.025, 0.015 * hashS(i * 4.1)))
      tubePatch(b, [cloud.hub, midP, center], 0.012, 0.0075, 4, 2, mossMid, C('#89b86c'), 2, 0.45)
    }

    const tiltDir = localDir
      .clone()
      .add(V(0.18 * hashS(i * 3.9), 0.12 * hashS(i * 5.1), 0.18 * hashS(i * 2.7)))
      .normalize()
    const rot = new T.Quaternion().setFromUnitVectors(up, tiltDir)
    const baseWidth = (low ? 0.37 : high ? 0.258 : 0.292) * (0.86 + 0.26 * hash01(i * 8.17))
    const hueMix = 0.5 + 0.5 * sin(i * 2.1 + center.x * 2.6 + center.z * 1.9)
    const floretBase = lo.clone().lerp(violetTint, hueMix * 0.54)
    const floretSky = hi.clone().lerp(C('#d8c9ff'), hueMix * 0.38)

    // Mostly 4-sepaled florets with ~18% natural 5-sepaled florets at LOD0/1
    const sepalCount = !low && i % 6 === 1 ? 5 : 4

    for (let j = 0; j < sepalCount; j++) {
      const kAng = (j * TAU) / sepalCount + 0.42 * hashS(i * 1.7 + j) + i * 0.45
      const ca = cos(kAng),
        sa = sin(kAng)
      const sizeVar = (j % 2 === 0 ? 1.06 : 0.92) * (0.94 + 0.12 * hash01(i * 5.1 + j * 2.3))
      const wSepal = baseWidth * sizeVar
      const sepalLiftOffset = (j % 2 === 0 ? 0.009 : -0.007) * wSepal + 0.008 * hashS(i * 3.3 + j)

      const evalSepal = (u: number, t: number): PatchVertex => {
        const au = abs(u),
          u2 = u * u
        const lip = marginRollLip(u, t, 0.35)
        const wave = crepeWave(u, t, i * 4.1 + j * 1.9)
        // Soft boat-shaped rhomboid-ovate petaloid sepal with crinkled crenate margin
        const crenate = 1 + 0.055 * wave * smooth(t, 0.38, 0.96)
        const v = u * max(2.5e-4, wSepal * 0.8 * pow(max(0, sin(t * PI * 0.86)), 0.62) * crenate)
        const dS = wSepal * t * (1 - 0.14 * u2 - 0.04 * lip.back)
        // Boat-cupped hollow with recessed central midrib vein & rolled outer rim
        const veinCrease = -0.014 * (1 - smooth(au, 0, 0.24)) * sin(t * PI)
        const localY =
          sepalLiftOffset +
          0.095 * wSepal * sin(t * 2.35) +
          0.072 * u2 * sin(t * PI) +
          veinCrease +
          0.018 * wSepal * wave * smooth(t, 0.35, 1.0) -
          0.024 * wSepal * lip.out
        const pos = V(dS * ca - v * sa, localY, dS * sa + v * ca)
          .applyQuaternion(rot)
          .add(center)

        // Watercolor jade-cream throat -> sky/cobalt/lavender blade -> rich picotee margin
        const col = floretSky
          .clone()
          .lerp(
            floretBase,
            clamp01(0.2 + 0.62 * smooth(t, 0.5, 1.0) + 0.22 * au * t + 0.14 * lip.mask),
          )
        if (t < 0.26) col.lerp(creamThroat, (1 - smooth(t, 0.06, 0.26)) * 0.78)
        col.multiplyScalar(0.75 + 0.29 * t)

        const occ = clampOcc(0.28 * (1 - 0.65 * t) + 0.18 * max(0, 0.48 - center.y))
        return [pos, col, occ, 0]
      }

      b.patch(sepalCols, sepalRows, evalSepal)

      if (high && dewPlaced < 2 && (i === 1 || i === 11) && j === 0) {
        dewPlaced++
        const [p0] = evalSepal(0.1, 0.62)
        const [pu] = evalSepal(0.15, 0.62)
        const [pt] = evalSepal(0.1, 0.67)
        placeDewdrop(b, p0, V().crossVectors(pt.clone().sub(p0), pu.clone().sub(p0)), 0.026)
      }
    }

    // Central fertile pearl bud + tiny stamen dots on hero blooms
    if (!low) {
      const pearlPos = center.clone().addScaledVector(tiltDir, 0.024)
      b.bead(pearlPos, 0.036, 0.04, pearlCol.clone().lerp(floretBase, 0.25), high ? 6 : 4, 3, 0.16)
      if (high && i % 3 === 0) {
        for (let st = 0; st < 4; st++) {
          const sa = (st * TAU) / 4 + i
          const off = V(cos(sa) * 0.028, 0.038, sin(sa) * 0.028)
            .applyQuaternion(rot)
            .add(center)
          b.bead(off, 0.011, 0.012, C('#fff3b8'), 4, 3, 0.1)
        }
      }
    }
  }
}

// ============================================================================
// 8. LAVENDER (Hoa Oải Hương) — Supple S-arched spike + organic verticillaster florets
// ============================================================================
function sculptLavender(b: Petals, lo: T.Color, hi: T.Color, lod: number) {
  const high = lod === 0,
    low = lod === 2

  // Gracefully S-curved silvery-sage spike axis with gentle tip nod (upright: y = 0..1.88)
  const axisCurve = new T.CatmullRomCurve3([
    V(0, 0, 0),
    V(0.048, 0.52, 0.026),
    V(-0.036, 1.18, -0.018),
    V(0.052, 1.66, 0.042),
    V(0.095, 1.86, 0.078),
  ])
  tubePatch(
    b,
    [0, 0.25, 0.5, 0.75, 1].map((t) => axisCurve.getPoint(t)),
    0.025,
    0.0085,
    high ? 7 : 4,
    high ? 14 : 6,
    C('#516e55'),
    C('#78947d'),
    2,
    0.26,
  )

  // Pair of narrow opposite silvery-green linear bract-leaves with gentle arch & curl
  for (const s of [-1, 1]) {
    sculptLeafBlade(b, {
      origin: axisCurve.getPoint(0.05),
      angle: s > 0 ? 0.28 : PI + 0.16,
      length: s > 0 ? 0.36 : 0.32,
      width: 0.038,
      lift: 0.21,
      arch: 0.13,
      recurve: 0.09,
      fold: -0.26,
      twist: s * 0.14,
      point: 1.05,
      waveAmp: 0.08,
      waveSeed: s * 3.1,
      cBase: C('#4d6b53'),
      cTip: C('#8eab94'),
      occ: 0.26,
      cols: high ? 5 : 4,
      rows: high ? 8 : 4,
      kind: 1,
    })
  }

  const whorls = high ? 9 : low ? 6 : 8
  const calyxDark = lo.clone().multiplyScalar(0.62).lerp(C('#472866'), 0.45)
  const calyxMid = lo.clone().lerp(C('#6d4994'), 0.35)
  const corollaBright = hi.clone().lerp(C('#e3ccff'), 0.34)
  const bractPapery = C('#6a6c59').lerp(lo, 0.28)

  for (let w = 0; w < whorls; w++) {
    const wf = w / (whorls - 1)
    const yNorm = w === 0 ? 0.17 : w === 1 ? 0.32 : lerp(0.44, 0.98, (w - 2) / max(1, whorls - 3))
    const nodeCenter = axisCurve.getPoint(yNorm)
    const nodeTang = axisCurve.getTangent(yNorm).normalize()
    const nodeRot = new T.Quaternion().setFromUnitVectors(up, nodeTang)
    const taper = 1 - 0.46 * pow(wf, 1.55)

    // 4 pointed diamond-ovate verticillaster bracts cupping the whorl
    const bractCount = low ? 2 : 4
    for (let br = 0; br < bractCount; br++) {
      const ba = (br * TAU) / bractCount + w * 0.78 + 0.1 * hashS(w * 5 + br)
      sculptLeafBlade(b, {
        origin: nodeCenter
          .clone()
          .add(V(cos(ba) * 0.018, -0.015, sin(ba) * 0.018).applyQuaternion(nodeRot)),
        angle: ba,
        length: 0.105 * taper,
        width: 0.045 * taper,
        lift: 0.06 * taper,
        arch: 0.08,
        recurve: 0.04,
        fold: 0.24,
        point: 0.95,
        cBase: C('#586b52'),
        cTip: bractPapery,
        occ: 0.4,
        cols: 3,
        rows: 3,
        rot: nodeRot,
        kind: 1,
      })
    }

    const perWhorl = w === whorls - 1 ? (low ? 3 : 4) : high ? 7 : low ? 4 : 5
    for (let k = 0; k < perWhorl; k++) {
      const seed = w * 13 + k
      const az = (k * TAU) / perWhorl + w * 0.62 + 0.14 * hashS(seed * 3.7)
      const pitch = 0.68 + 0.16 * wf + 0.11 * hashS(seed * 5.3)
      const localDir = V(cos(az) * cos(pitch), sin(pitch), sin(az) * cos(pitch)).normalize()
      const dir = localDir.applyQuaternion(nodeRot).normalize()
      const rot = new T.Quaternion().setFromUnitVectors(up, dir)
      const basePos = nodeCenter
        .clone()
        .add(V(cos(az) * 0.016, 0, sin(az) * 0.016).applyQuaternion(nodeRot))
      const calLen = 0.148 * taper * (0.92 + 0.16 * hash01(seed * 2.9)),
        calR = 0.038 * taper

      // Ribbed tubular-ovoid dusty-purple calyx
      b.patch(high ? 8 : 5, high ? 4 : 3, (u, t) => {
        const ang = u * PI
        const rib = 1 + 0.13 * cos(ang * 5)
        const swell = sin(0.22 + t * 2.55)
        const r = max(2e-4, calR * (0.38 + 0.72 * swell) * rib)
        const local = V(cos(ang) * r, t * calLen, sin(ang) * r)
          .applyQuaternion(rot)
          .add(basePos)
        const col = calyxDark
          .clone()
          .lerp(calyxMid, t)
          .multiplyScalar(0.8 + 0.24 * rib)
        return [local, col, clampOcc(0.44 - 0.18 * t), 1]
      })

      // Protruding bilabiate two-lipped corolla with soft curled petal tips
      const calyxTip = basePos.clone().addScaledVector(dir, calLen * 0.92)
      if (w >= whorls - 1) {
        b.bead(
          calyxTip.clone().addScaledVector(dir, 0.025 * taper),
          calR * 0.78,
          0.042 * taper,
          hi,
          4,
          0,
          0.2,
        )
      } else if (low) {
        b.patch(5, 2, (u, t) => {
          const ang = u * PI
          const lipFlare = 1 + 0.35 * cos(2 * ang) * t
          const r = max(2e-4, calR * (0.55 + 0.95 * t) * lipFlare)
          const local = V(cos(ang) * r, t * 0.09 * taper, sin(ang) * r)
            .applyQuaternion(rot)
            .add(calyxTip)
          return [local, lo.clone().lerp(corollaBright, t), 0.22 * (1 - t), 0]
        })
      } else {
        // Upper 2-lobed banner lip with soft organic reflex curl
        b.patch(high ? 8 : 4, high ? 4 : 3, (u, t) => {
          const au = abs(u)
          const wave = crepeWave(u, t, seed * 1.7)
          const bilobe = 1 - 0.24 * smooth(t, 0.58, 1) * (1 - min(1, au * 3.2))
          const wLip = u * max(2e-4, 0.058 * taper * sin(0.25 + t * 2.3) * bilobe)
          const yLip = 0.108 * taper * t * bilobe + 0.008 * taper * wave * t
          const zLip = -0.015 * taper - 0.038 * taper * pow(t, 1.55) + 0.015 * u * u * taper
          const local = V(wLip, yLip, zLip).applyQuaternion(rot).add(calyxTip)
          const col = lo.clone().lerp(corollaBright, 0.35 + 0.65 * t)
          return [local, col, clampOcc(0.5 - 0.38 * t), 0]
        })
        // Lower 3-lobed spreading lip with gentle gravity droop
        b.patch(high ? 8 : 4, high ? 4 : 3, (u, t) => {
          const wave = crepeWave(u, t, seed * 2.3 + 5)
          const trilobe = 1 + 0.2 * cos(u * 3 * PI) * smooth(t, 0.42, 1)
          const wLip = u * max(2e-4, 0.064 * taper * sin(0.25 + t * 2.35) * trilobe)
          const yLip =
            0.064 * taper * sin(t * 1.75) - 0.018 * taper * pow(t, 2.2) + 0.006 * taper * wave
          const zLip = 0.015 * taper + 0.072 * taper * pow(t, 1.2)
          const local = V(wLip, yLip, zLip).applyQuaternion(rot).add(calyxTip)
          const col = lo.clone().lerp(hi, 0.25 + 0.75 * t)
          return [local, col, clampOcc(0.52 - 0.38 * t), 0]
        })
      }
    }
  }
}

// ============================================================================
// 9. BABY'S BREATH (Hoa Baby) — Airy asymmetric arching panicle + cupped white blossoms
// ============================================================================
function sculptBabysBreath(b: Petals, lo: T.Color, hi: T.Color, lod: number) {
  const high = lod === 0,
    low = lod === 2

  const rootBase = V(0, -0.36, 0),
    fork0 = V(0.018, -0.09, -0.012)
  tubePatch(
    b,
    [rootBase, V(-0.014, -0.22, 0.012), fork0],
    0.024,
    0.016,
    5,
    3,
    stemBaseCol,
    stemTipCol,
    2,
    0.3,
  )

  // 3 asymmetric primary dichotomous forks with organic S-arch
  const primaryHubs: T.Vector3[] = []
  for (let p = 0; p < 3; p++) {
    const pa = (p * TAU) / 3 + 0.35 + 0.22 * hashS(p * 3.1)
    const pReach = 0.22 + 0.07 * hash01(p * 5.7)
    const ph = V(cos(pa) * pReach, 0.11 + 0.07 * hash01(p * 2.3), sin(pa) * pReach)
    primaryHubs.push(ph)
    const mid = fork0
      .clone()
      .lerp(ph, 0.5)
      .add(V(-sin(pa) * 0.032 * hashS(p * 4.1), 0.028, cos(pa) * 0.032 * hashS(p * 4.1)))
    tubePatch(b, [fork0, mid, ph], 0.015, 0.0105, 4, 3, stemBaseCol, stemTipCol, 2, 0.26)
    sculptLeafBlade(b, {
      origin: ph,
      angle: pa,
      length: 0.095,
      width: 0.025,
      lift: 0.04,
      arch: 0.06,
      recurve: 0.03,
      fold: 0.22,
      point: 1.1,
      cBase: mossMid,
      cTip: mossBright,
      occ: 0.3,
      cols: 3,
      rows: 2,
      kind: 1,
    })
  }

  // 9 secondary forks with asymmetric spread & graceful outward arch
  const secondaryHubs: T.Vector3[] = []
  for (let p = 0; p < 3; p++) {
    const baseA = (p * TAU) / 3 + 0.35 + 0.22 * hashS(p * 3.1)
    for (let s = 0; s < 3; s++) {
      const seed = p * 7 + s
      const sa = baseA + (s - 1) * (0.68 + 0.18 * hashS(seed * 2.7))
      const rad = (s === 1 ? 0.32 : 0.54) * (0.88 + 0.22 * hash01(seed * 4.3))
      const sh = V(
        cos(sa) * rad,
        0.31 + (s === 1 ? 0.14 : -0.02) + 0.08 * hashS(seed * 6.1),
        sin(sa) * rad,
      )
      secondaryHubs.push(sh)
      const mid = primaryHubs[p]
        .clone()
        .lerp(sh, 0.52)
        .add(V(-sin(sa) * 0.028 * hashS(seed * 3.3), 0.055, cos(sa) * 0.028 * hashS(seed * 3.3)))
      tubePatch(b, [primaryHubs[p], mid, sh], 0.01, 0.0068, 4, 3, stemTipCol, C('#84ad6a'), 2, 0.22)
    }
  }

  const floretCount = high ? 36 : low ? 13 : 22
  const creamHeart = lo.clone().lerp(C('#fff4e0'), 0.4)
  const snowWhite = hi.clone()

  for (let i = 0; i < floretCount; i++) {
    const frac = (i + 0.5) / floretCount
    const a = i * GOLDEN + 0.22 * hashS(i * 4.3)
    const domeR = 0.2 + 0.78 * sqrt(frac) * (0.88 + 0.22 * hash01(i * 7.3))
    // Gentle gravity droop on outer lateral tips for airy cloud-like spray silhouette
    const droop = 0.14 * pow(max(0, (domeR - 0.45) / 0.55), 1.6)
    const y = 0.78 - 0.46 * frac + 0.15 * hashS(i * 3.1) - droop
    const tip = V(cos(a) * domeR, y, sin(a) * domeR)

    let hub = secondaryHubs[0],
      best = Infinity
    for (const sh of secondaryHubs) {
      const dd = sh.distanceToSquared(tip)
      if (dd < best) {
        best = dd
        hub = sh
      }
    }
    // Arched hair-fine pedicel rising then softly nodding to the floret tip
    const midPed = hub
      .clone()
      .lerp(tip, 0.54)
      .add(V(0.018 * hashS(i * 2.1), 0.055 + 0.02 * frac, 0.018 * hashS(i * 5.9)))
    tubePatch(b, [hub, midPed, tip], 0.0066, 0.004, 3, 3, C('#6b9854'), C('#93ba78'), 2, 0.18)

    const outDir = V(
      tip.x * (0.68 + 0.16 * hashS(i * 3.7)),
      0.82 - droop * 1.1,
      tip.z * (0.68 + 0.16 * hashS(i * 6.3)),
    ).normalize()
    const rot = new T.Quaternion().setFromUnitVectors(up, outDir)

    if (!low && i % 6 === 5) {
      b.bead(tip, 0.034, 0.038, C('#d9ebc5'), 4, 1, 0.24)
      b.bead(tip.clone().addScaledVector(outDir, 0.024), 0.032, 0.034, creamHeart, 5, 0, 0.14)
      continue
    }

    const rCup = (low ? 0.155 : high ? 0.128 : 0.138) * (0.86 + 0.24 * hash01(i * 5.7))

    b.patch(5, 2, (u, t) => {
      const ang = u * PI
      const cr = max(2e-4, rCup * (0.16 + 0.26 * t))
      const local = V(cos(ang) * cr, (t - 0.85) * rCup * 0.42, sin(ang) * cr)
        .applyQuaternion(rot)
        .add(tip)
      const col = C('#6a9655').lerp(C('#dcebd0'), t)
      return [local, col, 0.3 * (1 - t), 1]
    })

    const layers = high ? 2 : 1
    const petalsPerLayer = low ? 4 : high ? 5 : 6
    for (let layer = 0; layer < layers; layer++) {
      const layerScale = layer === 0 ? 1.0 : 0.66
      const layerLift = layer === 0 ? 0.28 : 0.48
      for (let j = 0; j < petalsPerLayer; j++) {
        const pa = (j * TAU) / petalsPerLayer + layer * 0.62 + i * 0.5 + 0.14 * hashS(i * 7 + j)
        const ca = cos(pa),
          sa = sin(pa)
        const pSeed = i * 19 + layer * 7 + j
        b.patch(high ? 5 : 3, high ? 4 : 3, (u, t) => {
          const au = abs(u)
          const wave = crepeWave(u, t, pSeed)
          const notch = 1 - 0.18 * smooth(t, 0.68, 1.0) * (1 - min(1, au * 2.8))
          const pw = u * max(2e-4, rCup * 0.54 * layerScale * sin(0.2 + t * 2.4) * notch)
          const pd = rCup * layerScale * (0.12 + 0.88 * t * notch)
          const py =
            rCup *
            (layerLift * t + 0.17 * u * u * t - 0.11 * pow(t, 2.2) * layerScale + 0.04 * wave * t)
          const local = V(pd * ca - pw * sa, py, pd * sa + pw * ca)
            .applyQuaternion(rot)
            .add(tip)
          const col = creamHeart.clone().lerp(snowWhite, smooth(t, 0.15, 0.78))
          return [local, col, clampOcc((0.36 - 0.1 * layer) * (1 - 0.75 * t)), 0]
        })
      }
    }

    b.bead(
      tip.clone().addScaledVector(outDir, rCup * 0.22),
      rCup * 0.2,
      rCup * 0.18,
      C('#ffe79e'),
      4,
      3,
      0.18,
    )
  }
}

// ============================================================================
// 10. STATICE (Hoa Salem) — S-arched asymmetric branches + crinkled papery funnels
// ============================================================================
function sculptStatice(b: Petals, lo: T.Color, hi: T.Color, lod: number) {
  const high = lod === 0,
    low = lod === 2

  const stemRoot = V(0, -0.36, 0),
    forkHub = V(0.015, -0.06, -0.01)
  tubePatch(
    b,
    [stemRoot, V(-0.016, -0.21, 0.014), forkHub],
    0.03,
    0.021,
    high ? 6 : 4,
    3,
    C('#366331'),
    C('#588846'),
    2,
    0.34,
  )

  const branchCount = high ? 7 : low ? 4 : 5
  const perBranch = high ? 6 : low ? 3 : 5
  const deepPurple = lo.clone().multiplyScalar(0.68).lerp(C('#48146e'), 0.4)
  const paperyRim = hi.clone().lerp(C('#f0d9ff'), 0.36)
  const whiteCorolla = C('#fffdf2')

  for (let br = 0; br < branchCount; br++) {
    const ba = br * GOLDEN + 0.25 + 0.18 * hashS(br * 3.7)
    const bf = (br + 0.5) / branchCount
    const reach = (0.42 + 0.48 * sqrt(bf)) * (0.9 + 0.18 * hash01(br * 5.3))
    const tipDroop = 0.09 * bf
    const topY = 0.68 - 0.28 * bf + 0.1 * hashS(br * 2.9) - tipDroop
    const sideBend = 0.065 * hashS(br * 6.1)
    const knee = V(
      cos(ba) * reach * 0.46 - sin(ba) * sideBend,
      0.22 + 0.14 * (1 - bf),
      sin(ba) * reach * 0.46 + cos(ba) * sideBend,
    )
    const crest = V(
      cos(ba) * reach * 0.78 + sin(ba) * sideBend * 0.5,
      topY + 0.085,
      sin(ba) * reach * 0.78 - cos(ba) * sideBend * 0.5,
    )
    const tip = V(cos(ba) * reach, topY, sin(ba) * reach)

    const armCurve = new T.CatmullRomCurve3([forkHub, knee, crest, tip])
    tubePatch(
      b,
      [forkHub, knee, crest, tip],
      0.018,
      0.0085,
      4,
      5,
      C('#3f6e37'),
      C('#699853'),
      2,
      0.28,
    )

    sculptLeafBlade(b, {
      origin: knee,
      angle: ba + 0.18 * hashS(br * 2.3),
      length: 0.135,
      width: 0.044,
      lift: 0.05,
      arch: 0.07,
      recurve: 0.04,
      fold: 0.3,
      point: 1.0,
      cBase: mossDeep,
      cTip: mossBright,
      occ: 0.32,
      cols: 3,
      rows: 2,
      kind: 1,
    })

    for (let k = 0; k < perBranch; k++) {
      const kf = k / max(1, perBranch - 1)
      const curveT = lerp(0.44, 0.98, kf)
      const base = armCurve.getPoint(curveT)
      const sideSign = k % 2 === 0 ? 1 : -1
      const perp = V(-sin(ba), 0, cos(ba)).multiplyScalar(sideSign * 0.028)
      const floretOrigin = base.clone().add(perp)

      const seed = br * 11 + k
      const fDir = V(
        cos(ba) * (0.26 + 0.16 * kf) + perp.x * 2.2 + 0.08 * hashS(seed * 3.1),
        0.94 - 0.12 * kf,
        sin(ba) * (0.26 + 0.16 * kf) + perp.z * 2.2 + 0.08 * hashS(seed * 4.7),
      ).normalize()
      const rot = new T.Quaternion().setFromUnitVectors(up, fDir)
      const scale = (1 - 0.22 * kf) * (0.92 + 0.16 * hash01(seed * 5.9))

      b.patch(5, 2, (u, t) => {
        const ang = u * PI
        const r = max(2e-4, 0.028 * scale * (0.7 + 0.45 * t))
        const local = V(cos(ang) * r, t * 0.058 * scale, sin(ang) * r)
          .applyQuaternion(rot)
          .add(floretOrigin)
        return [local, mossMid.clone().lerp(mossBright, t), 0.38 * (1 - 0.5 * t), 1]
      })

      // 5-pleated crinkled papery violet funnelform calyx with rolled organic rim
      const funnelBase = floretOrigin.clone().addScaledVector(fDir, 0.042 * scale)
      const fCols = high ? 12 : 6,
        fRows = high ? 5 : 3
      b.patch(fCols, fRows, (u, t) => {
        const ang = u * PI
        const wave = crepeWave(u, t, seed * 2.1)
        const pleat = 1 + (0.14 * cos(5 * ang + seed) + 0.05 * wave) * smooth(t, 0.22, 1.0)
        const rimWave = (0.013 * cos(5 * ang + seed) + 0.008 * wave) * scale * smooth(t, 0.6, 1.0)
        const r = max(2e-4, (0.022 + 0.1 * pow(t, 1.45)) * scale * pleat)
        const local = V(cos(ang) * r, 0.168 * scale * t + rimWave, sin(ang) * r)
          .applyQuaternion(rot)
          .add(funnelBase)
        const col = deepPurple
          .clone()
          .lerp(lo, smooth(t, 0, 0.45))
          .lerp(paperyRim, smooth(t, 0.42, 1.0))
          .multiplyScalar(0.78 + 0.24 * pleat)
        return [local, col, clampOcc(0.42 * (1 - 0.78 * t)), 0]
      })

      if ((k + br) % 3 !== 2) {
        const throatTop = funnelBase.clone().addScaledVector(fDir, 0.15 * scale)
        if (high) {
          for (let p = 0; p < 5; p++) {
            const pa = (p * TAU) / 5 + br + 0.12 * hashS(seed * 3 + p)
            const ca = cos(pa),
              sa = sin(pa)
            b.patch(4, 3, (u, t) => {
              const pw = u * max(1.5e-4, 0.022 * scale * sin(0.25 + t * 2.3))
              const pd = 0.054 * scale * (0.18 + 0.82 * t)
              const py = 0.025 * scale * sin(t * 2.1) - 0.008 * scale * pow(t, 2.2)
              const local = V(pd * ca - pw * sa, py, pd * sa + pw * ca)
                .applyQuaternion(rot)
                .add(throatTop)
              return [local, C('#fff6d6').lerp(whiteCorolla, t), 0.12 * (1 - t), 0]
            })
          }
          b.bead(
            throatTop.clone().addScaledVector(fDir, 0.01 * scale),
            0.012 * scale,
            0.01 * scale,
            C('#ffd95e'),
            4,
            3,
            0.1,
          )
        } else {
          b.bead(throatTop, 0.036 * scale, 0.026 * scale, whiteCorolla, 5, 0, 0.12)
        }
      }
    }
  }
}

// ============================================================================
// 11. FERN (Lá Dương Xỉ) — Supple S-arching frond rachis + organically curled pinnae
// ============================================================================
function sculptFern(b: Petals, lo: T.Color, hi: T.Color, lod: number) {
  const high = lod === 0,
    low = lod === 2

  // Gracefully S-arching 3D frond rachis with natural lateral curve & nodding tip (upright: y = 0..1.86)
  const rachis = new T.CatmullRomCurve3([
    V(0, 0, 0),
    V(0.038, 0.56, 0.045),
    V(-0.026, 1.18, 0.19),
    V(0.032, 1.62, 0.36),
    V(0.058, 1.84, 0.52),
  ])
  const rPts = [0, 0.25, 0.5, 0.75, 1].map((t) => rachis.getPoint(t))
  tubePatch(b, rPts, 0.026, 0.005, high ? 7 : 4, high ? 16 : 7, C('#234a28'), C('#73a844'), 2, 0.26)

  const pairs = high ? 14 : low ? 7 : 11
  const rotFrame = new T.Quaternion()

  for (let p = 0; p < pairs; p++) {
    const pf = p / pairs
    for (const side of [-1, 1]) {
      const seed = p * 5 + (side > 0 ? 1 : 2)
      const frac = clamp01(0.09 + 0.85 * pf + (side > 0 ? 0.016 : 0))
      const origin = rachis.getPoint(frac)
      const tang = rachis.getTangent(frac).normalize()
      rotFrame.setFromUnitVectors(up, tang)

      const envelope = sin(0.32 + pf * 2.52) * (1 - 0.32 * pf)
      const pinnaLen = max(0.14, 0.84 * envelope * (0.94 + 0.12 * hash01(seed * 3.7)))
      const pinnaWid = pinnaLen * (0.215 + 0.04 * (1 - pf))
      const sweepAz =
        (side > 0 ? 0.24 + 0.28 * pf : PI - (0.24 + 0.28 * pf)) + 0.08 * hashS(seed * 4.9)

      const cBase = lo.clone().lerp(hi, 0.15 + 0.45 * pf)
      const cTip = lo.clone().lerp(hi, 0.52 + 0.46 * pf)

      sculptLeafBlade(b, {
        origin,
        angle: sweepAz,
        length: pinnaLen,
        width: pinnaWid,
        lift: pinnaLen * (0.22 - 0.06 * pf + 0.05 * hashS(seed * 2.3)),
        arch: 0.21,
        recurve: 0.16 + 0.05 * pf,
        fold: 0.3,
        twist: side * (0.16 + 0.08 * hashS(seed * 6.1)),
        point: 0.88,
        lobeAmp: high ? 0.19 : 0.12,
        lobeFreq: 6.5,
        serrateAmp: high ? 0.08 : 0,
        serrateFreq: 13,
        waveAmp: high ? 0.14 : 0.06,
        waveSeed: seed * 1.9,
        cBase,
        cTip,
        occ: 0.26 * (1 - 0.4 * pf),
        cols: high ? 7 : 4,
        rows: high ? 12 : 5,
        rot: rotFrame,
        kind: 1,
      })
    }
  }

  // Sculpted pinnatifid nodding terminal frond apex
  const apexOrigin = rachis.getPoint(0.96)
  const apexRot = new T.Quaternion().setFromUnitVectors(up, rachis.getTangent(0.96).normalize())
  sculptLeafBlade(b, {
    origin: apexOrigin,
    angle: PI * 0.5,
    length: 0.23,
    width: 0.07,
    lift: 0.15,
    arch: 0.14,
    recurve: 0.14,
    fold: 0.22,
    point: 1.0,
    lobeAmp: 0.2,
    lobeFreq: 5,
    waveAmp: high ? 0.1 : 0,
    waveSeed: 77.3,
    cBase: lo.clone().lerp(hi, 0.55),
    cTip: hi,
    occ: 0.14,
    cols: high ? 5 : 3,
    rows: high ? 7 : 4,
    rot: apexRot,
    kind: 1,
  })
}

// ============================================================================
// 12. SILVER DOLLAR EUCALYPTUS (Lá Bạc Khuynh Diệp)
// Gracefully weeping S-curved branch + undulating ruffled glaucous silver coins
// ============================================================================
function sculptEucalyptus(b: Petals, lo: T.Color, hi: T.Color, lod: number) {
  const high = lod === 0,
    low = lod === 2

  // Gracefully weeping S-curved woody-taupe to frosted-sage stem
  const stemCurve = new T.CatmullRomCurve3([
    V(0, 0, 0),
    V(0.085, 0.52, 0.042),
    V(-0.072, 1.12, -0.032),
    V(0.065, 1.58, 0.055),
    V(0.115, 1.84, 0.125),
  ])
  const sPts = [0, 0.25, 0.5, 0.75, 1].map((t) => stemCurve.getPoint(t))
  const woodyPlum = C('#69564e'),
    frostedStem = C('#739686')
  tubePatch(b, sPts, 0.024, 0.0068, high ? 7 : 4, high ? 16 : 7, woodyPlum, frostedStem, 2, 0.26)

  const placeSilverPair = (
    nodePos: T.Vector3,
    stemTang: T.Vector3,
    azBase: number,
    scale: number,
    maturity: number,
    idxSeed: number,
  ) => {
    const rot = new T.Quaternion().setFromUnitVectors(up, stemTang)
    const blushYoung = hi.clone().lerp(C('#d8c7be'), 0.34)
    const frostyEdge = hi.clone().lerp(C('#cce3d6'), 0.38)
    for (const side of [-1, 1]) {
      const seed = idxSeed * 5 + (side > 0 ? 1 : 2)
      const az = azBase + (side > 0 ? 0 : PI) + 0.14 * hashS(seed * 3.1)
      const len = scale * (0.91 + 0.18 * hash01(seed * 2.3))
      const wid = len * (0.62 + 0.05 * hashS(seed * 4.7))
      const cBase = lo.clone().lerp(hi, 0.18 + 0.36 * maturity)
      const cTip = frostyEdge.clone().lerp(blushYoung, smooth(maturity, 0.72, 1.0) * 0.55)
      sculptLeafBlade(b, {
        origin: nodePos.clone().add(V(cos(az) * 0.008, 0, sin(az) * 0.008)),
        angle: az,
        length: len,
        width: wid,
        lift: len * (0.24 + 0.22 * maturity + 0.08 * hashS(seed * 5.9)),
        arch: 0.17,
        recurve: 0.1,
        fold: 0.24,
        twist: 0.42 * hashS(seed * 2.7),
        point: 0.42,
        cordate: 0.58,
        waveAmp: high ? 0.16 : 0.07,
        waveSeed: seed * 3.3,
        cBase,
        cTip,
        occ: 0.25 * (1 - 0.35 * maturity),
        cols: high ? 10 : 5,
        rows: high ? 11 : 5,
        rot,
        kind: 1,
      })
    }
  }

  const pairs = high ? 8 : low ? 5 : 6
  for (let p = 0; p < pairs; p++) {
    const pf = p / (pairs - 1)
    const t = lerp(0.11, 0.96, pf)
    const pos = stemCurve.getPoint(t)
    const tang = stemCurve.getTangent(t).normalize()
    const az = p * 1.61 + 0.3 + 0.12 * hashS(p * 4.1)
    const leafLen = lerp(0.62, 0.27, pow(pf, 1.15))
    placeSilverPair(pos, tang, az, leafLen, pf, p)
  }

  // Gracefully weeping asymmetric lateral shoots on LOD0 & LOD1
  if (!low) {
    for (const [tFork, sideAz, reach] of [
      [0.3, 0.88, 0.48],
      [0.55, -2.1, 0.4],
    ] as const) {
      const start = stemCurve.getPoint(tFork)
      const end = start.clone().add(V(cos(sideAz) * reach, reach * 0.68, sin(sideAz) * reach))
      const mid = start
        .clone()
        .lerp(end, 0.48)
        .add(V(-sin(sideAz) * 0.05, 0.11, cos(sideAz) * 0.05))
      const shoot = new T.CatmullRomCurve3([start, mid, end])
      tubePatch(b, [start, mid, end], 0.013, 0.0052, 4, 4, woodyPlum, frostedStem, 2, 0.26)
      const subNodes = high ? [0.48, 0.92] : [0.78]
      subNodes.forEach((st, idx) => {
        placeSilverPair(
          shoot.getPoint(st),
          shoot.getTangent(st).normalize(),
          sideAz + idx * 1.57 + 0.5,
          0.34 - idx * 0.08,
          0.65 + 0.3 * st,
          20 + idx + round(tFork * 10),
        )
      })
    }
  }
}

// ============================================================================
// Master Blossom Builder & Pedicel Socket Offsets
// ============================================================================
function pedicelSocketY(id: string) {
  switch (id) {
    case 'tulip':
      return -0.56
    case 'pink':
      return -0.58
    case 'rose':
      return -0.49
    case 'lis':
      return -0.43
    case 'hydra':
    case 'baby':
    case 'stat':
      return -0.34
    case 'daisy':
    case 'sun':
      return -0.24
    case 'lav':
    case 'fern':
    case 'silver':
      return 0
    default:
      return -0.04
  }
}

function blossom(id: string, lod: number) {
  const f = species(id),
    lo = C(f.primaryColorHex),
    hi = C(f.secondaryGradientHex),
    b = new Petals()

  if (f.form !== 'classic') {
    sculpt(b, id, lod)
    return b.build()
  }

  switch (id) {
    case 'rose':
      sculptRose(b, lo, hi, lod)
      break
    case 'tulip':
      sculptTulip(b, lo, hi, lod)
      break
    case 'pink':
      sculptCarnation(b, lo, hi, lod)
      break
    case 'lis':
      sculptLisianthus(b, lo, hi, lod)
      break
    case 'daisy':
    case 'sun':
      sculptCapitulum(b, id, lo, hi, lod)
      break
    case 'hydra':
      sculptHydrangea(b, lo, hi, lod)
      break
    case 'lav':
      sculptLavender(b, lo, hi, lod)
      break
    case 'baby':
      sculptBabysBreath(b, lo, hi, lod)
      break
    case 'stat':
      sculptStatice(b, lo, hi, lod)
      break
    case 'fern':
      sculptFern(b, lo, hi, lod)
      break
    case 'silver':
      sculptEucalyptus(b, lo, hi, lod)
      break
    default:
      sculptRose(b, lo, hi, lod)
      break
  }

  return b.build()
}

export function size(id: string) {
  return species(id).radius
}

export function head(id: string, lod: number) {
  return cached('flower' + id + lod, () => {
    const geometry = blossom(id, lod)
    return lod < 2 ? shadeFolds(geometry) : geometry
  })
}

// ============================================================================
// Species-Family Matched 3D Stem Foliage (leaves)
// ============================================================================
type FoliageFamily = 'rose' | 'monocot' | 'linear' | 'broad' | 'lobed' | 'minimal'

function detectFoliageFamily(id: string): FoliageFamily {
  const f = species(id)
  if (f.role === 'foliage') return 'minimal'
  if (['rose', 'austin', 'spirea', 'astilbe', 'hypericum', 'winterberry', 'pea'].includes(id))
    return 'rose'
  if (
    ['lily', 'orchid', 'spathe', 'iris', 'trumpet', 'bird', 'beak', 'cone'].includes(f.form) ||
    ['tulip', 'gladiolus', 'freesia', 'valley', 'hyacinth', 'tuberose', 'agapanthus'].includes(id)
  )
    return 'monocot'
  if (
    [
      'lav',
      'pink',
      'wax',
      'baby',
      'caspia',
      'liatris',
      'veronica',
      'cosmos',
      'billy',
      'pin',
    ].includes(id)
  )
    return 'linear'
  if (['hydra', 'sun', 'dahlia', 'forsythia', 'lilac', 'peony', 'gardenia', 'zinnia'].includes(id))
    return 'broad'
  return 'lobed'
}

export function plotLeaves(id: string, lod: number) {
  if (!studySpecies(id)) return leaves(id, lod)
  return cached('study:foliage:' + id + lod, () =>
    studyFoliage(id, lod, new Petals(), sculptLeafBlade, tubePatch),
  )
}

export function leaves(id: string, lod: number) {
  return cached('sprig' + id + lod, () => {
    const b = new Petals()
    const curve = fieldAxis(id),
      stemNodes = new Set<number>()
    const root = (t: number) => {
      stemNodes.add(t)
      return curve.getPoint(t)
    }
    const finish = () => {
      if (lod === 0 && (id === 'rose' || id === 'austin')) prickles(b, curve, 0.29)
      const geo = b.build()
      geo.userData.stemNodes = [...stemNodes]
      return geo
    }
    const high = lod === 0,
      low = lod === 2
    const fam = detectFoliageFamily(id)
    const f = species(id)

    if (fam === 'minimal') {
      // Sparse harmonized basal leaflets for pure foliage stems so top crown stays hero
      const c0 = C(f.primaryColorHex).multiplyScalar(0.82)
      const c1 = C(f.secondaryGradientHex)
      const count = low ? 2 : 3
      for (let i = 0; i < count; i++) {
        const y = 0.14 + i * 0.14,
          a = i * GOLDEN + 0.4
        sculptLeafBlade(b, {
          origin: root(y),
          angle: a,
          length: 0.16,
          width: id === 'silver' ? 0.1 : 0.055,
          lift: 0.09,
          arch: 0.1,
          recurve: 0.04,
          fold: 0.24,
          twist: 0.16 * sin(i * 2.1),
          point: id === 'silver' ? 0.44 : 0.9,
          cordate: id === 'silver' ? 0.45 : 0,
          cBase: c0,
          cTip: c1,
          occ: 0.28,
          cols: high ? 6 : 4,
          rows: high ? 7 : 4,
          kind: 1,
        })
      }
      return finish()
    }

    if (fam === 'rose') {
      // Compound trifoliate (3-leaflet) serrated rose sprigs on grooved petioles
      const nodes = low ? 3 : 5
      for (let i = 0; i < nodes; i++) {
        const y = 0.15 + i * (0.54 / max(1, nodes - 1))
        const a = i * GOLDEN
        const ca = cos(a),
          sa = sin(a)
        const petLen = 0.085 + 0.015 * cos(i * 3)
        const petMid = root(y).add(V(ca * petLen * 0.55, 0.032, sa * petLen * 0.55))
        const petEnd = root(y).add(V(ca * petLen, 0.052, sa * petLen))
        tubePatch(b, [root(y), petMid, petEnd], 0.012, 0.006, 4, 2, mossDeep, mossMid, 2, 0.32)

        // Terminal serrated ovate leaflet
        const cBase = foliage[i % 2],
          cTip = foliage[2 + (i % 2)]
        sculptLeafBlade(b, {
          origin: petEnd,
          angle: a,
          length: 0.21 + 0.03 * cos(i * 5),
          width: 0.096,
          lift: 0.08,
          arch: 0.16,
          recurve: 0.09,
          fold: 0.28,
          twist: 0.12 * sin(i * 3.7),
          point: 0.78,
          serrateAmp: high ? 0.13 : 0.08,
          serrateFreq: 10,
          cBase,
          cTip,
          occ: 0.24,
          cols: high ? 6 : 4,
          rows: high ? 20 : 5,
          kind: 1,
        })

        // Paired lateral opposite leaflets on LOD0 & LOD1
        if (!low) {
          const latNode = root(y).add(V(ca * petLen * 0.58, 0.034, sa * petLen * 0.58))
          for (const s of [-1, 1]) {
            sculptLeafBlade(b, {
              origin: latNode,
              angle: a + s * 1.12,
              length: 0.135,
              width: 0.066,
              lift: 0.05,
              arch: 0.14,
              recurve: 0.06,
              fold: 0.26,
              twist: s * 0.1,
              point: 0.76,
              serrateAmp: high ? 0.11 : 0,
              serrateFreq: 7,
              cBase,
              cTip,
              occ: 0.26,
              cols: high ? 5 : 3,
              rows: high ? 14 : 4,
              kind: 1,
            })
          }
        }
      }
      return finish()
    }

    if (fam === 'monocot') {
      // Clasping sheathing waxy lanceolate / sword blades (Tulip, Lily, Iris, Orchid, Calla)
      const broadTulip = id === 'tulip' || f.form === 'spathe' || f.form === 'orchid'
      const sword =
        f.form === 'iris' || id === 'gladiolus' || id === 'narcissus' || id === 'hyacinth'
      const count = f.form === 'orchid' ? 3 : low ? 3 : 4
      for (let i = 0; i < count; i++) {
        const y = 0.12 + i * 0.155
        const a = i * (sword ? PI + 0.28 : 2.25)
        const c0 = broadTulip ? glaucousDeep : foliage[0]
        const c1 = broadTulip ? glaucousLight : foliage[2]
        sculptLeafBlade(b, {
          origin: root(y),
          angle: a,
          length: sword ? 0.42 : broadTulip ? 0.34 : 0.32,
          width: sword ? 0.054 : broadTulip ? 0.125 : 0.082,
          lift: sword ? 0.36 : 0.25,
          arch: sword ? 0.09 : 0.18,
          recurve: sword ? 0.04 : 0.12,
          fold: 0.34,
          sheath: 0.55,
          twist: broadTulip ? 0.24 * sin(i * 2.9 + 1) : 0.08 * cos(i),
          point: f.form === 'orchid' ? 0.52 : 0.96,
          lobeAmp: id === 'tulip' ? 0.08 : 0,
          lobeFreq: 3.5,
          cBase: c0,
          cTip: c1,
          occ: 0.26,
          cols: high ? 6 : 4,
          rows: high ? 16 : 6,
          kind: 1.25,
        })
      }
      return finish()
    }

    if (fam === 'linear') {
      // Opposite pairs of narrow glaucous grey-green linear / grass-like recurved leaves
      const pairs = low ? 2 : 4
      for (let p = 0; p < pairs; p++) {
        const y = 0.15 + p * 0.155
        const baseA = p * 1.58 + 0.2
        for (const s of [-1, 1]) {
          const a = baseA + (s > 0 ? 0 : PI)
          sculptLeafBlade(b, {
            origin: root(y),
            angle: a,
            length: id === 'pink' ? 0.26 : 0.22,
            width: id === 'lav' || id === 'wax' ? 0.028 : 0.036,
            lift: 0.16,
            arch: 0.16,
            recurve: id === 'pink' ? 0.18 : 0.07,
            fold: 0.28,
            sheath: 0.35,
            point: 1.08,
            cBase: glaucousDeep,
            cTip: glaucousLight,
            occ: 0.24,
            cols: 4,
            rows: high ? 8 : 5,
            kind: 1,
          })
        }
      }
      return finish()
    }

    if (fam === 'broad') {
      // Broad petiolate veined serrated ovate leaves (Hydrangea, Sunflower, Dahlia, Peony)
      const count = low ? 3 : 5
      const smoothEdge = id === 'gardenia' || id === 'lilac'
      for (let i = 0; i < count; i++) {
        const y = id === 'hydra' ? 0.2 + 0.214 * floor(i / 2) : 0.15 + i * 0.128
        const a = (id === 'hydra' ? (i % 2) * PI + Math.floor(i / 2) * 1.57 : i * GOLDEN) + 0.2
        const ca = cos(a),
          sa = sin(a)
        const petEnd = root(y).add(V(ca * 0.06, 0.035, sa * 0.06))
        if (!low) {
          tubePatch(b, [root(y), petEnd], 0.013, 0.008, 4, 1, mossDeep, mossMid, 2, 0.3)
        }
        sculptLeafBlade(b, {
          origin: low ? root(y) : petEnd,
          angle: a,
          length: 0.28 + 0.04 * cos(i * 4),
          width: 0.145,
          lift: 0.12,
          arch: 0.17,
          recurve: 0.1,
          fold: 0.26,
          twist: 0.11 * sin(i * 2.5),
          point: 0.74,
          cordate: id === 'sun' || id === 'lilac' ? 0.28 : 0,
          serrateAmp: smoothEdge ? 0 : high ? 0.11 : 0.07,
          serrateFreq: 11,
          cBase: foliage[i % 2],
          cTip: foliage[2 + (i % 2)],
          occ: 0.25,
          cols: high ? 6 : 4,
          rows: high ? 22 : 6,
          kind: 1,
        })
      }
      return finish()
    }

    // 'lobed': Pinnatifid / scalloped cottage-garden leaves (Chrysanthemum, Daisy, Poppy, Statice)
    const count = low ? 4 : 5
    for (let i = 0; i < count; i++) {
      const y = 0.14 + i * 0.128
      const a = i * GOLDEN
      const ca = cos(a),
        sa = sin(a)
      const petEnd = root(y).add(V(ca * 0.05, 0.028, sa * 0.05))
      if (!low) {
        tubePatch(b, [root(y), petEnd], 0.011, 0.007, 4, 1, mossDeep, mossMid, 2, 0.3)
      }
      sculptLeafBlade(b, {
        origin: low ? root(y) : petEnd,
        angle: a,
        length: 0.26 + 0.04 * cos(i * 7),
        width: 0.105,
        lift: 0.13,
        arch: 0.16,
        recurve: 0.09,
        fold: 0.25,
        twist: 0.14 * cos(i * 3.1),
        point: 0.76,
        lobeAmp: 0.22,
        lobeFreq: 4.5,
        cBase: foliage[i % 2],
        cTip: foliage[2 + (i % 2)],
        occ: 0.24,
        cols: high ? 6 : 4,
        rows: high ? 10 : 6,
        kind: 1,
      })
    }
    return finish()
  })
}

// ============================================================================
// Build leaves first so each stem can sample their actual attachment heights.
// ============================================================================
function prickles(b: Petals, curve: T.CatmullRomCurve3, phase: number) {
  for (let i = 0; i < 4; i++) {
    const t = 0.34 + 0.107 * i,
      a = phase + i * GOLDEN
    const base = curve.getPoint(t),
      side = V(cos(a), 0, sin(a))
    tubePatch(
      b,
      [
        base,
        base.clone().addScaledVector(side, 0.014),
        base.clone().addScaledVector(side, 0.022).addScaledVector(curve.getTangent(t), -0.01),
      ],
      0.009,
      0.00042,
      6,
      4,
      C('#57412a'),
      C('#bf7545'),
    )
  }
}

function buildCurvedFloristLeaves(
  id: string,
  stemCurve: T.CatmullRomCurve3,
  len: number,
  lod: number,
  twist: number,
  stemNodes: Set<number>,
) {
  const b = new Petals()
  const high = lod === 0,
    low = lod === 2
  const fam = detectFoliageFamily(id)
  const f = species(id)
  // Uniform botanical scale (never stretched vertically by len!)
  const sc = T.MathUtils.clamp(0.74 + 0.16 * len, 0.72, 0.94)
  const seed = twist * 4.1 + len * 11.7
  const rotFrame = new T.Quaternion()
  const nodeAt = (t: number) => {
    stemNodes.add(t)
    const pos = stemCurve.getPoint(t)
    const tang = stemCurve.getTangent(t).normalize()
    rotFrame.setFromUnitVectors(up, tang)
    return { pos, rot: rotFrame.clone() }
  }

  if (fam === 'minimal') {
    const c0 = C(f.primaryColorHex).multiplyScalar(0.82)
    const c1 = C(f.secondaryGradientHex)
    const count = low ? 2 : 3
    for (let i = 0; i < count; i++) {
      const tNode = lerp(0.24, 0.56, count > 1 ? i / (count - 1) : 0.5)
      const { pos, rot } = nodeAt(tNode)
      const a = i * GOLDEN + twist + 0.4
      sculptLeafBlade(b, {
        origin: pos,
        angle: a,
        length: 0.155 * sc,
        width: (id === 'silver' ? 0.098 : 0.054) * sc,
        lift: 0.08 * sc,
        arch: 0.13,
        recurve: 0.07,
        fold: 0.24,
        twist: 0.18 * hashS(i * 2.1 + twist),
        point: id === 'silver' ? 0.44 : 0.9,
        cordate: id === 'silver' ? 0.45 : 0,
        waveAmp: high ? 0.1 : 0,
        waveSeed: i * 3.1 + twist,
        cBase: c0,
        cTip: c1,
        occ: 0.28,
        cols: high ? 6 : 4,
        rows: high ? 7 : 4,
        rot,
        kind: 1,
      })
    }
    return b.build()
  }

  if (fam === 'rose') {
    if (high && (id === 'rose' || id === 'austin')) prickles(b, stemCurve, seed)
    const nodes = low ? 3 : len > 0.85 ? 4 : 3
    for (let i = 0; i < nodes; i++) {
      const tNode = lerp(0.26, 0.68, nodes > 1 ? i / (nodes - 1) : 0.5)
      const { pos, rot } = nodeAt(tNode)
      const a = i * GOLDEN + twist * 0.7 + 0.25 * hashS(i * 3.1)
      const ca = cos(a),
        sa = sin(a)
      const petLen = (0.088 + 0.014 * hashS(i * 4.3)) * sc
      const petMid = V(ca * petLen * 0.55, 0.03 * sc, sa * petLen * 0.55)
        .applyQuaternion(rot)
        .add(pos)
      const petEnd = V(ca * petLen, 0.044 * sc, sa * petLen)
        .applyQuaternion(rot)
        .add(pos)
      tubePatch(b, [pos, petMid, petEnd], 0.011 * sc, 0.0055 * sc, 4, 2, mossDeep, mossMid, 2, 0.32)

      const cBase = foliage[i % 2],
        cTip = foliage[2 + (i % 2)]
      sculptLeafBlade(b, {
        origin: petEnd,
        angle: a,
        length: (0.205 + 0.028 * hashS(i * 5.7)) * sc,
        width: 0.094 * sc,
        lift: 0.055 * sc,
        arch: 0.18,
        recurve: 0.13,
        fold: 0.28,
        twist: 0.16 * hashS(i * 3.7),
        point: 0.78,
        serrateAmp: high ? 0.13 : 0.08,
        serrateFreq: 10,
        waveAmp: high ? 0.1 : 0,
        waveSeed: i * 4.3 + twist,
        cBase,
        cTip,
        occ: 0.24,
        cols: high ? 6 : 4,
        rows: high ? 20 : 5,
        rot,
        kind: 1,
      })

      if (!low) {
        const latNode = V(ca * petLen * 0.58, 0.032 * sc, sa * petLen * 0.58)
          .applyQuaternion(rot)
          .add(pos)
        for (const s of [-1, 1]) {
          sculptLeafBlade(b, {
            origin: latNode,
            angle: a + s * 1.12,
            length: 0.132 * sc,
            width: 0.065 * sc,
            lift: 0.038 * sc,
            arch: 0.16,
            recurve: 0.09,
            fold: 0.26,
            twist: s * 0.12,
            point: 0.76,
            serrateAmp: high ? 0.11 : 0,
            serrateFreq: 7,
            waveAmp: high ? 0.08 : 0,
            waveSeed: i * 7.1 + s,
            cBase,
            cTip,
            occ: 0.26,
            cols: high ? 5 : 3,
            rows: high ? 14 : 4,
            rot,
            kind: 1,
          })
        }
      }
    }
    return b.build()
  }

  if (fam === 'monocot') {
    const broadTulip = id === 'tulip' || f.form === 'spathe' || f.form === 'orchid'
    const sword = f.form === 'iris' || id === 'gladiolus' || id === 'narcissus' || id === 'hyacinth'
    const count = f.form === 'orchid' ? 3 : low ? 3 : 4
    for (let i = 0; i < count; i++) {
      const tNode = lerp(0.2, 0.56, count > 1 ? i / (count - 1) : 0.4)
      const { pos, rot } = nodeAt(tNode)
      const a = i * (sword ? PI + 0.28 : 2.25) + twist * 0.6
      const c0 = broadTulip ? glaucousDeep : foliage[0]
      const c1 = broadTulip ? glaucousLight : foliage[2]
      sculptLeafBlade(b, {
        origin: pos,
        angle: a,
        length: (sword ? 0.41 : broadTulip ? 0.34 : 0.31) * sc,
        width: (sword ? 0.054 : broadTulip ? 0.083 : 0.067) * sc * (1 + 0.18 * hashS(i + seed)),
        lift: (sword ? 0.33 : 0.21 + 0.074 * hashS(seed + i * 3)) * sc,
        arch: sword ? 0.12 : 0.21,
        recurve: sword ? 0.07 : 0.16,
        fold: 0.34,
        sheath: 0.55,
        twist: broadTulip ? 0.56 * hashS(i * 2.9 + seed) : 0.25 * hashS(i * 3.3 + seed),
        point: f.form === 'orchid' ? 0.52 : 0.96,
        lobeAmp: id === 'tulip' ? 0.08 : 0,
        lobeFreq: 3.5,
        waveAmp: high ? 0.12 : 0,
        waveSeed: i * 5.1 + twist,
        cBase: c0,
        cTip: c1,
        occ: 0.26,
        cols: high ? 7 : 4,
        rows: high ? 16 : 6,
        rot,
        kind: 1.25,
      })
    }
    return b.build()
  }

  if (fam === 'linear') {
    const pairs = low ? 2 : 3
    for (let pIdx = 0; pIdx < pairs; pIdx++) {
      const tNode = lerp(0.24, 0.64, pairs > 1 ? pIdx / (pairs - 1) : 0.5)
      const { pos, rot } = nodeAt(tNode)
      const baseA = pIdx * 1.58 + twist * 0.7 + 0.2
      for (const s of [-1, 1]) {
        const a = baseA + (s > 0 ? 0 : PI) + 0.1 * hashS(pIdx * 3 + s)
        sculptLeafBlade(b, {
          origin: pos,
          angle: a,
          length: (id === 'pink' ? 0.25 : 0.21) * sc,
          width: (id === 'lav' || id === 'wax' ? 0.028 : 0.036) * sc,
          lift: 0.14 * sc,
          arch: 0.18,
          recurve: id === 'pink' ? 0.22 : 0.1,
          fold: 0.28,
          sheath: 0.35,
          twist: 0.12 * s,
          point: 1.08,
          cBase: glaucousDeep,
          cTip: glaucousLight,
          occ: 0.24,
          cols: 4,
          rows: high ? 8 : 5,
          rot,
          kind: 1,
        })
      }
    }
    return b.build()
  }

  if (fam === 'broad') {
    const count = low ? 3 : 4
    const smoothEdge = id === 'gardenia' || id === 'lilac'
    for (let i = 0; i < count; i++) {
      const tNode = id === 'hydra' ? 0.4 + 0.29 * floor(i / 2) : lerp(0.3, 0.705, i / (count - 1))
      const variation = hashS(seed + i * 3.43)
      const { pos, rot } = nodeAt(tNode)
      const a =
        (id === 'hydra' ? (i % 2) * PI + floor(i / 2) * 1.57 : i * GOLDEN) +
        twist * 0.94 +
        0.2 +
        0.24 * variation
      const ca = cos(a),
        sa = sin(a)
      const petEnd = V(ca * 0.058 * sc, 0.03 * sc, sa * 0.058 * sc)
        .applyQuaternion(rot)
        .add(pos)
      if (!low) {
        const elbow = pos
          .clone()
          .lerp(petEnd, 0.48)
          .addScaledVector(stemCurve.getTangent(tNode), 0.008 * sc)
        tubePatch(
          b,
          [pos, elbow, petEnd],
          0.009 * sc,
          0.0045 * sc,
          6,
          high ? 4 : 2,
          C('#405129'),
          C('#748743'),
          2,
          0.19,
        )
      }
      sculptLeafBlade(b, {
        origin: low ? pos : petEnd,
        angle: a,
        length: (0.259 + 0.048 * variation) * sc * (id === 'sun' && i === count - 1 ? 0.76 : 1),
        width: (0.097 + 0.02 * hashS(seed + 4.11 * i)) * sc,
        lift: (0.05 + 0.069 * hashS(i * 3.71 + seed)) * sc,
        arch: 0.2 + 0.055 * variation,
        recurve: 0.22 + 0.096 * variation,
        fold: 0.22 + 0.11 * variation,
        twist: 0.36 * hashS(i * 2.5 + seed),
        point: 0.67,
        cordate: id === 'sun' || id === 'lilac' ? 0.56 : 0,
        serrateAmp: smoothEdge ? 0 : high ? 0.097 : 0.04,
        serrateFreq: 12,
        waveAmp: high ? 0.16 : 0.06,
        waveSeed: i * 3.7 + seed,
        cBase: C('#233e26'),
        cTip: C('#739343').lerp(C('#a7ad50'), 0.38 + 0.32 * variation),
        occ: 0.32,
        cols: high ? 8 : 4,
        rows: high ? 24 : 6,
        rot,
        kind: 1,
      })
    }
    return b.build()
  }

  // 'lobed': Pinnatifid / scalloped cottage-garden leaves
  const count = low ? 3 : 4
  for (let i = 0; i < count; i++) {
    const tNode = lerp(0.25, 0.66, count > 1 ? i / (count - 1) : 0.5)
    const { pos, rot } = nodeAt(tNode)
    const a = i * GOLDEN + twist * 0.65
    const ca = cos(a),
      sa = sin(a)
    const petEnd = V(ca * 0.048 * sc, 0.026 * sc, sa * 0.048 * sc)
      .applyQuaternion(rot)
      .add(pos)
    if (!low) {
      tubePatch(b, [pos, petEnd], 0.011 * sc, 0.0068 * sc, 4, 1, mossDeep, mossMid, 2, 0.3)
    }
    sculptLeafBlade(b, {
      origin: low ? pos : petEnd,
      angle: a,
      length: (0.25 + 0.036 * hashS(i * 7.1)) * sc,
      width: 0.102 * sc,
      lift: 0.105 * sc,
      arch: 0.18,
      recurve: 0.13,
      fold: 0.25,
      twist: 0.16 * hashS(i * 3.1),
      point: 0.76,
      lobeAmp: 0.22,
      lobeFreq: 4.5,
      waveAmp: high ? 0.1 : 0,
      waveSeed: i * 4.9 + twist,
      cBase: foliage[i % 2],
      cTip: foliage[2 + (i % 2)],
      occ: 0.24,
      cols: high ? 6 : 4,
      rows: high ? 10 : 6,
      rot,
      kind: 1,
    })
  }
  return b.build()
}

export function florist(p: T.Group, id: string, end: T.Vector3, lod: number, twist = 0, slot = 0) {
  const g = group(p),
    len = max(0.18, end.length()),
    direction = end.lengthSq() > 1e-8 ? end.clone().normalize() : V(0, 1, 0)
  g.quaternion.setFromUnitVectors(up, direction)

  const f = species(id),
    r = size(id),
    axis = upright(id),
    curv = f.stemCurvature

  // Compute botanical lean & local gravity sag vector so leaning stems arch naturally under bloom weight
  const lean = acos(T.MathUtils.clamp(direction.y, -1, 1))
  const sinLean = sin(lean)
  const localDown = V(0, -1, 0).applyQuaternion(g.quaternion.clone().invert())
  const sagDir = V(localDown.x, 0, localDown.z)
  const phase = slot * GOLDEN + twist
  const swayA = twist + 0.42 + 0.56 * sin(phase)
  if (sagDir.lengthSq() > 1e-6) sagDir.normalize()
  else sagDir.set(cos(swayA), 0, sin(swayA))

  const headWeight =
    f.role === 'focal' ? 0.115 : f.role === 'mass' ? 0.095 : f.role === 'line' ? 0.065 : 0.055
  const sagAmp = sinLean * min(1.15, len) * headWeight

  // Place & orient the single bloom (strictly 1 stem = 1 flower, NO extra auto-buds!)
  // Natural gravity nod: leaning blooms gently nod with gravity + subtle organic asymmetry
  const bloom = obj(g, head(id, lod), botanic, 0, len, 0)
  bloom.rotation.order = 'YXZ'
  const nodBase = axis ? 0.045 : id === 'tulip' ? 0.44 : id === 'sun' ? 0.62 : 0.56
  const gravityNod = (axis ? 0.14 : 0.34) * sinLean
  const organicTiltJitter = 0.06 * hashS(twist * 11.3 + len * 7.1)
  const tilt = nodBase + gravityNod + organicTiltJitter
  const nodRoll = 0.07 * sinLean * hashS(twist * 5.7 + 1.9)
  bloom.rotation.set(tilt, twist, nodRoll, 'YXZ')
  bloom.scale.setScalar(r)

  const bloomAxis = V(0, 1, 0).applyQuaternion(bloom.quaternion)
  const socketOffset = pedicelSocketY(id) * r
  const socketTip = V(0, len, 0).addScaledVector(bloomAxis, axis ? 0.006 : socketOffset + 0.012)
  const neckApproach = socketTip
    .clone()
    .addScaledVector(bloomAxis, -max(0.055, r * 0.36))
    .lerp(V(0, len * 0.8, 0), 0.36)

  // Supple calligraphic S-arch + subtle botanical weight sag along the stem curve
  const amp = curv * min(1.22, len)
  const perpSag = V(-sagDir.z, 0, sagDir.x)
  const sSign = hashS(twist * 3.7 + 0.5) >= 0 ? 1 : -1
  const lowerBelly = V(
    cos(swayA) * amp * 0.52 - sagDir.x * sagAmp * 0.25 + perpSag.x * amp * 0.18 * sSign,
    len * 0.27,
    sin(swayA) * amp * 0.28 - sagDir.z * sagAmp * 0.25 + perpSag.z * amp * 0.18 * sSign,
  )
  const midInflect = V(
    -cos(swayA) * amp * 0.41 - sagDir.x * sagAmp * 0.65 - perpSag.x * amp * 0.14 * sSign,
    len * 0.54,
    -sin(swayA) * amp * 0.14 - sagDir.z * sagAmp * 0.65 - perpSag.z * amp * 0.14 * sSign,
  )
  const upperCounter = neckApproach
    .clone()
    .add(
      V(
        -cos(swayA) * amp * 0.36 - sagDir.x * sagAmp * 0.45,
        0,
        -sin(swayA) * amp * 0.28 - sagDir.z * sagAmp * 0.45,
      ),
    )
  upperCounter.y = max(len * 0.72, min(len * 0.92, clamp01(upperCounter.y / len) * len))

  // Spread stems across the vase mouth in its horizontal plane. Transform
  // back to stem-local space so the blossom and editing handle stay fixed.
  const entry = V(
    0.069 * direction.x + 0.029 * cos(phase),
    0,
    0.069 * direction.z + 0.029 * sin(phase),
  ).applyQuaternion(g.quaternion.clone().invert())
  const cutBase = entry.clone().addScaledVector(localDown, 0.145)
  lowerBelly.addScaledVector(entry, 0.72)
  midInflect.addScaledVector(entry, 0.32)
  const stemCurve = new T.CatmullRomCurve3([
    cutBase,
    entry,
    lowerBelly,
    midInflect,
    upperCounter,
    socketTip,
  ])
  const nodes = new Set<number>()
  const leafGeo = buildCurvedFloristLeaves(id, stemCurve, len, lod, twist, nodes)
  const stemGeo = stemGeometry(id, stemCurve, [...nodes], lod, true, phase)
  const mesh = obj(g, stemGeo, stemMaterial)
  mesh.userData.unique = true
  const l = obj(g, leafGeo, botanic)
  l.userData.unique = true
  l.name = 'stem-foliage'
  mesh.name = 'cut-stem'
  bloom.name = 'bloom'

  return g
}

export function field(p: T.Group, id: string, lod: number, count: number) {
  const m = new T.InstancedMesh(head(id, lod), botanic, count)
  m.receiveShadow = true
  m.castShadow = true
  p.add(m)
  return m
}

export function bush(
  p: T.Group,
  id: string,
  count: number,
  radius: number,
  h: number,
  lod = 2,
  wild = false,
  fixedPlot = false,
) {
  const study = fixedPlot && studySpecies(id)
  const m = field(p, id, lod, count),
    l = new T.InstancedMesh(fixedPlot ? plotLeaves(id, lod) : leaves(id, lod), fieldLeaves, count),
    st = new T.InstancedMesh(fieldStem(id, lod, l.geometry), stemMaterial, count)
  m.userData.stemLeaves = l
  if (!wild) m.userData.planter = { id, h }
  if (study) m.material = studyMaterial()
  l.receiveShadow = true
  l.castShadow = false
  st.receiveShadow = true
  st.castShadow = false
  p.add(l, st)

  const baseF: T.Matrix4[] = []
  const baseL: T.Matrix4[] = []
  const baseS: T.Matrix4[] = []
  const heads: T.Vector3[] = []
  const bases: T.Vector3[] = []

  const o = new T.Object3D()
  const isUp = upright(id)
  const phase = p.position.x * 36.1 + p.position.z * 47.1
  const plant = species(id)
  const flexible = plant.role === 'filler' || plant.role === 'line'
  for (let i = 0; i < count; i++) {
    const seed = phase + i * 11.78 + plant.no * 3.617
    let a = i * 2.3999 + (wild ? phase + 0.31 * sin(i * 37 + phase) : 0),
      frac = sqrt(i / count),
      r = radius * frac * (wild ? 1 + 0.17 * cos(phase + 7 * i) : 1),
      x = cos(a) * r,
      z = sin(a) * r
    if (wild) {
      if (i === 0) {
        r = 0
        x = 0
        z = 0
      } else {
        // Space remaining flowers naturally across the radius so each is easy to aim at individually
        a = ((i - 1) * TAU) / max(1, count - 1) + phase * 0.37 + 0.33 * hashS(seed + 1)
        r = radius * (0.39 + 0.49 * hash01(seed + 2))
        x = cos(a) * r
        z = sin(a) * r
      }
      // Reposition the entire stem, bloom and leaf instance together.
      for (let j = 0; j < 32 && solidAt(p.position.x + x, p.position.z + z, 0.291); j++) {
        a += 2.399963
        if (j % 8 === 7) r *= 0.66
        x = cos(a) * r
        z = sin(a) * r
      }
    }
    const spread = !wild && !isUp && count <= 5
    if (spread && i > 0) {
      a = ((i - 1) * 2 * Math.PI) / (count - 1) + 0.586
      x = radius * cos(a)
      z = radius * sin(a)
    }
    let y = spread
      ? h * (i === 0 ? 1.13 : 0.776 + 0.053 * cos(9 * i))
      : h * (1 - 0.29 * frac + 0.12 * cos(i * 57))
    // Each stem leans out of its own root, with a shared bias towards the light.
    // Pick a clear root independently of the bloom, even on sloping ground.
    let rootX = x * 0.615,
      rootZ = z * 0.615
    if (wild) {
      const lean = a + hashS(seed + 3) * 1.35
      const span = h * (0.073 + (flexible ? 0.24 : 0.19) * hash01(seed + 4))
      rootX = x - span * cos(lean) - h * 0.038
      rootZ = z - span * sin(lean) + h * 0.051
      if (solidAt(p.position.x + rootX, p.position.z + rootZ, 0.26)) {
        rootX = x
        rootZ = z
      }
    }
    const floor = wild ? ground(p.position.x + rootX, p.position.z + rootZ) - p.position.y : 0
    const vigor = hashS(seed + 5)
    if (wild) y = floor + h * (i === 0 ? 0.95 + 0.12 * vigor : 0.86 + 0.235 * vigor)

    const fScale =
      size(id) *
      (wild ? 0.655 + 0.075 * vigor + 0.082 * hashS(seed + 6) : 1) *
      (lod === 1 ? (spread ? 0.611 : 0.72) : 1) *
      (0.92 + 0.14 * sin(34 * i))

    o.position.set(x, y, z)
    if (wild) {
      // Keep a loose opening towards the path through the middle of each bed.
      const lead = fixedPlot && i === 0
      const facing = lead ? 0.62 * hashS(seed + 7) : Math.PI / 2 - a + 0.94 * hashS(seed + 7)
      const pitch = isUp ? 0.18 : id === 'sun' ? 0.93 : id === 'hydra' ? 0.34 : 0.57
      o.rotation.set(
        pitch * (1 + (lead ? 0.22 : 0.53) * hashS(seed + 8)),
        facing,
        0.24 * hashS(seed + 9),
        'YXZ',
      )
    } else if (spread)
      o.rotation.set(i === 0 ? 0.271 : 0.67 + 0.15 * sin(a), Math.PI / 2 - a, 0.092 * cos(a), 'YXZ')
    else o.rotation.set(isUp ? 0.048 : 0.72 + sin(a) * 0.25, a, -0.21 * cos(a), 'YXZ')
    o.scale.setScalar(fScale)
    if (study) studyPose(id, o, i, phase)
    o.updateMatrix()
    m.setMatrixAt(i, o.matrix)
    baseF.push(o.matrix.clone())
    heads.push(V(x, y, z))

    const base = V(rootX, wild ? floor - 0.045 : 0, rootZ)
    bases.push(base.clone())
    const bloomUp = V(0, 1, 0).applyQuaternion(o.quaternion)
    const socket = isUp ? 0.005 : (pedicelSocketY(id) + 0.03) * o.scale.x
    const top = V(x, y, z).addScaledVector(bloomUp, socket)

    const stemDir = top.clone().sub(base)
    const stemLen = max(0.05, stemDir.length())
    const stemQuat = new T.Quaternion().setFromUnitVectors(up, stemDir.normalize())

    o.position.copy(base)
    o.quaternion.copy(stemQuat)
    // Shared local frame for the curved axis and all of its leaf nodes.
    o.rotateY(phase + i * GOLDEN + (wild ? 1.26 * hashS(seed + 10) : 0))
    const spreadScale =
      (study ? 0.96 : wild ? 0.748 : 0.83) *
      (1 + (wild ? 0.09 * vigor + 0.106 * hashS(seed + 11) : 0.106 * sin(phase * 3 + i * 9)))
    o.scale.set(spreadScale, stemLen, spreadScale)
    o.updateMatrix()
    st.setMatrixAt(i, o.matrix)
    baseS.push(o.matrix.clone())
    l.setMatrixAt(i, o.matrix)
    baseL.push(o.matrix.clone())
  }
  m.instanceMatrix.needsUpdate = true
  l.instanceMatrix.needsUpdate = true
  st.instanceMatrix.needsUpdate = true

  m.userData.foliage = l
  m.userData.stems = st
  m.userData.baseF = baseF
  m.userData.baseL = baseL
  m.userData.baseS = baseS
  m.userData.heads = heads
  m.userData.bases = bases
  return m
}
