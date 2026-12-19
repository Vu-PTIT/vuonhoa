import * as T from 'three'
import { V, PI, TAU, up } from '../world/shapes'
import { species } from './profiles'
import type { Petals } from './plant'

const { sin, cos, abs, sqrt, pow, min, max, log } = Math
const GOLDEN = 2.39996323

type MetaVertex = [T.Vector3, T.Color, number, number]
interface Builder {
  patch(cols: number, rows: number, fn: (u: number, t: number) => MetaVertex): void
  bead(
    origin: T.Vector3,
    radius: number,
    height: number,
    color: T.Color,
    segments?: number,
    kind?: number,
    occlusion?: number,
  ): void
}

const cl = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, x: number) => {
  const t = cl((x - a) / (b - a || 1e-6))
  return t * t * (3 - 2 * t)
}
const spow = (x: number, p: number) => pow(max(0, x), p)
const ssqrt = (x: number) => sqrt(max(0, x))

const C = (hex: string) => new T.Color(hex)
const blend = (a: T.Color, b: T.Color, t: number) => a.clone().lerp(b, cl(t))
const tint = (c: T.Color, k: number) => c.clone().multiplyScalar(k)

const gold = C('#f7bc28'),
  pollen = C('#ffe26a'),
  amber = C('#df7a16'),
  wine = C('#52112a'),
  plumBlack = C('#1c0a22'),
  cream = C('#fffaf0'),
  ivory = C('#fff5df'),
  sepalDeep = C('#2b5c30'),
  sepalMid = C('#477c38'),
  sepalFresh = C('#6fa348'),
  sepalSage = C('#5f806b'),
  woodBark = C('#5b412e'),
  scalyBrown = C('#4b2926'),
  royalBlue = C('#2238c8'),
  dewColor = C('#eefaff')

const radial = (a: number, r: number, h: number) => V(r * cos(a), h, r * sin(a))

function unitDir(v: T.Vector3): T.Vector3 {
  const len = v.length()
  return len > 1e-6 ? v.clone().divideScalar(len) : V(0, 1, 0)
}

function orientTo(dir: T.Vector3): T.Quaternion {
  const d = unitDir(dir)
  if (d.y < -0.9999) return new T.Quaternion(1, 0, 0, 0)
  return new T.Quaternion().setFromUnitVectors(up, d)
}

function basis(dir: T.Vector3): [T.Vector3, T.Vector3, T.Vector3] {
  const axis = unitDir(dir)
  const ref = abs(axis.y) > 0.92 ? V(1, 0, 0) : up
  const right = unitDir(V().crossVectors(axis, ref))
  const fwd = unitDir(V().crossVectors(right, axis))
  return [axis, right, fwd]
}

function tubeSeg(
  b: Builder,
  p0: T.Vector3,
  p1: T.Vector3,
  r0: number,
  r1: number,
  c0: T.Color,
  c1: T.Color,
  segs: number,
  kind = 2,
  occ = 0.2,
) {
  const delta = p1.clone().sub(p0)
  if (delta.lengthSq() < 1e-8) delta.set(0, 1e-3, 0)
  const [, right, fwd] = basis(delta)
  const ra = max(0.002, r0),
    rb = max(0.002, r1)
  b.patch(max(3, segs), 1, (u, t) => {
    const ang = PI * u,
      r = mix(ra, rb, t)
    const pos = p0
      .clone()
      .addScaledVector(delta, t)
      .addScaledVector(right, r * cos(ang))
      .addScaledVector(fwd, r * sin(ang))
    return [pos, blend(c0, c1, t), occ * (1 - 0.35 * t), kind]
  })
}

function curveTube(
  b: Builder,
  pts: T.Vector3[],
  rBase: number,
  rTip: number,
  cBase: T.Color,
  cTip: T.Color,
  radialSegs: number,
  lenSegs: number,
  kind = 2,
  occ = 0.2,
  bulge = 0,
) {
  const curve = new T.CatmullRomCurve3(pts)
  const frames = curve.computeFrenetFrames(max(2, lenSegs), false)
  const ra = max(0.002, rBase),
    rb = max(0.002, rTip)
  b.patch(max(3, radialSegs), max(2, lenSegs), (u, t) => {
    const idx = min(lenSegs, Math.round(t * lenSegs))
    const N = frames.normals[idx],
      B = frames.binormals[idx]
    const center = curve.getPoint(t)
    const ang = PI * u
    const r = max(0.002, mix(ra, rb, t) * (1 + bulge * sin(PI * t)))
    const pos = center
      .clone()
      .addScaledVector(N, r * cos(ang))
      .addScaledVector(B, r * sin(ang))
    return [pos, blend(cBase, cTip, t), occ * (1 - 0.4 * t), kind]
  })
}

function dewdrop(b: Builder, pos: T.Vector3, normal: T.Vector3, r: number, near: boolean) {
  if (!near) return
  const q = orientTo(normal)
  const rr = max(0.004, r)
  b.patch(8, 5, (u, t) => {
    const phi = PI * (0.06 + 0.88 * t),
      th = PI * u
    const sr = sin(phi) * rr
    const local = V(sr * cos(th), rr * (0.58 - 0.62 * cos(phi)), sr * sin(th)).applyQuaternion(q)
    return [local.add(pos), dewColor.clone(), 0.0, 4]
  })
}

interface PetalSpec {
  origin: T.Vector3
  angle: number
  length: number
  width: number
  widestAt?: number
  claw?: number
  tipPoint?: number
  notch?: number
  teeth?: number
  lift?: number
  arch?: number
  recurve?: number
  incurve?: number
  cup?: number
  involute?: number
  keel?: number
  ruffle?: number
  ruffleFreq?: number
  pleats?: number
  pleatAmp?: number
  twist?: number
  rot?: T.Quaternion
  baseColor: T.Color
  midColor: T.Color
  tipColor: T.Color
  edgeColor?: T.Color
  blotchColor?: T.Color
  blotchSize?: number
  stripeColor?: T.Color
  stripeAmp?: number
  occBase?: number
  occTip?: number
  kind?: number
  cols: number
  rows: number
}

function petal(b: Builder, s: PetalSpec) {
  const widest = cl(s.widestAt ?? 0.54, 0.2, 0.86)
  const skew = log(0.5) / log(widest)
  const claw = max(0.04, s.claw ?? 0.14)
  const point = cl(s.tipPoint ?? 0.55, 0, 1.2)
  const notch = s.notch ?? 0
  const teeth = s.teeth ?? 0
  const lift = s.lift ?? 0.25
  const arch = s.arch ?? 0.14
  const recurve = s.recurve ?? 0
  const incurve = s.incurve ?? 0
  const cup = s.cup ?? 0.24
  const involute = s.involute ?? 0
  const keel = s.keel ?? 0
  const ruffle = s.ruffle ?? 0
  const rFreq = s.ruffleFreq ?? 9
  const pleats = s.pleats ?? 0
  const pleatAmp = s.pleatAmp ?? 0.03
  const twist = s.twist ?? 0
  const occ0 = s.occBase ?? 0.36
  const occ1 = s.occTip ?? 0.06
  const kind = s.kind ?? 0
  const ca = cos(s.angle),
    sa = sin(s.angle)

  b.patch(max(2, s.cols), max(2, s.rows), (u, t) => {
    const au = ssqrt(u * u + 0.006) - 0.077
    const bell = sin(PI * spow(cl(t, 0.0005, 0.9995), skew))
    const sil = max(0.02, claw * (1 - t) * (1 - 0.5 * t) + spow(bell, 0.38 + 0.72 * point))
    const halfW = max(0.002, s.width * sil)

    let tipMod = 1 - (1 - min(1, point)) * 0.13 * u * u * t * t
    if (notch !== 0) {
      const nMask = smooth(0.68, 1.0, t)
      tipMod -= notch * nMask * expNotch(u, teeth)
    }

    const reachBase = s.length * t * tipMod
    const hookIn = incurve * spow(t, 2.2) * s.length
    const hookOut = recurve * spow(t, 2.1) * s.length
    const d = reachBase - hookIn * 0.58 + hookOut * 0.22

    let latW = u * halfW
    let cupY = cup * halfW * u * u * (0.35 + 0.65 * sin(PI * min(1, t * 1.1)))
    if (involute > 0.05) {
      const inv = involute * (0.28 + 0.72 * smooth(0.08, 0.75, t))
      const phi = u * inv
      latW = (halfW / inv) * sin(phi)
      cupY = (halfW / inv) * (1 - cos(phi)) * 0.95
    }

    const keelY = keel * s.width * au * sin(PI * t)
    const pleatY = pleats > 0 ? pleatAmp * s.width * cos(pleats * PI * u) * smooth(0.15, 0.95, t) : 0
    const edgeMask = smooth(0.35, 1.0, abs(u)) * smooth(0.22, 1.0, t)
    const rufY = ruffle * s.width * sin(rFreq * u + s.angle * 1.7 + t * 3.1) * edgeMask

    const y =
      t * lift +
      arch * s.length * sin(PI * t) +
      hookIn * 0.75 -
      hookOut * 0.85 +
      cupY +
      keelY +
      pleatY +
      rufY +
      twist * halfW * u * t

    const q = V(d * ca - latW * sa, y, d * sa + latW * ca)
    if (s.rot) q.applyQuaternion(s.rot)
    q.add(s.origin)

    let col =
      t < 0.48
        ? blend(s.baseColor, s.midColor, t / 0.48)
        : blend(s.midColor, s.tipColor, (t - 0.48) / 0.52)
    if (s.edgeColor) {
      const rim = smooth(0.7, 1.0, max(abs(u) * 0.92, t))
      col = blend(col, s.edgeColor, rim * 0.65)
    }
    if (s.blotchColor && s.blotchSize) {
      const rBlotch = ssqrt(t * t + 0.28 * u * u)
      const bMask = 1 - smooth(s.blotchSize * 0.45, s.blotchSize, rBlotch)
      if (bMask > 0.001) col = blend(col, s.blotchColor, bMask * 0.92)
    }
    if (s.stripeColor && s.stripeAmp) {
      const st = (1 - smooth(0.0, 0.36, abs(u))) * (0.5 + 0.5 * cos(u * 26)) * (1 - 0.35 * t)
      col = blend(col, s.stripeColor, st * s.stripeAmp)
    }
    const veinTone = 0.96 + 0.05 * cos(u * 14 + t * 2)
    col.multiplyScalar(veinTone)

    const occ = cl(mix(occ0, occ1, spow(t, 0.78)) * (1 - 0.18 * u * u), 0, 0.85)
    return [q, col, occ, kind]
  })
}

function expNotch(u: number, teeth: number): number {
  if (teeth <= 1) return max(0, 1 - min(1, (u * 3.1) ** 2))
  return 0.5 - 0.5 * cos(teeth * PI * u)
}

function receptacle(
  b: Builder,
  y0: number,
  height: number,
  rStem: number,
  rTop: number,
  belly: number,
  cols: number,
  rows: number,
  ribs = 5,
  c0 = sepalDeep,
  c1 = sepalMid,
) {
  b.patch(max(5, cols), max(2, rows), (u, t) => {
    const ang = PI * u
    const swell = sin(PI * spow(t, 0.72)) * belly
    const rib = ribs > 0 ? 1 + 0.055 * cos(ribs * ang) * sin(PI * t) : 1
    const r = max(0.004, (mix(rStem, rTop, smooth(0, 1, t)) + swell) * rib)
    const col = blend(c0, c1, 0.2 + 0.8 * t)
    return [radial(ang, r, y0 + height * t), col, mix(0.42, 0.28, t), 1]
  })
}

function sepals(
  b: Builder,
  count: number,
  rBase: number,
  yBase: number,
  len: number,
  wid: number,
  style: 'reflexed' | 'cupped' | 'imbricated' | 'scaly' | 'star',
  lod: number,
  rings = 1,
  phase = 0.3,
) {
  const cols = lod === 0 ? 6 : lod === 2 ? 2 : 4
  const rows = lod === 0 ? 6 : lod === 2 ? 2 : 4
  for (let ring = 0; ring < rings; ring++) {
    const rf = ring / max(1, rings - 1 || 1)
    const cnt = style === 'scaly' ? count + ring * 2 : count
    for (let i = 0; i < cnt; i++) {
      const a = phase + (i * TAU) / cnt + ring * (PI / cnt)
      const rr = rBase * (1 + 0.26 * ring)
      const yy = yBase + (style === 'scaly' ? 0.075 * ring : -0.025 * ring)
      const cBase = style === 'scaly' ? sepalDeep : sepalDeep
      const cMid = style === 'scaly' ? sepalMid : sepalMid
      const cTip = style === 'scaly' ? scalyBrown : sepalFresh
      petal(b, {
        origin: radial(a, rr, yy),
        angle: a,
        length: len * (style === 'scaly' ? 0.85 + 0.22 * rf : 1 - 0.14 * ring),
        width: wid * (1 - 0.1 * ring),
        widestAt: style === 'cupped' ? 0.52 : 0.32,
        claw: 0.36,
        tipPoint: style === 'cupped' ? 0.35 : 0.98,
        lift:
          style === 'reflexed'
            ? -0.06
            : style === 'cupped'
              ? 0.22
              : style === 'scaly'
                ? 0.24
                : style === 'star'
                  ? 0.04
                  : 0.1,
        arch: style === 'reflexed' ? 0.12 : 0.08,
        recurve: style === 'reflexed' ? 0.38 : style === 'star' ? 0.14 : 0.04,
        incurve: style === 'cupped' || style === 'scaly' ? 0.16 : 0,
        cup: style === 'cupped' ? 0.36 : 0.2,
        keel: -0.14,
        twist: style === 'reflexed' ? 0.12 * sin(i * 2.7) : 0,
        baseColor: cBase,
        midColor: cMid,
        tipColor: cTip,
        edgeColor: style === 'scaly' ? scalyBrown : undefined,
        occBase: 0.48,
        occTip: 0.16,
        kind: 1,
        cols,
        rows,
      })
    }
  }
}

function capitulumDisc(
  b: Builder,
  yCenter: number,
  radius: number,
  domeH: number,
  cCore: T.Color,
  cMid: T.Color,
  cRim: T.Color,
  lod: number,
) {
  const near = lod === 0,
    far = lod === 2
  b.patch(near ? 20 : far ? 8 : 12, near ? 6 : 3, (u, t) => {
    const ang = PI * u
    const r = max(0.003, radius * (0.04 + 0.96 * t))
    const h = yCenter + domeH * ssqrt(1 - 0.92 * t * t)
    const col = t < 0.5 ? blend(cCore, cMid, t * 2) : blend(cMid, cRim, (t - 0.5) * 2)
    return [radial(ang, r, h), col, mix(0.45, 0.18, t), 3]
  })
  const count = far ? 10 : near ? 64 : 26
  const seg = near ? 5 : 4
  for (let i = 0; i < count; i++) {
    const f = (i + 0.5) / count
    const rt = ssqrt(f)
    const r = radius * 0.93 * rt
    const a = i * GOLDEN
    const h = yCenter + domeH * ssqrt(1 - 0.88 * rt * rt) + 0.015
    const col = rt < 0.38 ? cCore : rt < 0.74 ? blend(cMid, cRim, (rt - 0.38) / 0.36) : pollen
    const fr = radius * (far ? 0.16 : near ? 0.088 : 0.12) * (0.85 + 0.25 * rt)
    b.bead(radial(a, r, h), fr, fr * 1.15, col, seg, 3, mix(0.42, 0.12, rt))
  }
}

function versatileStamen(
  b: Builder,
  pBase: T.Vector3,
  pMid: T.Vector3,
  pTip: T.Vector3,
  rFil: number,
  cFilBase: T.Color,
  cFilTip: T.Color,
  antherLen: number,
  antherR: number,
  cAnther: T.Color,
  lod: number,
) {
  const near = lod === 0,
    far = lod === 2
  if (far) {
    tubeSeg(b, pBase, pTip, rFil, rFil * 0.7, cFilBase, cFilTip, 3, 2, 0.22)
    b.bead(pTip, antherR * 1.2, antherLen * 0.5, cAnther, 4, 3, 0.1)
    return
  }
  curveTube(b, [pBase, pMid, pTip], rFil, rFil * 0.62, cFilBase, cFilTip, near ? 6 : 4, near ? 6 : 3, 2, 0.2)
  const dir = unitDir(pTip.clone().sub(pMid))
  const [, right, fwd] = basis(dir)
  const cross = unitDir(right.clone().addScaledVector(fwd, 0.35))
  const a0 = pTip.clone().addScaledVector(cross, -antherLen * 0.5)
  const a1 = pTip.clone().addScaledVector(cross, antherLen * 0.5)
  curveTube(
    b,
    [a0, pTip.clone().addScaledVector(dir, antherR * 0.45), a1],
    antherR * 0.75,
    antherR * 0.75,
    cAnther,
    blend(cAnther, pollen, 0.35),
    near ? 6 : 4,
    3,
    3,
    0.1,
    0.35,
  )
}

// ============================================================================
// 1. DOUBLE FORM (peony, ranunculus, austin, dahlia, mum, marigold, zinnia, straw, gardenia)
// ============================================================================
function sculptDouble(b: Builder, id: string, lo: T.Color, hi: T.Color, n: number, lod: number) {
  const near = lod === 0,
    far = lod === 2
  const cx = near ? 9 : far ? 3 : 5
  const cy = near ? 9 : far ? 3 : 5

  if (id === 'peony') {
    receptacle(b, -0.2, 0.2, 0.048, 0.2, 0.07, near ? 12 : 6, near ? 4 : 2, 5)
    sepals(b, 5, 0.15, -0.03, 0.48, 0.24, 'cupped', lod, 1)
    const guards = far ? 6 : 9
    for (let i = 0; i < guards; i++) {
      const a = (i * TAU) / guards + 0.14 * sin(i * 3)
      petal(b, {
        origin: radial(a, 0.11, -0.01),
        angle: a,
        length: 0.96,
        width: 0.52,
        widestAt: 0.64,
        claw: 0.18,
        tipPoint: 0.14,
        notch: 0.05,
        teeth: 2,
        lift: 0.18 + 0.04 * cos(i * 2),
        arch: 0.18,
        recurve: 0.08,
        cup: 0.38,
        ruffle: 0.08,
        ruffleFreq: 8,
        baseColor: tint(lo, 0.88),
        midColor: blend(lo, hi, 0.52),
        tipColor: hi,
        edgeColor: blend(hi, cream, 0.45),
        occBase: 0.42,
        occTip: 0.06,
        cols: near ? 12 : far ? 4 : 7,
        rows: near ? 10 : far ? 3 : 6,
      })
    }
    const stamens = near ? 24 : far ? 6 : 12
    for (let i = 0; i < stamens; i++) {
      const a = (i * TAU) / stamens + 0.21
      const r0 = 0.19,
        r1 = 0.38 + 0.07 * sin(i * 5)
      const p0 = radial(a, r0, 0.05),
        p1 = radial(a, r1, 0.29 + 0.06 * cos(i * 3))
      if (!far) tubeSeg(b, p0, p1, 0.01, 0.007, amber, gold, 3, 2, 0.35)
      b.bead(p1, 0.028, 0.036, i % 2 ? gold : pollen, near ? 5 : 4, 3, 0.16)
    }
    const inner = near ? 34 : far ? 13 : 22
    for (let j = 0; j < inner; j++) {
      const t = j / inner
      const a = j * GOLDEN + 0.12 * sin(j * 4)
      petal(b, {
        origin: radial(a, 0.035 + 0.23 * t, 0.04 + 0.05 * (1 - t)),
        angle: a,
        length: 0.46 + 0.36 * t,
        width: 0.22 + 0.17 * t,
        widestAt: 0.72,
        claw: 0.12,
        tipPoint: 0.16,
        notch: 0.11,
        teeth: 3,
        lift: 0.62 - 0.34 * t,
        arch: 0.16,
        incurve: 0.26 * (1 - 0.65 * t),
        cup: 0.34,
        ruffle: 0.22,
        ruffleFreq: 13,
        twist: 0.15 * sin(j * 5),
        baseColor: tint(lo, 0.82),
        midColor: blend(lo, hi, 0.22 + 0.48 * t),
        tipColor: blend(lo, hi, 0.62 + 0.36 * t),
        edgeColor: blend(hi, cream, 0.35),
        occBase: mix(0.72, 0.42, t),
        occTip: mix(0.26, 0.08, t),
        cols: cx,
        rows: cy,
      })
    }
    dewdrop(b, radial(0.6, 0.68, 0.25), V(0.25, 0.94, 0.2), 0.038, near)
    dewdrop(b, radial(3.8, 0.56, 0.33), V(-0.2, 0.95, -0.18), 0.03, near)
    return
  }

  if (id === 'ranunculus') {
    receptacle(b, -0.19, 0.18, 0.044, 0.17, 0.05, near ? 10 : 6, near ? 4 : 2, 5)
    sepals(b, 5, 0.13, -0.02, 0.42, 0.17, 'reflexed', lod, 1)
    const total = near ? 54 : far ? 20 : 36
    for (let j = 0; j < total; j++) {
      const t = (j + 0.5) / total
      const st = spow(t, 0.85)
      const a = j * GOLDEN
      petal(b, {
        origin: radial(a, 0.02 + 0.17 * st, -0.02 + 0.09 * (1 - st)),
        angle: a,
        length: 0.26 + 0.68 * st,
        width: 0.15 + 0.31 * st,
        widestAt: 0.6,
        claw: 0.2,
        tipPoint: 0.12,
        lift: 0.68 - 0.52 * st,
        arch: 0.22,
        incurve: 0.46 - 0.24 * st,
        cup: 0.48 - 0.12 * st,
        ruffle: 0.045 * st,
        ruffleFreq: 9,
        baseColor: tint(lo, 0.86),
        midColor: blend(lo, hi, 0.18 + 0.56 * st),
        tipColor: blend(lo, hi, 0.45 + 0.55 * st),
        edgeColor: blend(hi, cream, 0.3 * st),
        occBase: mix(0.76, 0.34, st),
        occTip: mix(0.32, 0.06, st),
        cols: near ? 8 : far ? 3 : 5,
        rows: near ? 8 : far ? 3 : 5,
      })
    }
    dewdrop(b, radial(1.9, 0.62, 0.27), V(-0.2, 0.92, 0.32), 0.034, near)
    return
  }

  if (id === 'austin') {
    receptacle(b, -0.24, 0.23, 0.046, 0.18, 0.085, near ? 12 : 6, near ? 5 : 2, 5)
    sepals(b, 5, 0.14, -0.02, 0.58, 0.15, 'reflexed', lod, 1)
    const outer = near ? 14 : far ? 7 : 10
    for (let i = 0; i < outer; i++) {
      const t = i / outer
      const a = i * GOLDEN + 0.4
      petal(b, {
        origin: radial(a, 0.11 + 0.07 * t, -0.02),
        angle: a,
        length: 0.78 + 0.18 * t,
        width: 0.42 + 0.08 * t,
        widestAt: 0.62,
        claw: 0.2,
        tipPoint: 0.18,
        lift: 0.34 - 0.18 * t,
        arch: 0.2,
        recurve: 0.12 * t,
        incurve: 0.18 * (1 - t),
        cup: 0.42,
        ruffle: 0.06,
        baseColor: lo,
        midColor: blend(lo, hi, 0.45 + 0.25 * t),
        tipColor: blend(hi, cream, 0.25 * t),
        occBase: 0.48,
        occTip: 0.08,
        cols: near ? 10 : far ? 3 : 6,
        rows: near ? 9 : far ? 3 : 5,
      })
    }
    // Quartered Old-English rosette heart: 4 swirling sub-centers!
    const inner = near ? 32 : far ? 12 : 20
    for (let j = 0; j < inner; j++) {
      const qIdx = j % 4
      const kt = Math.floor(j / 4) / max(1, Math.ceil(inner / 4))
      const qAngle = (qIdx * TAU) / 4 + 0.32
      const subCenter = radial(qAngle, 0.19 + 0.04 * kt, 0.05)
      const localA = qAngle + kt * 3.8 + j * 1.65
      petal(b, {
        origin: subCenter.clone().add(radial(localA, 0.02 + 0.11 * kt, 0.02 * (1 - kt))),
        angle: localA,
        length: 0.26 + 0.28 * kt,
        width: 0.17 + 0.14 * kt,
        widestAt: 0.64,
        claw: 0.22,
        tipPoint: 0.2,
        lift: 0.56 - 0.24 * kt,
        arch: 0.18,
        incurve: 0.34 - 0.12 * kt,
        cup: 0.46,
        ruffle: 0.1,
        twist: 0.22 * (qIdx % 2 ? 1 : -1),
        baseColor: tint(lo, 0.84),
        midColor: blend(lo, hi, 0.15 + 0.45 * kt),
        tipColor: blend(lo, hi, 0.45 + 0.45 * kt),
        occBase: mix(0.75, 0.48, kt),
        occTip: mix(0.28, 0.1, kt),
        cols: near ? 8 : far ? 3 : 5,
        rows: near ? 8 : far ? 3 : 5,
      })
    }
    dewdrop(b, radial(2.6, 0.66, 0.24), V(-0.26, 0.91, 0.22), 0.034, near)
    return
  }

  if (id === 'dahlia') {
    receptacle(b, -0.2, 0.18, 0.048, 0.21, 0.06, near ? 12 : 6, near ? 4 : 2, 8)
    sepals(b, 8, 0.15, -0.03, 0.42, 0.14, 'imbricated', lod, far ? 1 : 2)
    const total = near ? 48 : far ? 20 : 34
    for (let j = 0; j < total; j++) {
      const t = (j + 0.4) / total
      const a = j * GOLDEN
      petal(b, {
        origin: radial(a, 0.03 + 0.17 * t, 0.08 * (1 - t)),
        angle: a,
        length: 0.32 + 0.66 * spow(t, 0.75),
        width: 0.14 + 0.17 * t,
        widestAt: 0.48,
        claw: 0.22,
        tipPoint: 0.82,
        lift: 0.72 - 0.68 * t,
        arch: 0.16,
        recurve: 0.12 * t,
        incurve: 0.18 * (1 - t),
        cup: 0.3,
        involute: 1.38 - 0.22 * t,
        baseColor: tint(lo, 0.82),
        midColor: blend(lo, hi, 0.25 + 0.5 * t),
        tipColor: blend(lo, hi, 0.6 + 0.4 * t),
        edgeColor: hi,
        occBase: mix(0.72, 0.34, t),
        occTip: mix(0.22, 0.05, t),
        cols: cx,
        rows: cy,
      })
    }
    dewdrop(b, radial(0.9, 0.62, 0.28), V(0.22, 0.92, 0.26), 0.032, near)
    return
  }

  if (id === 'mum') {
    receptacle(b, -0.18, 0.17, 0.045, 0.2, 0.05, near ? 10 : 6, near ? 4 : 2, 7)
    sepals(b, 9, 0.14, -0.02, 0.38, 0.1, 'imbricated', lod, far ? 1 : 2)
    const total = near ? 56 : far ? 22 : 38
    for (let j = 0; j < total; j++) {
      const t = (j + 0.4) / total
      const a = j * GOLDEN
      petal(b, {
        origin: radial(a, 0.025 + 0.16 * t, 0.06 * (1 - t)),
        angle: a,
        length: 0.34 + 0.66 * spow(t, 0.8),
        width: 0.085 + 0.085 * t,
        widestAt: 0.56,
        claw: 0.26,
        tipPoint: 0.68,
        lift: 0.74 - 0.6 * t,
        arch: 0.22,
        incurve: 0.42 - 0.16 * t,
        involute: 0.95,
        keel: 0.08,
        baseColor: tint(lo, 0.88),
        midColor: blend(lo, hi, 0.3 + 0.48 * t),
        tipColor: blend(lo, hi, 0.68 + 0.32 * t),
        occBase: mix(0.68, 0.3, t),
        occTip: mix(0.2, 0.05, t),
        cols: near ? 7 : far ? 3 : 4,
        rows: near ? 9 : far ? 3 : 5,
      })
    }
    return
  }

  if (id === 'marigold') {
    // Signature cylindrical ribbed green fused phyllary tube!
    receptacle(b, -0.34, 0.36, 0.048, 0.19, 0.035, near ? 12 : 6, near ? 5 : 2, 6, sepalDeep, sepalMid)
    const total = near ? 44 : far ? 18 : 28
    for (let j = 0; j < total; j++) {
      const t = (j + 0.4) / total
      const a = j * GOLDEN
      petal(b, {
        origin: radial(a, 0.03 + 0.18 * t, 0.04 + 0.1 * (1 - t)),
        angle: a,
        length: 0.36 + 0.56 * spow(t, 0.72),
        width: 0.2 + 0.2 * t,
        widestAt: 0.8,
        claw: 0.12,
        tipPoint: 0.08,
        notch: 0.08,
        teeth: 4,
        lift: 0.78 - 0.72 * t,
        arch: 0.2,
        recurve: 0.14 * t,
        cup: 0.22,
        pleats: 5,
        pleatAmp: 0.12,
        ruffle: 0.22,
        ruffleFreq: 14,
        twist: 0.18 * sin(j * 3.7),
        baseColor: tint(lo, 0.86),
        midColor: blend(lo, hi, 0.32 + 0.42 * t),
        tipColor: hi,
        edgeColor: blend(hi, pollen, 0.35),
        occBase: mix(0.7, 0.34, t),
        occTip: mix(0.22, 0.06, t),
        cols: cx,
        rows: near ? 8 : far ? 3 : 5,
      })
    }
    return
  }

  if (id === 'zinnia') {
    receptacle(b, -0.2, 0.2, 0.045, 0.2, 0.05, near ? 10 : 6, near ? 4 : 2, 6)
    sepals(b, 8, 0.14, -0.03, 0.34, 0.11, 'imbricated', lod, far ? 1 : 2)
    const total = near ? 34 : far ? 16 : 24
    for (let j = 0; j < total; j++) {
      const t = j / total
      const tier = Math.floor(t * 4)
      const a = j * GOLDEN
      petal(b, {
        origin: radial(a, 0.11 + 0.15 * t, 0.24 * (1 - t)),
        angle: a,
        length: 0.42 + 0.48 * t,
        width: 0.18 + 0.08 * t,
        widestAt: 0.68,
        claw: 0.26,
        tipPoint: 0.16,
        notch: 0.03,
        teeth: 1,
        lift: 0.16 - 0.22 * t + 0.02 * tier,
        arch: 0.15,
        recurve: 0.16,
        cup: -0.1,
        pleats: 2,
        pleatAmp: 0.035,
        baseColor: tint(lo, 0.88),
        midColor: blend(lo, hi, 0.35 + 0.4 * t),
        tipColor: blend(lo, hi, 0.7 + 0.3 * t),
        occBase: mix(0.54, 0.26, t),
        occTip: 0.06,
        cols: near ? 8 : far ? 3 : 5,
        rows: near ? 8 : far ? 3 : 5,
      })
    }
    // Conical center dome + Zinnia's iconic bright-yellow 5-star disc floret corona!
    b.bead(V(0, 0.26, 0), 0.15, 0.12, wine, near ? 10 : 5, 3, 0.32)
    const stars = far ? 5 : near ? 10 : 7
    for (let i = 0; i < stars; i++) {
      const a = (i * TAU) / stars
      const p = radial(a, 0.155, 0.25)
      if (near) {
        for (let k = 0; k < 5; k++) {
          petal(b, {
            origin: p,
            angle: a + (k * TAU) / 5,
            length: 0.065,
            width: 0.024,
            tipPoint: 0.9,
            lift: 0.03,
            cup: 0.1,
            baseColor: amber,
            midColor: gold,
            tipColor: pollen,
            occBase: 0.2,
            occTip: 0.05,
            kind: 3,
            cols: 2,
            rows: 2,
          })
        }
      } else {
        b.bead(p, 0.042, 0.038, pollen, 4, 3, 0.1)
      }
    }
    return
  }

  if (id === 'straw') {
    receptacle(b, -0.18, 0.16, 0.045, 0.2, 0.05, near ? 10 : 6, near ? 3 : 2, 6)
    sepals(b, 8, 0.14, -0.03, 0.32, 0.09, 'imbricated', lod, 1)
    const total = near ? 38 : far ? 18 : 28
    for (let j = 0; j < total; j++) {
      const t = (j + 0.5) / total
      const a = j * GOLDEN
      petal(b, {
        origin: radial(a, 0.18 + 0.12 * t, 0.06 * (1 - t)),
        angle: a,
        length: 0.38 + 0.5 * t,
        width: 0.11 + 0.07 * t,
        widestAt: 0.38,
        claw: 0.32,
        tipPoint: 0.98,
        lift: 0.42 - 0.38 * t,
        arch: 0.06,
        incurve: 0.14 * (1 - t),
        cup: 0.18,
        keel: 0.12,
        baseColor: amber,
        midColor: blend(lo, hi, 0.25 + 0.5 * t),
        tipColor: blend(lo, hi, 0.72 + 0.28 * t),
        edgeColor: hi,
        occBase: mix(0.52, 0.24, t),
        occTip: 0.04,
        cols: near ? 6 : far ? 2 : 4,
        rows: near ? 7 : far ? 3 : 4,
      })
    }
    capitulumDisc(b, 0.05, 0.24, 0.11, amber, gold, pollen, lod)
    return
  }

  // gardenia (thick waxy spiral-furled ivory petals + dark glossy emerald calyx leaves!)
  receptacle(b, -0.24, 0.22, 0.048, 0.16, 0.04, near ? 10 : 6, near ? 4 : 2, 6, sepalDeep, sepalMid)
  const leavesCount = 4
  for (let i = 0; i < leavesCount; i++) {
    const a = (i * TAU) / leavesCount + 0.38
    petal(b, {
      origin: radial(a, 0.12, -0.06),
      angle: a,
      length: 0.98,
      width: 0.34,
      widestAt: 0.5,
      claw: 0.18,
      tipPoint: 0.88,
      lift: -0.06,
      arch: 0.14,
      recurve: 0.16,
      cup: 0.18,
      keel: -0.18,
      baseColor: C('#164527'),
      midColor: C('#236136'),
      tipColor: C('#3a7e46'),
      occBase: 0.44,
      occTip: 0.1,
      kind: 1,
      cols: near ? 8 : far ? 3 : 5,
      rows: near ? 8 : far ? 3 : 5,
    })
  }
  const total = near ? 20 : far ? 11 : max(14, n)
  for (let j = 0; j < total; j++) {
    const t = j / total
    const a = j * GOLDEN + 0.28 * (1 - t)
    const innerBud = t < 0.26
    petal(b, {
      origin: radial(a, 0.02 + 0.15 * t, 0.04 * (1 - t)),
      angle: a + (innerBud ? 0.45 : 0.15),
      length: innerBud ? 0.32 + 0.6 * t : 0.54 + 0.38 * t,
      width: innerBud ? 0.18 + 0.3 * t : 0.31 + 0.12 * t,
      widestAt: 0.62,
      claw: 0.22,
      tipPoint: 0.26,
      lift: innerBud ? 0.66 - 0.5 * t : 0.42 - 0.38 * t,
      arch: 0.18,
      recurve: innerBud ? 0 : 0.22 * t,
      incurve: innerBud ? 0.36 : 0.08 * (1 - t),
      cup: 0.32,
      twist: 0.28 * (1 - 0.4 * t),
      baseColor: lo,
      midColor: blend(lo, hi, 0.45 + 0.4 * t),
      tipColor: hi,
      occBase: mix(0.66, 0.3, t),
      occTip: mix(0.2, 0.05, t),
      cols: near ? 10 : far ? 3 : 6,
      rows: near ? 9 : far ? 3 : 5,
    })
  }
  dewdrop(b, radial(1.1, 0.58, 0.19), V(0.2, 0.94, 0.24), 0.034, near)
}

// ============================================================================
// 2. RAY FORM (poppy, anemone, gerbera, cosmos, cornflower, aster, scabiosa)
// ============================================================================
function sculptRay(b: Builder, id: string, lo: T.Color, hi: T.Color, n: number, lod: number) {
  const near = lod === 0,
    far = lod === 2

  if (id === 'poppy') {
    receptacle(b, -0.18, 0.18, 0.044, 0.14, 0.04, near ? 10 : 6, near ? 3 : 2, 4, sepalMid, sepalFresh)
    const count = 5
    for (let i = 0; i < count; i++) {
      const tier = i % 2
      const a = (i * TAU) / count + 0.08 * sin(i * 4)
      petal(b, {
        origin: radial(a, 0.075, 0.01 * tier),
        angle: a,
        length: 0.96 + 0.05 * tier,
        width: 0.74,
        widestAt: 0.78,
        claw: 0.12,
        tipPoint: 0.06,
        notch: 0.04,
        teeth: 3,
        lift: 0.34 + 0.08 * tier,
        arch: 0.22,
        incurve: 0.12,
        cup: 0.44,
        pleats: 9,
        pleatAmp: 0.036,
        ruffle: 0.16,
        ruffleFreq: 17,
        baseColor: tint(lo, 0.9),
        midColor: blend(lo, hi, 0.46),
        tipColor: hi,
        edgeColor: blend(hi, cream, 0.28),
        blotchColor: C('#3c140e'),
        blotchSize: 0.24,
        occBase: 0.52,
        occTip: 0.05,
        cols: near ? 18 : far ? 5 : 10,
        rows: near ? 14 : far ? 4 : 8,
      })
    }
    // Pale-celadon ribbed obovoid capsule ovary + 8-rayed velvety stigma star!
    const capCols = near ? 16 : far ? 6 : 10
    b.patch(capCols, near ? 7 : 3, (u, t) => {
      const ang = PI * u
      const rib = 1 + 0.075 * cos(8 * ang) * sin(PI * t)
      const r = max(0.004, (0.04 + 0.115 * sin(PI * (0.14 + 0.76 * t))) * rib)
      const isCrown = t > 0.84
      const crownRay = 0.5 + 0.5 * cos(8 * ang)
      const col = isCrown
        ? blend(C('#7b8f46'), C('#3d3822'), crownRay * 0.85)
        : blend(C('#82ab55'), C('#b8d982'), t)
      return [radial(ang, r, 0.01 + 0.26 * t), col, 0.26, 1]
    })
    // Halo of 3D filaments & dark gold-dusted anthers!
    const stamens = near ? 38 : far ? 8 : 18
    for (let i = 0; i < stamens; i++) {
      const f = i / stamens
      const a = i * GOLDEN
      const r0 = 0.13,
        r1 = 0.22 + 0.12 * (i % 3) * 0.5 + 0.04 * f
      const p0 = radial(a, r0, 0.03)
      const p1 = radial(a, r1, 0.22 + 0.07 * sin(i * 2.3))
      if (!far)
        curveTube(
          b,
          [p0, radial(a, mix(r0, r1, 0.55), 0.15), p1],
          0.008,
          0.005,
          C('#3a2518'),
          gold,
          3,
          3,
          2,
          0.32,
        )
      b.bead(p1, 0.024, 0.032, i % 2 ? C('#3d261c') : amber, near ? 5 : 4, 3, 0.14)
    }
    dewdrop(b, radial(0.7, 0.64, 0.34), V(0.24, 0.92, 0.2), 0.036, near)
    return
  }

  if (id === 'anemone') {
    // Frilly green involucral collar slightly down the stem + base receptacle
    receptacle(b, -0.26, 0.26, 0.04, 0.13, 0.025, near ? 10 : 5, near ? 4 : 2, 5)
    sepals(b, 6, 0.06, -0.2, 0.38, 0.09, 'star', lod, 1)
    const count = 8
    for (let i = 0; i < count; i++) {
      const inner = i % 2 === 1
      const a = (i * TAU) / count
      petal(b, {
        origin: radial(a, 0.09, inner ? 0.02 : 0),
        angle: a,
        length: inner ? 0.9 : 0.96,
        width: inner ? 0.45 : 0.49,
        widestAt: 0.58,
        claw: 0.18,
        tipPoint: 0.24,
        lift: inner ? 0.3 : 0.22,
        arch: 0.2,
        incurve: 0.1,
        cup: 0.36,
        ruffle: 0.04,
        baseColor: cream,
        midColor: blend(lo, hi, 0.35),
        tipColor: blend(lo, hi, 0.85),
        blotchColor: cream,
        blotchSize: 0.26,
        occBase: 0.44,
        occTip: 0.06,
        cols: near ? 12 : far ? 4 : 7,
        rows: near ? 11 : far ? 4 : 7,
      })
    }
    // Dramatic plum-black velvety central boss!
    capitulumDisc(b, 0.02, 0.2, 0.16, plumBlack, C('#2e1338'), C('#3d194a'), lod)
    // Dense corona of 3D dark filaments & charcoal-indigo anthers!
    const stamens = near ? 40 : far ? 8 : 20
    for (let i = 0; i < stamens; i++) {
      const ring = i % 2
      const a = i * GOLDEN
      const r1 = 0.25 + 0.085 * ring + 0.02 * sin(i)
      const p0 = radial(a, 0.16, 0.03),
        p1 = radial(a, r1, 0.17 + 0.05 * (1 - ring))
      if (!far)
        curveTube(
          b,
          [p0, radial(a, mix(0.16, r1, 0.55), 0.13), p1],
          0.009,
          0.006,
          plumBlack,
          C('#4c265e'),
          3,
          3,
          2,
          0.36,
        )
      b.bead(p1, 0.027, 0.035, i % 3 === 0 ? C('#472863') : plumBlack, near ? 5 : 4, 3, 0.16)
    }
    return
  }

  if (id === 'cornflower') {
    // Iconic scaly ovoid pinecone phyllary involucre cup!
    receptacle(b, -0.36, 0.38, 0.042, 0.18, 0.075, near ? 12 : 6, near ? 5 : 3, 8, sepalDeep, sepalMid)
    sepals(b, 7, 0.12, -0.26, 0.24, 0.085, 'scaly', lod, far ? 1 : 3)
    const count = far ? 9 : min(14, n)
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count + 0.05 * sin(i * 3)
      // Flared jagged 5-lobed marginal trumpet floret!
      const pBase = radial(a, 0.14, 0.02)
      const pMouth = radial(a, 0.36, 0.16 + 0.03 * cos(i * 2))
      if (!far) tubeSeg(b, pBase, pMouth, 0.02, 0.048, wine, lo, 4, 0, 0.42)
      petal(b, {
        origin: far ? pBase : radial(a, 0.28, 0.12),
        angle: a,
        length: far ? 0.88 : 0.68,
        width: 0.34,
        widestAt: 0.82,
        claw: 0.14,
        tipPoint: 0.18,
        notch: 0.26,
        teeth: 4,
        lift: 0.14 + 0.04 * sin(i * 2),
        arch: 0.12,
        recurve: 0.16,
        cup: 0.26,
        pleats: 4,
        pleatAmp: 0.05,
        ruffle: 0.09,
        baseColor: blend(wine, lo, 0.5),
        midColor: lo,
        tipColor: hi,
        occBase: 0.42,
        occTip: 0.06,
        cols: near ? 12 : far ? 4 : 7,
        rows: near ? 9 : far ? 3 : 5,
      })
    }
    const inner = near ? 18 : far ? 5 : 10
    for (let i = 0; i < inner; i++) {
      const a = i * GOLDEN
      const r = 0.16 * ssqrt((i + 0.5) / inner)
      const p0 = radial(a, r * 0.6, 0.02),
        p1 = radial(a, r * 1.15, 0.26 - 0.06 * (i / inner))
      if (!far) tubeSeg(b, p0, p1, 0.014, 0.01, wine, lo, 3, 2, 0.35)
      b.bead(p1, 0.026, 0.038, i % 2 ? cream : C('#49216d'), 4, 3, 0.14)
    }
    return
  }

  if (id === 'cosmos') {
    receptacle(b, -0.16, 0.16, 0.04, 0.18, 0.04, near ? 10 : 6, near ? 3 : 2, 8)
    sepals(b, 8, 0.13, -0.02, 0.34, 0.09, 'cupped', lod, 1)
    const count = 8
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count + 0.03 * sin(i * 5)
      petal(b, {
        origin: radial(a, 0.15, 0.01 * (i % 2)),
        angle: a,
        length: 0.88,
        width: 0.42,
        widestAt: 0.78,
        claw: 0.15,
        tipPoint: 0.08,
        notch: 0.085,
        teeth: 2,
        lift: 0.18 + 0.04 * (i % 2),
        arch: 0.12,
        recurve: 0.08,
        cup: 0.18,
        pleats: 3,
        pleatAmp: 0.055,
        baseColor: tint(lo, 0.85),
        midColor: blend(lo, hi, 0.55),
        tipColor: hi,
        blotchColor: wine,
        blotchSize: 0.2,
        occBase: 0.34,
        occTip: 0.05,
        cols: near ? 12 : far ? 4 : 7,
        rows: near ? 10 : far ? 3 : 6,
      })
    }
    capitulumDisc(b, 0.02, 0.2, 0.1, amber, gold, pollen, lod)
    return
  }

  if (id === 'scabiosa') {
    receptacle(b, -0.18, 0.17, 0.042, 0.2, 0.04, near ? 10 : 6, near ? 3 : 2, 8)
    sepals(b, 10, 0.15, -0.03, 0.44, 0.07, 'star', lod, 1)
    const outer = far ? 10 : 14
    for (let i = 0; i < outer; i++) {
      const a = (i * TAU) / outer
      petal(b, {
        origin: radial(a, 0.22, 0.01 * (i % 2)),
        angle: a,
        length: 0.74,
        width: 0.31,
        widestAt: 0.76,
        claw: 0.18,
        tipPoint: 0.12,
        notch: 0.11,
        teeth: 2,
        lift: 0.08 + 0.05 * (i % 2),
        arch: 0.14,
        recurve: 0.14,
        cup: 0.3,
        ruffle: 0.18,
        ruffleFreq: 11,
        baseColor: lo,
        midColor: blend(lo, hi, 0.5),
        tipColor: hi,
        occBase: 0.42,
        occTip: 0.06,
        cols: near ? 10 : far ? 3 : 6,
        rows: near ? 8 : far ? 3 : 5,
      })
    }
    // High-domed pincushion center + protruding pale stamen pins!
    capitulumDisc(b, 0.02, 0.34, 0.24, wine, lo, blend(lo, hi, 0.65), lod)
    const pins = near ? 34 : far ? 7 : 16
    for (let i = 0; i < pins; i++) {
      const f = (i + 0.5) / pins
      const rt = ssqrt(f)
      const a = i * GOLDEN
      const r0 = 0.3 * rt
      const h0 = 0.03 + 0.23 * ssqrt(1 - 0.85 * rt * rt)
      const p0 = radial(a, r0, h0)
      const dir = unitDir(radial(a, 0.55 * rt, 1))
      const p1 = p0.clone().addScaledVector(dir, 0.15)
      if (!far) tubeSeg(b, p0, p1, 0.008, 0.006, hi, cream, 3, 2, 0.2)
      b.bead(p1, 0.024, 0.024, cream, near ? 5 : 4, 3, 0.08)
    }
    return
  }

  // gerbera & aster (multi-tier grooved ray ligules + trans corona + Fibonacci capitulum disc)
  const isGerbera = id === 'gerbera'
  const discR = isGerbera ? 0.25 : 0.23
  receptacle(b, -0.19, 0.18, 0.046, discR * 0.95, 0.055, near ? 12 : 6, near ? 4 : 2, 8)
  sepals(b, isGerbera ? 12 : 10, discR * 0.72, -0.03, 0.38, 0.085, 'imbricated', lod, far ? 1 : 2)

  const rays = far ? (isGerbera ? 18 : 16) : near ? (isGerbera ? 38 : 32) : isGerbera ? 28 : 24
  for (let i = 0; i < rays; i++) {
    const tier = i % 2
    const a = (i * TAU) / rays + 0.018 * sin(i * 5)
    petal(b, {
      origin: radial(a, discR * 0.88, 0.018 * tier),
      angle: a,
      length: (isGerbera ? 0.8 : 0.76) * (0.94 + 0.08 * tier),
      width: isGerbera ? 0.115 : 0.082,
      widestAt: 0.52,
      claw: 0.36,
      tipPoint: 0.42,
      notch: 0.03,
      teeth: 1,
      lift: (isGerbera ? 0.12 : 0.16) + 0.05 * tier,
      arch: 0.13,
      recurve: 0.09,
      cup: 0.14,
      pleats: 2,
      pleatAmp: 0.04,
      baseColor: tint(lo, 0.9),
      midColor: blend(lo, hi, 0.48),
      tipColor: hi,
      occBase: 0.36,
      occTip: 0.05,
      cols: near ? 6 : far ? 2 : 4,
      rows: near ? 8 : far ? 3 : 5,
    })
  }
  if (isGerbera && !far) {
    const trans = near ? 20 : 12
    for (let i = 0; i < trans; i++) {
      const a = (i * TAU) / trans + 0.16
      petal(b, {
        origin: radial(a, discR * 0.84, 0.05),
        angle: a,
        length: 0.28,
        width: 0.055,
        widestAt: 0.55,
        claw: 0.3,
        tipPoint: 0.55,
        lift: 0.18,
        arch: 0.1,
        cup: 0.2,
        baseColor: lo,
        midColor: hi,
        tipColor: blend(hi, gold, 0.35),
        occBase: 0.42,
        occTip: 0.1,
        cols: near ? 4 : 2,
        rows: near ? 4 : 2,
      })
    }
  }
  capitulumDisc(
    b,
    0.02,
    discR,
    isGerbera ? 0.11 : 0.13,
    isGerbera ? wine : amber,
    isGerbera ? C('#87301e') : gold,
    pollen,
    lod,
  )
  if (isGerbera) dewdrop(b, radial(2.1, 0.64, 0.18), V(-0.18, 0.95, 0.22), 0.032, near)
}

// ============================================================================
// 3. CROWN FORM (king Protea)
// ============================================================================
function sculptCrown(b: Builder, lo: T.Color, hi: T.Color, n: number, lod: number) {
  const near = lod === 0,
    far = lod === 2
  // Scaly woody cone base involucre!
  receptacle(b, -0.22, 0.42, 0.06, 0.38, 0.06, near ? 16 : 8, near ? 6 : 3, 10, woodBark, sepalDeep)
  sepals(b, far ? 8 : 12, 0.16, -0.14, 0.34, 0.14, 'scaly', lod, far ? 1 : 3)

  // Two majestic concentric whorls of thick velvety pointed crimson-blush bracts!
  const outer = near ? 16 : far ? 9 : 12
  const inner = near ? 16 : far ? 9 : max(10, n - 10)
  for (let tier = 0; tier < 2; tier++) {
    const cnt = tier === 0 ? outer : inner
    for (let i = 0; i < cnt; i++) {
      const a = (i * TAU) / cnt + tier * (PI / cnt)
      petal(b, {
        origin: radial(a, tier === 0 ? 0.32 : 0.37, tier === 0 ? 0.1 : 0.2),
        angle: a,
        length: tier === 0 ? 0.68 : 0.86,
        width: tier === 0 ? 0.23 : 0.26,
        widestAt: 0.42,
        claw: 0.34,
        tipPoint: 0.98,
        lift: tier === 0 ? 0.44 : 0.68,
        arch: 0.1,
        recurve: tier === 0 ? 0.08 : 0.03,
        incurve: tier === 1 ? 0.08 : 0,
        cup: 0.26,
        keel: 0.14,
        baseColor: blend(sepalMid, lo, 0.55 + 0.25 * tier),
        midColor: blend(lo, hi, 0.45 + 0.2 * tier),
        tipColor: tint(lo, 0.92),
        edgeColor: blend(hi, cream, 0.45),
        occBase: 0.56,
        occTip: 0.08,
        cols: near ? 8 : far ? 3 : 5,
        rows: near ? 9 : far ? 3 : 5,
      })
    }
  }

  // Silky cream-gold central floret dome + velvety style tufts!
  const domeBaseY = 0.24,
    domeR = 0.42,
    domeH = 0.52
  b.patch(near ? 24 : far ? 8 : 14, near ? 10 : 4, (u, t) => {
    const ang = PI * u
    const r = max(0.004, domeR * cos(t * PI * 0.49))
    const h = domeBaseY + domeH * sin(t * PI * 0.5)
    const swirl = 0.95 + 0.05 * sin(18 * ang + t * 14)
    const col = tint(blend(hi, ivory, 0.55 + 0.4 * t), swirl)
    return [radial(ang, r, h), col, mix(0.55, 0.12, t), 3]
  })
  if (!far) {
    const tufts = near ? 44 : 18
    for (let i = 0; i < tufts; i++) {
      const f = (i + 0.5) / tufts
      const rt = ssqrt(f)
      const a = i * GOLDEN
      const r = domeR * 0.88 * rt
      const h = domeBaseY + domeH * ssqrt(1 - 0.82 * rt * rt)
      const p0 = radial(a, r * 0.82, h - 0.06)
      const p1 = radial(a, r * 0.96, h + 0.07)
      tubeSeg(b, p0, p1, 0.018, 0.007, ivory, blend(hi, pollen, 0.4), 3, 3, 0.22)
    }
  }
}

// ============================================================================
// 4. LILY, TRUMPET (narcissus) & IRIS FORMS
// ============================================================================
function sculptLilyTrumpetIris(
  b: Builder,
  id: string,
  form: string,
  lo: T.Color,
  hi: T.Color,
  lod: number,
) {
  const near = lod === 0,
    far = lod === 2

  if (form === 'trumpet') {
    // Narcissus / Daffodil: papery spathe + green ovary + 6 spreading tepals + fluted ruffled corona cup!
    receptacle(b, -0.24, 0.24, 0.04, 0.11, 0.045, near ? 10 : 6, near ? 4 : 2, 3, sepalDeep, sepalMid)
    // Papery tan-green spathe sheath at base
    petal(b, {
      origin: radial(0.9, 0.06, -0.18),
      angle: 0.9,
      length: 0.42,
      width: 0.16,
      widestAt: 0.4,
      tipPoint: 0.9,
      lift: 0.14,
      cup: 0.42,
      baseColor: sepalMid,
      midColor: C('#c7b57d'),
      tipColor: C('#e5d8ab'),
      occBase: 0.4,
      occTip: 0.15,
      kind: 1,
      cols: near ? 5 : 2,
      rows: near ? 5 : 2,
    })
    for (let j = 0; j < 6; j++) {
      const inner = j % 2 === 1
      const a = (j * TAU) / 6
      petal(b, {
        origin: radial(a, 0.09, inner ? 0.015 : 0),
        angle: a,
        length: 0.92,
        width: inner ? 0.4 : 0.36,
        widestAt: 0.48,
        claw: 0.22,
        tipPoint: 0.72,
        lift: 0.1 + 0.04 * (inner ? 1 : 0),
        arch: 0.11,
        recurve: 0.12,
        cup: 0.16,
        keel: 0.08,
        ruffle: 0.04,
        baseColor: blend(lo, hi, 0.65),
        midColor: hi,
        tipColor: blend(hi, cream, 0.25),
        occBase: 0.34,
        occTip: 0.05,
        cols: near ? 12 : far ? 4 : 7,
        rows: near ? 11 : far ? 4 : 6,
      })
    }
    // True 3D fluted & ruffled trumpet corona cup!
    b.patch(near ? 32 : far ? 10 : 18, near ? 12 : far ? 4 : 7, (u, v) => {
      const ang = PI * u
      const flare = spow(v, 3.2)
      const flute = 0.016 * cos(12 * ang) * smooth(0.15, 0.95, v)
      const frillR = 0.036 * sin(15 * ang) * smooth(0.72, 1.0, v)
      const frillH = 0.038 * cos(15 * ang + 0.7) * smooth(0.75, 1.0, v)
      const r = max(0.05, 0.14 + 0.09 * v + 0.14 * flare + flute + frillR)
      const h = 0.01 + 0.52 * v - 0.05 * smooth(0.86, 1.0, v) + frillH
      const col = blend(blend(lo, hi, 0.35), lo, smooth(0.25, 0.95, v))
      return [radial(ang, r, h), col, mix(0.54, 0.08, v), 0]
    })
    const stCnt = far ? 3 : 6
    for (let i = 0; i < stCnt; i++) {
      const a = (i * TAU) / stCnt + 0.25
      const p0 = radial(a, 0.05, 0.04),
        p1 = radial(a, 0.095, 0.35)
      if (!far) tubeSeg(b, p0, p1, 0.01, 0.008, hi, gold, 3, 2, 0.45)
      b.bead(p1, 0.025, 0.045, pollen, near ? 5 : 4, 3, 0.18)
    }
    if (!far) tubeSeg(b, V(0, 0.03, 0), V(0, 0.44, 0), 0.012, 0.009, hi, cream, 4, 2, 0.3)
    return
  }

  if (form === 'iris') {
    // Bearded Iris: clasping green spathe + 3 overarching domed Standards + 3 drooping Falls + 3 golden Beards + 3 Style Arms!
    receptacle(b, -0.24, 0.24, 0.045, 0.12, 0.035, near ? 10 : 6, near ? 4 : 2, 3, sepalDeep, sepalMid)
    sepals(b, 2, 0.09, -0.14, 0.44, 0.15, 'cupped', lod, 1, 0.5)

    for (let k = 0; k < 3; k++) {
      // 1. Drooping flaring FALLS (0°, 120°, 240°)
      const af = (k * TAU) / 3
      petal(b, {
        origin: radial(af, 0.08, 0.02),
        angle: af,
        length: 0.95,
        width: 0.46,
        widestAt: 0.72,
        claw: 0.15,
        tipPoint: 0.18,
        lift: -0.26,
        arch: 0.34,
        recurve: 0.46,
        cup: -0.18,
        ruffle: 0.16,
        ruffleFreq: 13,
        baseColor: cream,
        midColor: blend(hi, lo, 0.52),
        tipColor: lo,
        edgeColor: hi,
        blotchColor: cream,
        blotchSize: 0.34,
        stripeColor: wine,
        stripeAmp: 0.35,
        occBase: 0.38,
        occTip: 0.06,
        cols: near ? 14 : far ? 4 : 8,
        rows: near ? 14 : far ? 4 : 8,
      })

      // 2. Plush 3D GOLDEN BEARD caterpillar along each fall's centerline!
      const tufts = near ? 11 : far ? 3 : 6
      for (let m = 0; m < tufts; m++) {
        const tf = (m + 0.5) / tufts
        const tt = 0.08 + 0.38 * tf
        const d = 0.95 * tt
        const hy = 0.04 + tt * -0.26 + 0.34 * 0.95 * sin(PI * tt) - 0.46 * spow(tt, 2.1) * 0.95 * 0.8
        const bp = radial(af, 0.08 + d, hy)
        b.bead(
          bp,
          0.036 * (1.1 - 0.35 * tf),
          0.042,
          m % 2 ? gold : amber,
          near ? 5 : 4,
          3,
          0.12,
        )
      }

      // 3. Arching petaloid STYLE ARMS directly over the beards!
      if (!far) {
        petal(b, {
          origin: radial(af, 0.04, 0.05),
          angle: af,
          length: 0.54,
          width: 0.13,
          widestAt: 0.76,
          claw: 0.25,
          tipPoint: 0.45,
          notch: 0.24,
          teeth: 1,
          lift: 0.18,
          arch: 0.24,
          recurve: 0.1,
          cup: -0.28,
          keel: 0.14,
          baseColor: cream,
          midColor: hi,
          tipColor: blend(hi, cream, 0.5),
          occBase: 0.48,
          occTip: 0.12,
          cols: near ? 8 : 4,
          rows: near ? 8 : 4,
        })
      }

      // 4. Upright overarching domed STANDARDS (60°, 180°, 300°)
      const as = af + PI / 3
      petal(b, {
        origin: radial(as, 0.07, 0.04),
        angle: as,
        length: 0.86,
        width: 0.44,
        widestAt: 0.62,
        claw: 0.13,
        tipPoint: 0.22,
        lift: 0.84,
        arch: 0.24,
        incurve: 0.54,
        cup: 0.4,
        ruffle: 0.17,
        ruffleFreq: 12,
        baseColor: blend(lo, hi, 0.35),
        midColor: hi,
        tipColor: blend(hi, cream, 0.22),
        occBase: 0.46,
        occTip: 0.06,
        cols: near ? 14 : far ? 4 : 8,
        rows: near ? 13 : far ? 4 : 7,
      })
    }
    dewdrop(b, radial(0.05, 0.56, 0.1), V(0.4, 0.88, 0.1), 0.034, near)
    return
  }

  if (id === 'magnolia') {
    // Magnolia: woody olive-brown bud collar + 9 thick sculptural porcelain goblet tepals + spiral crimson-gold carpel cone!
    receptacle(b, -0.24, 0.24, 0.055, 0.16, 0.045, near ? 12 : 6, near ? 4 : 2, 6, woodBark, C('#5c633b'))
    const whorls: [number, number, number, number, number, number][] = [
      [3, 0.0, 0.78, 0.34, 0.36, 0.16],
      [3, PI / 3, 0.96, 0.48, 0.66, 0.32],
      [3, 0.18, 0.88, 0.42, 0.84, 0.46],
    ]
    whorls.forEach(([cnt, ph, len, wid, lft, inc], wIdx) => {
      for (let i = 0; i < cnt; i++) {
        const a = ph + (i * TAU) / cnt
        petal(b, {
          origin: radial(a, 0.085 - 0.015 * wIdx, 0.02 * wIdx),
          angle: a,
          length: len,
          width: wid,
          widestAt: 0.58,
          claw: 0.22,
          tipPoint: 0.36,
          lift: lft,
          arch: 0.2,
          incurve: inc,
          recurve: wIdx === 0 ? 0.08 : 0,
          cup: 0.44,
          keel: 0.06,
          baseColor: lo,
          midColor: blend(lo, hi, 0.48 + 0.18 * wIdx),
          tipColor: hi,
          edgeColor: cream,
          occBase: 0.42 + 0.12 * wIdx,
          occTip: 0.06,
          cols: near ? 12 : far ? 4 : 7,
          rows: near ? 12 : far ? 4 : 7,
        })
      }
    })
    // Conical spiral crimson-and-gold carpel/stamen cone!
    b.patch(near ? 14 : 6, near ? 7 : 3, (u, t) => {
      const ang = PI * u
      const r = max(0.004, 0.095 * (1 - 0.82 * t) * (1 + 0.08 * sin(12 * ang + 14 * t)))
      const col = t < 0.38 ? blend(wine, gold, (t / 0.38) * 0.6) : blend(C('#9c2c48'), sepalFresh, (t - 0.38) / 0.62)
      return [radial(ang, r, 0.03 + 0.42 * t), col, 0.42, 3]
    })
    dewdrop(b, radial(1.05, 0.48, 0.38), V(0.35, 0.85, 0.35), 0.034, near)
    return
  }

  // lily, amaryllis, peru (6-tepal chalice: 3 outer + 3 wider ruffled inner + 6 sweeping curved T-anther stamens + 3-lobed stigma!)
  const isAmaryllis = id === 'amaryllis'
  const isPeru = id === 'peru'
  receptacle(
    b,
    -0.24,
    0.24,
    0.044,
    0.115,
    0.038,
    near ? 10 : 6,
    near ? 4 : 2,
    3,
    sepalDeep,
    sepalFresh,
  )
  if (isAmaryllis) sepals(b, 2, 0.08, -0.18, 0.36, 0.12, 'cupped', lod, 1, 0.4)

  for (let j = 0; j < 6; j++) {
    const inner = j % 2 === 1
    const a = (j * TAU) / 6 + (isPeru ? PI / 6 : 0)
    // On Alstroemeria (peru), the 2 upper inner tepals carry golden nectar blaze & dark tiger streaks!
    const peruUpperInner = isPeru && inner && j !== 3
    petal(b, {
      origin: radial(a, 0.075, inner ? 0.02 : 0),
      angle: a,
      length: isPeru ? (inner ? 0.92 : 0.86) : 0.98,
      width: isAmaryllis ? (inner ? 0.46 : 0.39) : isPeru ? (inner ? 0.28 : 0.42) : inner ? 0.36 : 0.28,
      widestAt: isPeru && !inner ? 0.68 : 0.48,
      claw: 0.18,
      tipPoint: isPeru && !inner ? 0.22 : 0.88,
      notch: isPeru && !inner ? 0.04 : 0,
      teeth: 1,
      lift: isAmaryllis ? 0.38 + 0.06 * (inner ? 1 : 0) : 0.28 + 0.08 * (inner ? 1 : 0),
      arch: isAmaryllis ? 0.22 : 0.28,
      recurve: isAmaryllis ? 0.18 : isPeru ? 0.22 : 0.42,
      cup: isAmaryllis ? 0.28 : 0.2,
      keel: -0.11,
      ruffle: inner ? (isAmaryllis ? 0.06 : 0.11) : 0.03,
      ruffleFreq: 11,
      baseColor: isAmaryllis ? C('#5c0f1b') : C('#b8cf7a'),
      midColor: peruUpperInner ? gold : blend(lo, hi, 0.32),
      tipColor: blend(lo, hi, 0.88),
      edgeColor: inner ? hi : undefined,
      blotchColor: peruUpperInner ? gold : isAmaryllis ? C('#4a0b15') : lo,
      blotchSize: peruUpperInner ? 0.62 : 0.26,
      stripeColor: peruUpperInner ? C('#5e1224') : !isAmaryllis ? tint(lo, 0.72) : undefined,
      stripeAmp: peruUpperInner ? 0.72 : !isAmaryllis ? 0.25 : 0,
      occBase: 0.46,
      occTip: 0.05,
      cols: near ? 14 : far ? 4 : 8,
      rows: near ? 14 : far ? 4 : 8,
    })
  }

  // 6 sweeping curved stamen filaments + T-shaped versatile anthers!
  const filBase = isAmaryllis ? lo : C('#d7ebb0')
  const filTip = isAmaryllis ? hi : cream
  const antherCol = isAmaryllis ? pollen : isPeru ? amber : C('#7a2319')
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.18
    const rMid = isAmaryllis ? 0.16 : 0.14
    const rTip = isAmaryllis ? 0.34 : isPeru ? 0.28 : 0.38
    const p0 = radial(a, 0.03, 0.02)
    const pMid = radial(a, rMid, 0.28)
    const pTip = radial(a, rTip, (isAmaryllis ? 0.52 : 0.56) + 0.04 * sin(i * 2))
    versatileStamen(b, p0, pMid, pTip, 0.013, filBase, filTip, isPeru ? 0.085 : 0.13, 0.024, antherCol, lod)
  }

  // Long sweeping central style + 3-lobed stigma crown!
  const stMid = V(0.03, 0.34, 0.05),
    stTip = V(0.08, 0.66, 0.14)
  if (!far) {
    curveTube(b, [V(0, 0.02, 0), stMid, stTip], 0.017, 0.013, C('#9ec468'), filTip, near ? 6 : 4, near ? 6 : 3, 2, 0.2)
    for (let k = 0; k < 3; k++) {
      const sa = (k * TAU) / 3
      b.bead(stTip.clone().add(radial(sa, 0.024, 0.012)), 0.025, 0.022, isAmaryllis ? cream : C('#8b4558'), 4, 3, 0.1)
    }
  }
  if (!isPeru) dewdrop(b, radial(0.52, 0.54, 0.33), V(0.3, 0.9, 0.2), 0.035, near)
}

// ============================================================================
// 5. ORCHID (moth, dancing, cymbidium, mokara, dendro, vanda) & SWEET PEA (pea)
// ============================================================================
function sculptOrchidAndSweet(
  b: Builder,
  id: string,
  form: string,
  lo: T.Color,
  hi: T.Color,
  n: number,
  lod: number,
) {
  const near = lod === 0,
    far = lod === 2

  if (form === 'sweet') {
    // Sweet Pea: sinuous climbing stem + spiraling green tendril + 5 papilionaceous butterfly blossoms + buds!
    const rachisPts = [
      V(0, 0, 0),
      V(0.05, 0.45, 0.03),
      V(-0.04, 0.95, 0.08),
      V(0.06, 1.42, 0.12),
      V(0.02, 1.72, 0.16),
    ]
    const rachis = new T.CatmullRomCurve3(rachisPts)
    curveTube(b, rachisPts, 0.022, 0.008, sepalDeep, sepalFresh, near ? 6 : 4, near ? 12 : 6, 2, 0.2)

    // Delicate curling tendril at apex!
    if (!far) {
      const tPts: T.Vector3[] = []
      for (let k = 0; k <= 8; k++) {
        const s = k / 8
        const ang = s * TAU * 1.65
        const rad = 0.09 * (1 - 0.55 * s)
        tPts.push(V(0.02 + 0.14 * s + rad * cos(ang), 1.66 + 0.18 * s + rad * sin(ang) * 0.6, 0.16 + 0.08 * s))
      }
      curveTube(b, tPts, 0.007, 0.003, sepalMid, sepalFresh, 4, 8, 2, 0.12)
    }

    const count = far ? min(4, n) : n
    for (let j = 0; j < count; j++) {
      const f = (j + 0.35) / (count + 0.6)
      const side = j % 2 ? 1 : -1
      const node = rachis.getPoint(0.18 + 0.68 * f)
      const o = node.clone().add(V(side * (0.28 - 0.08 * f), 0.1, 0.12))
      tubeSeg(b, node, o, 0.012, 0.009, sepalMid, sepalFresh, near ? 5 : 3, 2, 0.24)

      const face = unitDir(V(side * 0.42, 0.26, 1))
      const rot = orientTo(face)
      const r = (0.38 - 0.09 * f) * (j === count - 1 ? 0.78 : 1)

      // 5-toothed green calyx cup behind blossom
      b.bead(o.clone().addScaledVector(face, -0.03), 0.048, 0.055, sepalMid, 5, 1, 0.35)

      // 1. Wide upright ruffled hood BANNER (Standard) at 12 o'clock (-PI/2)
      petal(b, {
        origin: o,
        angle: -PI * 0.5,
        length: r * 1.16,
        width: r * 0.96,
        widestAt: 0.68,
        claw: 0.15,
        tipPoint: 0.08,
        notch: 0.06,
        teeth: 1,
        lift: r * 0.26,
        arch: 0.18,
        recurve: 0.14,
        cup: 0.3,
        ruffle: 0.24,
        ruffleFreq: 12,
        rot,
        baseColor: lo,
        midColor: blend(lo, hi, 0.52),
        tipColor: hi,
        edgeColor: blend(hi, cream, 0.35),
        occBase: 0.44,
        occTip: 0.05,
        cols: near ? 12 : far ? 4 : 7,
        rows: near ? 9 : far ? 3 : 5,
      })

      // 2. Two forward-cupping ruffled WINGS
      for (const s of [-1, 1]) {
        petal(b, {
          origin: o,
          angle: PI * 0.5 + s * 0.58,
          length: r * 0.88,
          width: r * 0.48,
          widestAt: 0.64,
          claw: 0.16,
          tipPoint: 0.18,
          lift: r * 0.44,
          arch: 0.2,
          incurve: 0.22,
          cup: 0.42,
          ruffle: 0.16,
          rot,
          baseColor: tint(lo, 0.9),
          midColor: blend(lo, hi, 0.65),
          tipColor: blend(hi, cream, 0.3),
          occBase: 0.52,
          occTip: 0.08,
          cols: near ? 8 : far ? 3 : 5,
          rows: near ? 7 : far ? 3 : 4,
        })
      }

      // 3. Folded boat-shaped inner KEEL
      petal(b, {
        origin: o,
        angle: PI * 0.5,
        length: r * 0.66,
        width: r * 0.3,
        widestAt: 0.58,
        claw: 0.24,
        tipPoint: 0.68,
        lift: r * 0.52,
        arch: 0.22,
        incurve: 0.32,
        involute: 1.25,
        rot,
        baseColor: blend(lo, cream, 0.4),
        midColor: blend(hi, cream, 0.55),
        tipColor: hi,
        occBase: 0.58,
        occTip: 0.14,
        cols: near ? 6 : 3,
        rows: near ? 6 : 3,
      })
    }
    // Unopened terminal bud
    const tipNode = rachis.getPoint(0.95)
    b.bead(tipNode.clone().add(V(0.05, 0.05, 0.04)), 0.055, 0.095, blend(sepalFresh, hi, 0.65), 5, 0, 0.18)
    return
  }

  // ORCHID GENUS SCULPTOR (moth, dancing, cymbidium, mokara, dendro, vanda)
  const isMoth = id === 'moth',
    isDancing = id === 'dancing',
    isCym = id === 'cymbidium',
    isMokara = id === 'mokara',
    isDendro = id === 'dendro',
    isVanda = id === 'vanda'

  // Gracefully arched tapering raceme stem!
  const archX = isMoth ? 0.16 : isDancing ? 0.2 : 0.07
  const archZ = isMoth ? 0.34 : isCym ? 0.22 : 0.18
  const rachisPts = [
    V(0, 0, 0),
    V(archX * 0.3, 0.46, archZ * 0.25),
    V(archX * 0.75, 0.98, archZ * 0.6),
    V(archX, 1.44, archZ * 0.92),
    V(archX * 0.85, isMoth ? 1.66 : 1.76, archZ * 1.18),
  ]
  const rachis = new T.CatmullRomCurve3(rachisPts)
  curveTube(
    b,
    rachisPts,
    isCym ? 0.032 : 0.024,
    0.009,
    isMoth || isDendro ? C('#2d4f2e') : sepalDeep,
    sepalFresh,
    near ? 7 : 4,
    near ? 14 : 7,
    2,
    0.2,
  )

  const openCount = far ? min(4, n) : n
  const baseR = isDancing ? 0.25 : isVanda ? 0.48 : isMoth ? 0.43 : isCym ? 0.39 : 0.35
  const pcx = near ? 9 : far ? 3 : 5
  const pcy = near ? 8 : far ? 3 : 5

  for (let j = 0; j < openCount; j++) {
    const f = j / max(1, openCount)
    const st = 0.17 + 0.64 * f
    const side = j % 2 ? 1 : -1
    const node = rachis.getPoint(st)
    const spread = (isDancing ? 0.46 : 0.35) * (1 - 0.32 * f)
    const o = node.clone().add(V(side * spread, isMoth ? 0.05 : 0.11, 0.13 + 0.04 * (j % 2)))

    // Branching zig-zag pedicel on Dancing Lady; sleek curved ovary-pedicel on others
    if (isDancing && !far && j % 2 === 0) {
      const fork = node.clone().lerp(o, 0.52).add(V(side * 0.06, -0.04, 0.02))
      curveTube(b, [node, fork, o], 0.013, 0.008, sepalMid, sepalFresh, 4, 4, 2, 0.2)
    } else {
      tubeSeg(b, node, o, 0.015, 0.011, sepalMid, blend(sepalFresh, lo, 0.35), near ? 5 : 3, 2, 0.22)
    }

    const face = unitDir(V(side * 0.42, isMoth ? 0.18 : 0.32, 1))
    const rot = orientTo(face)
    const r = baseR * (1 - 0.16 * f)

    // 1. DORSAL SEPAL (12 o'clock, a = -PI/2)
    petal(b, {
      origin: o,
      angle: -PI * 0.5,
      length: r * (isCym ? 1.08 : isDancing ? 0.68 : 0.96),
      width: r * (isMoth || isVanda ? 0.48 : isCym ? 0.3 : isDancing ? 0.22 : 0.32),
      widestAt: isMoth || isVanda ? 0.56 : 0.46,
      claw: isMokara || isDancing ? 0.16 : 0.28,
      tipPoint: isMoth || isVanda ? 0.24 : 0.86,
      lift: r * (isCym ? 0.28 : 0.14),
      arch: 0.15,
      incurve: isCym ? 0.22 : 0.06,
      recurve: isDancing || isMokara ? 0.22 : 0.06,
      cup: 0.24,
      ruffle: isDancing || isDendro ? 0.12 : 0.03,
      rot,
      baseColor: isDancing ? C('#8c3810') : blend(lo, hi, 0.25),
      midColor: isDancing ? C('#c95816') : blend(lo, hi, 0.58),
      tipColor: hi,
      stripeColor: isVanda || isMokara ? tint(lo, 0.65) : undefined,
      stripeAmp: isVanda ? 0.42 : isMokara ? 0.25 : 0,
      occBase: 0.38,
      occTip: 0.06,
      cols: pcx,
      rows: pcy,
    })

    // 2. TWO LATERAL SEPALS (~4:30 & 7:30 o'clock)
    for (const s of [-1, 1]) {
      petal(b, {
        origin: o,
        angle: PI * 0.5 + s * (isMoth ? 0.62 : 0.72),
        length: r * (isDancing ? 0.62 : 0.94),
        width: r * (isMoth || isVanda ? 0.44 : isCym ? 0.28 : 0.28),
        widestAt: 0.5,
        claw: 0.24,
        tipPoint: isMoth || isVanda ? 0.32 : 0.88,
        lift: r * 0.06,
        arch: 0.12,
        recurve: 0.14,
        cup: 0.18,
        keel: 0.08,
        rot,
        baseColor: isDancing ? C('#8c3810') : lo,
        midColor: blend(lo, hi, 0.48),
        tipColor: blend(lo, hi, 0.88),
        stripeColor: isVanda ? tint(lo, 0.62) : undefined,
        stripeAmp: isVanda ? 0.4 : 0,
        occBase: 0.42,
        occTip: 0.06,
        cols: pcx,
        rows: pcy,
      })
    }

    // 3. TWO LATERAL WING PETALS (~2:30 & 9:30 o'clock)
    for (const s of [-1, 1]) {
      petal(b, {
        origin: o,
        angle: -PI * 0.5 + s * (isMoth ? 1.32 : 1.18),
        length: r * (isMoth ? 1.06 : isVanda ? 1.02 : isDancing ? 0.68 : 0.98),
        width:
          r *
          (isMoth
            ? 0.82
            : isVanda
              ? 0.66
              : isDendro
                ? 0.52
                : isCym
                  ? 0.3
                  : isDancing
                    ? 0.24
                    : 0.34),
        widestAt: isMoth || isVanda ? 0.64 : 0.52,
        claw: isMoth ? 0.14 : 0.22,
        tipPoint: isMoth || isVanda ? 0.14 : isDendro ? 0.36 : 0.86,
        lift: r * (isMoth ? 0.2 : 0.18),
        arch: 0.14,
        incurve: isMoth ? 0.08 : isCym ? 0.14 : 0,
        recurve: isDancing || isMokara ? 0.2 : 0.05,
        cup: isMoth ? 0.22 : 0.18,
        ruffle: isDendro || isDancing ? 0.14 : 0.04,
        rot,
        baseColor: blend(lo, hi, 0.35),
        midColor: blend(lo, hi, 0.72),
        tipColor: hi,
        edgeColor: isCym ? cream : undefined,
        stripeColor: isVanda ? tint(lo, 0.6) : undefined,
        stripeAmp: isVanda ? 0.45 : 0,
        occBase: 0.36,
        occTip: 0.05,
        cols: near && (isMoth || isVanda) ? 12 : pcx,
        rows: near && (isMoth || isVanda) ? 10 : pcy,
      })
    }

    // 4. SCULPTED 3-LOBED LABELLUM (LIP) at 6 o'clock (a = +PI/2)!
    const lipOrigin = o.clone().addScaledVector(face, r * 0.06)
    const lipMain = isDancing ? hi : isCym ? ivory : isMoth ? blend(wine, lo, 0.38) : wine
    const lipTip = isDancing ? hi : isCym ? C('#9e1b3c') : isMoth ? hi : blend(wine, lo, 0.45)

    // Lateral throat side-lobes curling upward around column
    if (!far) {
      for (const s of [-1, 1]) {
        petal(b, {
          origin: lipOrigin,
          angle: PI * 0.5 + s * 0.46,
          length: r * (isDancing ? 0.42 : 0.46),
          width: r * 0.22,
          widestAt: 0.6,
          claw: 0.3,
          tipPoint: 0.3,
          lift: r * 0.42,
          arch: 0.18,
          incurve: 0.36,
          cup: 0.42,
          rot,
          baseColor: gold,
          midColor: lipMain,
          tipColor: isCym ? wine : lipTip,
          occBase: 0.66,
          occTip: 0.2,
          cols: near ? 6 : 3,
          rows: near ? 5 : 3,
        })
      }
    }

    // Flaring mid-lobe (wide golden dancing skirt on Oncidium; hastate anchor on Moth; wine-rimmed boat on Cymbidium)
    petal(b, {
      origin: lipOrigin,
      angle: PI * 0.5,
      length: r * (isDancing ? 1.42 : isCym ? 0.78 : 0.68),
      width: r * (isDancing ? 1.05 : isCym ? 0.44 : isMoth ? 0.42 : 0.34),
      widestAt: isDancing ? 0.78 : 0.64,
      claw: isDancing ? 0.14 : 0.25,
      tipPoint: isDancing ? 0.08 : isMoth ? 0.75 : 0.32,
      notch: isDancing ? 0.18 : 0,
      teeth: 1,
      lift: r * (isDancing ? 0.24 : 0.3),
      arch: 0.18,
      recurve: isCym ? 0.34 : isDancing ? 0.12 : 0.08,
      incurve: isMoth ? 0.24 : 0,
      cup: isDancing ? 0.14 : 0.34,
      ruffle: isDancing ? 0.24 : isCym ? 0.14 : 0.06,
      ruffleFreq: 12,
      rot,
      baseColor: isDancing ? C('#b53312') : gold,
      midColor: lipMain,
      tipColor: lipTip,
      edgeColor: isCym ? C('#8f1535') : undefined,
      blotchColor: isDancing ? C('#9e280e') : gold,
      blotchSize: 0.34,
      occBase: 0.62,
      occTip: 0.08,
      cols: near ? (isDancing ? 14 : 9) : far ? 3 : 6,
      rows: near ? (isDancing ? 11 : 8) : far ? 3 : 5,
    })

    // 5. 3D Gynostemium Column + Golden Callus Crest!
    const colTip = o.clone().addScaledVector(face, r * 0.24)
    if (!far) {
      tubeSeg(b, o, colTip, r * 0.085, r * 0.07, cream, ivory, near ? 6 : 4, 0, 0.35)
    }
    b.bead(colTip, r * 0.075, r * 0.065, isVanda ? cream : gold, near ? 6 : 4, 3, 0.12)
  }

  // Plump glossy unopened buds tapering at the raceme tip!
  const budCount = far ? 1 : 2
  for (let k = 0; k < budCount; k++) {
    const bt = 0.88 + 0.09 * k
    const bNode = rachis.getPoint(bt)
    const side = (openCount + k) % 2 ? 1 : -1
    const bPos = bNode.clone().add(V(side * 0.1 * (1 - 0.3 * k), 0.05, 0.06))
    tubeSeg(b, bNode, bPos, 0.009, 0.007, sepalMid, sepalFresh, 3, 2, 0.2)
    const br = baseR * (0.28 - 0.07 * k)
    b.bead(bPos, br, br * 1.45, blend(sepalFresh, lo, 0.55 - 0.2 * k), near ? 7 : 4, 0, 0.16)
  }
}

// ============================================================================
// 6. SPIRE, BELL, SPRAY, PLUME, UMBEL & BERRIES FORMS
// ============================================================================
function sculptInflorescence(
  b: Builder,
  id: string,
  form: string,
  lo: T.Color,
  hi: T.Color,
  n: number,
  lod: number,
) {
  const near = lod === 0,
    far = lod === 2

  // --------------------------------------------------------------------------
  // UMBEL (ammi, yarrow, agapanthus)
  // --------------------------------------------------------------------------
  if (form === 'umbel') {
    if (id === 'agapanthus') {
      // Spherical firework umbel of 6-tepal blue-violet lily trumpets + papery green spathe bracts!
      sepals(b, 2, 0.05, 0.0, 0.34, 0.13, 'reflexed', lod, 1, 0.4)
      const total = far ? 9 : near ? 20 : max(13, n)
      for (let j = 0; j < total; j++) {
        const f = (j + 0.4) / total
        const yDir = 1 - 1.15 * f
        const hRad = ssqrt(max(0.04, 1 - yDir * yDir))
        const a = j * GOLDEN
        const dir = unitDir(V(hRad * cos(a), 0.45 + 0.75 * (1 - f), hRad * sin(a)))
        const pedLen = 0.46 + 0.12 * sin(j * 3)
        const o = dir.clone().multiplyScalar(pedLen).add(V(0, 0.14, 0))
        tubeSeg(b, V(0, 0.04, 0), o, 0.015, 0.011, sepalMid, blend(sepalFresh, lo, 0.35), near ? 5 : 3, 2, 0.24)
        const rot = orientTo(dir)
        const isBud = j >= total - (far ? 2 : 4)
        if (isBud) {
          b.bead(o.clone().addScaledVector(dir, 0.09), 0.055, 0.12, blend(lo, hi, 0.35), near ? 6 : 4, 0, 0.18)
        } else {
          // Funnel base + 6 flaring striped tepals + stamens!
          const mouth = o.clone().addScaledVector(dir, 0.1)
          if (!far) tubeSeg(b, o, mouth, 0.018, 0.042, lo, blend(lo, hi, 0.4), 4, 0, 0.36)
          for (let k = 0; k < 6; k++) {
            petal(b, {
              origin: far ? o : mouth,
              angle: (k * TAU) / 6,
              length: 0.22,
              width: 0.068,
              widestAt: 0.56,
              claw: 0.32,
              tipPoint: 0.75,
              lift: 0.13,
              arch: 0.08,
              recurve: 0.16,
              cup: 0.2,
              rot,
              baseColor: lo,
              midColor: hi,
              tipColor: blend(hi, cream, 0.25),
              stripeColor: tint(lo, 0.72),
              stripeAmp: 0.55,
              occBase: 0.4,
              occTip: 0.06,
              cols: near ? 4 : 2,
              rows: near ? 4 : 2,
            })
          }
          if (!far) {
            const stTip = mouth.clone().addScaledVector(dir, 0.16)
            tubeSeg(b, mouth, stTip, 0.006, 0.004, hi, cream, 3, 2, 0.2)
            b.bead(stTip, 0.018, 0.022, C('#3a2b78'), 4, 3, 0.1)
          }
        }
      }
      return
    }

    // Compound flat-topped / gently domed umbel: ammi (Queen Anne's Lace) & yarrow!
    const isAmmi = id === 'ammi'
    sepals(b, isAmmi ? 7 : 5, 0.04, 0.02, 0.38, isAmmi ? 0.05 : 0.09, 'reflexed', lod, 1)
    const rays = far ? 8 : near ? (isAmmi ? 18 : 16) : n
    for (let j = 0; j < rays; j++) {
      const f = (j + 0.35) / rays
      const rt = ssqrt(f)
      const a = j * GOLDEN
      const spread = (isAmmi ? 0.82 : 0.72) * rt
      const domeY = (isAmmi ? 0.86 : 0.8) - (isAmmi ? 0.22 : 0.12) * rt * rt
      const hub = radial(a, spread, domeY)
      curveTube(
        b,
        [V(0, 0, 0), radial(a, spread * 0.45, domeY * 0.56), hub],
        0.016,
        0.009,
        sepalDeep,
        sepalFresh,
        near ? 4 : 3,
        3,
        2,
        0.24,
      )

      const subCount = far ? 1 : isAmmi ? (near ? 4 : 2) : near ? 3 : 2
      for (let m = 0; m < subCount; m++) {
        const sa = a + (m * TAU) / max(1, subCount)
        const sr = subCount === 1 ? 0 : (isAmmi ? 0.13 : 0.11) * (m === 0 ? 0.15 : 1)
        const fo = hub.clone().add(radial(sa, sr, subCount === 1 ? 0 : 0.05 + 0.015 * (m === 0 ? 1 : 0)))
        if (subCount > 1 && m > 0) tubeSeg(b, hub, fo, 0.007, 0.005, sepalMid, sepalFresh, 3, 2, 0.2)
        const fDir = unitDir(radial(a, 0.32 * rt, 1))
        const rot = orientTo(fDir)
        const fr = isAmmi ? (far ? 0.16 : 0.095) : far ? 0.18 : 0.125
        for (let k = 0; k < 5; k++) {
          petal(b, {
            origin: fo,
            angle: (k * TAU) / 5 + j,
            length: fr,
            width: fr * (isAmmi ? 0.52 : 0.64),
            widestAt: 0.68,
            claw: 0.22,
            tipPoint: 0.18,
            notch: isAmmi ? 0.08 : 0.04,
            teeth: 1,
            lift: fr * 0.18,
            arch: 0.08,
            cup: 0.16,
            rot,
            baseColor: lo,
            midColor: blend(lo, hi, 0.6),
            tipColor: hi,
            occBase: 0.3,
            occTip: 0.05,
            cols: near && !isAmmi ? 3 : 2,
            rows: near && !isAmmi ? 3 : 2,
          })
        }
        b.bead(
          fo.clone().addScaledVector(fDir, 0.018),
          fr * 0.26,
          fr * 0.22,
          isAmmi ? C('#c8d98b') : amber,
          4,
          3,
          0.12,
        )
      }
    }
    // Queen Anne's Lace iconic single dark-purple droplet floret in the very center!
    if (isAmmi && !far) b.bead(V(0, 0.9, 0), 0.032, 0.036, wine, 5, 0, 0.1)
    return
  }

  // --------------------------------------------------------------------------
  // BERRIES (hypericum, winterberry)
  // --------------------------------------------------------------------------
  if (form === 'berries') {
    const isWinter = id === 'winterberry'
    const mainPts = [
      V(0, 0, 0),
      V(0.05, 0.45, 0.02),
      V(-0.04, 0.96, -0.03),
      V(0.06, 1.42, 0.04),
      V(0.02, 1.72, 0.01),
    ]
    const main = new T.CatmullRomCurve3(mainPts)
    curveTube(
      b,
      mainPts,
      isWinter ? 0.03 : 0.024,
      0.011,
      isWinter ? woodBark : sepalDeep,
      isWinter ? C('#73533b') : sepalMid,
      near ? 6 : 4,
      near ? 12 : 6,
      2,
      0.24,
    )

    if (!isWinter) {
      // Opposite ovate veined green Hypericum leaves!
      const leafPairs = far ? 2 : 3
      for (let p = 0; p < leafPairs; p++) {
        const lt = 0.16 + 0.24 * p
        const node = main.getPoint(lt)
        const baseA = p * (PI * 0.5) + 0.3
        for (const s of [0, PI]) {
          petal(b, {
            origin: node,
            angle: baseA + s,
            length: 0.48 - 0.06 * p,
            width: 0.19,
            widestAt: 0.46,
            claw: 0.22,
            tipPoint: 0.72,
            lift: 0.18,
            arch: 0.12,
            recurve: 0.1,
            cup: 0.2,
            keel: -0.16,
            baseColor: sepalDeep,
            midColor: sepalMid,
            tipColor: sepalFresh,
            occBase: 0.4,
            occTip: 0.08,
            kind: 1,
            cols: near ? 6 : 3,
            rows: near ? 6 : 3,
          })
        }
      }
    } else if (!far) {
      // Forked woody lateral twigs on Winterberry!
      for (let k = 0; k < 3; k++) {
        const n0 = main.getPoint(0.26 + 0.24 * k)
        const a = k * 2.2 + 0.5
        const n1 = n0.clone().add(radial(a, 0.34, 0.32))
        curveTube(b, [n0, n0.clone().lerp(n1, 0.5).add(V(0, 0.04, 0)), n1], 0.017, 0.008, woodBark, C('#73533b'), 4, 4, 2, 0.24)
      }
    }

    const total = far ? min(9, n) : near ? (isWinter ? 22 : 12) : n
    for (let j = 0; j < total; j++) {
      const f = (j + 0.4) / total
      const a = j * GOLDEN
      const node = main.getPoint(0.2 + 0.75 * f)
      const spread = isWinter ? (0.08 + 0.22 * ((j % 3) / 2)) * (1 - 0.35 * f) : 0.46 * (1 - 0.52 * f)
      const o = node.clone().add(radial(a, spread, isWinter ? 0.06 : 0.24))
      tubeSeg(
        b,
        node,
        o,
        0.013,
        0.009,
        isWinter ? woodBark : sepalMid,
        isWinter ? woodBark : sepalFresh,
        near ? 4 : 3,
        2,
        0.24,
      )
      const dir = unitDir(o.clone().sub(node).add(V(0, 0.45, 0)))
      const rot = orientTo(dir)

      // 5 persistent green star sepals cradling Hypericum berry (tiny dark calyx on Winterberry)!
      if (!isWinter) {
        for (let k = 0; k < 5; k++) {
          petal(b, {
            origin: o,
            angle: (k * TAU) / 5 + j,
            length: 0.19,
            width: 0.062,
            widestAt: 0.42,
            claw: 0.3,
            tipPoint: 0.92,
            lift: 0.03,
            recurve: 0.14,
            cup: 0.22,
            rot,
            baseColor: sepalDeep,
            midColor: sepalMid,
            tipColor: sepalFresh,
            occBase: 0.45,
            occTip: 0.12,
            kind: 1,
            cols: near ? 3 : 2,
            rows: near ? 3 : 2,
          })
        }
      } else if (!far) {
        b.bead(o, 0.036, 0.022, woodBark, 4, 1, 0.4)
      }

      // Plump glossy sculpted berry + apical style dot!
      const br = isWinter ? 0.105 : 0.145 * (1.06 - 0.22 * f)
      const bh = isWinter ? 0.105 : br * 1.24
      const berryCenter = o.clone().addScaledVector(dir, bh * 0.82)
      const bCol = blend(lo, hi, 0.28 + 0.55 * (0.5 + 0.5 * cos(j * 3.1)))
      b.bead(berryCenter, br, bh, bCol, near ? 12 : far ? 5 : 8, 0, 0.08)
      if (!far) {
        b.bead(
          berryCenter.clone().addScaledVector(dir, bh * 0.96),
          0.018,
          0.012,
          C('#3b1b14'),
          4,
          3,
          0.25,
        )
      }
    }
    return
  }

  // --------------------------------------------------------------------------
  // PLUME (astilbe, solidago)
  // --------------------------------------------------------------------------
  if (form === 'plume') {
    const isAstilbe = id === 'astilbe'
    const mainPts = [
      V(0, 0, 0),
      V(0.03, 0.46, 0.02),
      V(-0.02, 0.98, 0.04),
      V(0.02, 1.48, 0.02),
      V(0, 1.82, 0),
    ]
    const main = new T.CatmullRomCurve3(mainPts)
    curveTube(
      b,
      mainPts,
      0.025,
      0.008,
      isAstilbe ? C('#5c342e') : sepalDeep,
      isAstilbe ? blend(sepalMid, lo, 0.45) : sepalFresh,
      near ? 6 : 4,
      near ? 12 : 6,
      2,
      0.24,
    )

    // Species basal leaves (compound bronze-green toothed leaflets on Astilbe; narrow lance leaves on Solidago)
    const leafCnt = far ? 2 : 4
    for (let l = 0; l < leafCnt; l++) {
      const a = l * GOLDEN + 0.4
      const node = main.getPoint(0.06 + 0.08 * l)
      petal(b, {
        origin: node,
        angle: a,
        length: 0.48 - 0.05 * l,
        width: isAstilbe ? 0.16 : 0.095,
        widestAt: 0.45,
        tipPoint: 0.92,
        lift: 0.22,
        arch: 0.14,
        recurve: 0.14,
        cup: 0.16,
        keel: -0.16,
        ruffle: isAstilbe ? 0.08 : 0,
        ruffleFreq: 16,
        baseColor: isAstilbe ? C('#2f4a28') : sepalDeep,
        midColor: sepalMid,
        tipColor: sepalFresh,
        occBase: 0.4,
        occTip: 0.1,
        kind: 1,
        cols: near ? 5 : 2,
        rows: near ? 5 : 2,
      })
    }

    const branches = far ? 6 : near ? 12 : max(8, n)
    for (let j = 0; j < branches; j++) {
      const f = j / branches
      const a = j * GOLDEN
      const node = main.getPoint(0.2 + 0.72 * f)
      const span = (isAstilbe ? 0.62 : 0.72) * (1 - 0.72 * f) + 0.08
      const midPt = node.clone().add(radial(a, span * 0.55, isAstilbe ? 0.24 : 0.22))
      const tipPt = node.clone().add(radial(a, span, isAstilbe ? 0.46 * (1 - 0.35 * f) : 0.18))
      const subCurve = new T.CatmullRomCurve3([node, midPt, tipPt])
      curveTube(
        b,
        [node, midPt, tipPt],
        0.013,
        0.005,
        isAstilbe ? blend(sepalMid, lo, 0.5) : sepalMid,
        lo,
        3,
        4,
        2,
        0.24,
      )

      const tufts = far ? 4 : near ? 12 : 7
      for (let k = 0; k < tufts; k++) {
        const kt = (k + 0.35) / tufts
        const p = subCurve.getPoint(kt)
        const tr = (0.082 - 0.036 * kt) * (1 - 0.25 * f)
        const col = blend(lo, hi, 0.25 + 0.7 * kt * (1 - 0.2 * f))
        b.bead(p.clone().add(V(0, 0.02, 0)), tr, tr * 1.15, col, near ? 5 : 4, 3, mix(0.32, 0.08, kt))
        if (near && k % 2 === 0) {
          for (let s = 0; s < 3; s++) {
            const sa = a + (s * TAU) / 3 + k
            const st = p.clone().add(radial(sa, tr * 1.35, tr * 1.25))
            tubeSeg(b, p, st, 0.005, 0.003, lo, hi, 3, 3, 0.12)
          }
        }
      }
    }
    return
  }

  // --------------------------------------------------------------------------
  // SPRAY (wax, spirea, caspia, forsythia)
  // --------------------------------------------------------------------------
  if (form === 'spray') {
    const isWax = id === 'wax',
      isSpirea = id === 'spirea',
      isCaspia = id === 'caspia',
      isForsythia = id === 'forsythia'

    const archAmt = isSpirea ? 0.36 : isForsythia ? 0.2 : 0.12
    const mainPts = [
      V(0, 0, 0),
      V(archAmt * 0.25, 0.45, 0.04),
      V(archAmt * 0.65, 0.95, 0.1),
      V(archAmt, 1.4, 0.16),
      V(archAmt * 1.15, 1.72, 0.22),
    ]
    const main = new T.CatmullRomCurve3(mainPts)
    const stemC0 = isForsythia || isWax || isSpirea ? woodBark : sepalDeep
    const stemC1 = isForsythia ? C('#7d613e') : isWax ? C('#586e3b') : sepalMid
    curveTube(b, mainPts, 0.024, 0.009, stemC0, stemC1, near ? 6 : 4, near ? 12 : 6, 2, 0.22)

    const total = far ? min(8, n) : near ? max(n + 4, 16) : n
    for (let j = 0; j < total; j++) {
      const f = (j + 0.3) / total
      const a = isSpirea ? -0.5 + 1.0 * sin(j * 2.1) : j * GOLDEN
      const node = main.getPoint(0.14 + 0.82 * f)

      if (isForsythia) {
        // Opposite paired 4-strapped deep-golden bell-stars directly along woody nodes!
        for (const side of [-1, 1]) {
          if (far && side === -1) continue
          const fa = a + (side > 0 ? 0 : PI)
          const o = node.clone().add(radial(fa, 0.07, 0.03))
          tubeSeg(b, node, o, 0.01, 0.008, woodBark, sepalMid, 3, 2, 0.28)
          const dir = unitDir(radial(fa, 0.85, -0.15 + 0.35 * (1 - f)))
          const rot = orientTo(dir)
          for (let k = 0; k < 4; k++) {
            petal(b, {
              origin: o,
              angle: (k * TAU) / 4 + 0.4,
              length: 0.27 * (1.08 - 0.3 * f),
              width: 0.072,
              widestAt: 0.56,
              claw: 0.35,
              tipPoint: 0.48,
              lift: 0.13,
              arch: 0.1,
              recurve: 0.16,
              cup: 0.22,
              twist: 0.12,
              rot,
              baseColor: amber,
              midColor: lo,
              tipColor: hi,
              occBase: 0.42,
              occTip: 0.06,
              cols: near ? 4 : 2,
              rows: near ? 5 : 3,
            })
          }
          if (!far) b.bead(o.clone().addScaledVector(dir, 0.045), 0.025, 0.03, amber, 4, 3, 0.18)
        }
        continue
      }

      const spread = (isCaspia ? 0.68 : isWax ? 0.52 : 0.28) * (1 - 0.55 * f) + 0.06
      const twigTip = node.clone().add(radial(a, spread, isSpirea ? 0.14 : 0.28 * (1 - 0.3 * f)))
      tubeSeg(b, node, twigTip, 0.012, 0.006, stemC1, sepalFresh, 3, 2, 0.22)

      // Pine-needle leaves on Waxflower; tender spring leaflets on Spirea
      if ((isWax || isSpirea) && !far && j % 2 === 0) {
        petal(b, {
          origin: node.clone().lerp(twigTip, 0.45),
          angle: a + 0.7,
          length: isWax ? 0.24 : 0.22,
          width: isWax ? 0.024 : 0.075,
          widestAt: 0.45,
          tipPoint: 0.96,
          lift: 0.12,
          cup: 0.18,
          keel: -0.15,
          baseColor: sepalDeep,
          midColor: sepalMid,
          tipColor: sepalFresh,
          occBase: 0.35,
          occTip: 0.08,
          kind: 1,
          cols: 2,
          rows: 3,
        })
      }

      // Sub-florets on each spray branchlet (dome corymb on Spirea, airy cloud on Caspia, waxy saucers + pearl buds on Wax)
      const sub = far ? 1 : isCaspia ? (near ? 4 : 2) : isSpirea ? (near ? 4 : 2) : near ? 2 : 1
      for (let m = 0; m < sub; m++) {
        const sa = a + (m * TAU) / max(1, sub)
        const fo =
          m === 0
            ? twigTip
            : twigTip.clone().add(radial(sa, isSpirea ? 0.085 : 0.12, isSpirea ? 0.03 : 0.08))
        if (m > 0) tubeSeg(b, twigTip, fo, 0.006, 0.004, sepalMid, sepalFresh, 3, 2, 0.2)
        const dir = unitDir(radial(sa, isSpirea ? 0.35 : 0.65, 1))
        const rot = orientTo(dir)

        if (isWax && m === 1) {
          // Glossy unopened waxflower pearl bud!
          b.bead(fo, 0.052, 0.058, blend(lo, cream, 0.5), near ? 6 : 4, 0, 0.14)
          continue
        }

        const fr = isCaspia ? 0.085 : isSpirea ? 0.105 : 0.185 * (1.05 - 0.2 * f)
        for (let k = 0; k < 5; k++) {
          petal(b, {
            origin: fo,
            angle: (k * TAU) / 5 + j,
            length: fr,
            width: fr * (isWax ? 0.56 : 0.62),
            widestAt: isWax ? 0.52 : 0.65,
            claw: 0.24,
            tipPoint: isWax ? 0.68 : 0.2,
            lift: fr * (isCaspia ? 0.42 : 0.22),
            arch: 0.08,
            cup: 0.24,
            rot,
            baseColor: lo,
            midColor: blend(lo, hi, 0.58),
            tipColor: hi,
            occBase: 0.36,
            occTip: 0.06,
            cols: near && isWax ? 4 : 2,
            rows: near && isWax ? 4 : 2,
          })
        }
        b.bead(
          fo.clone().addScaledVector(dir, 0.018),
          fr * (isWax ? 0.28 : 0.24),
          fr * 0.2,
          isWax ? wine : isCaspia ? cream : gold,
          near ? 5 : 4,
          3,
          0.16,
        )
      }
    }
    return
  }

  // --------------------------------------------------------------------------
  // BELL (valley, freesia, gladiolus, foxglove, ireland, tuberose)
  // --------------------------------------------------------------------------
  if (form === 'bell') {
    if (id === 'valley') {
      // Lily of the Valley: broad sheathing emerald basal leaf + arching scape + pendulous scalloped white urn-bells!
      petal(b, {
        origin: V(-0.06, 0.02, -0.04),
        angle: -2.2,
        length: 1.38,
        width: 0.38,
        widestAt: 0.5,
        claw: 0.16,
        tipPoint: 0.88,
        lift: 0.92,
        arch: 0.24,
        recurve: 0.12,
        cup: 0.34,
        keel: -0.14,
        baseColor: C('#1f5430'),
        midColor: C('#337a42'),
        tipColor: C('#579e54'),
        occBase: 0.48,
        occTip: 0.1,
        kind: 1,
        cols: near ? 10 : far ? 3 : 6,
        rows: near ? 12 : far ? 4 : 7,
      })

      const scapePts = [
        V(0, 0, 0),
        V(0.04, 0.52, 0.04),
        V(0.14, 1.05, 0.1),
        V(0.32, 1.44, 0.18),
        V(0.54, 1.56, 0.24),
      ]
      const scape = new T.CatmullRomCurve3(scapePts)
      curveTube(b, scapePts, 0.02, 0.007, sepalDeep, sepalFresh, near ? 6 : 4, near ? 14 : 7, 2, 0.2)

      const bells = far ? 5 : near ? 8 : n
      for (let j = 0; j < bells; j++) {
        const f = j / bells
        const st = 0.28 + 0.68 * f
        const node = scape.getPoint(st)
        const pedTip = node.clone().add(V(0.11 * (1 - 0.35 * f), -0.1 - 0.04 * (1 - f), 0.05 * (j % 2 ? 1 : -1)))
        curveTube(
          b,
          [node, node.clone().lerp(pedTip, 0.5).add(V(0.03, 0.02, 0)), pedTip],
          0.008,
          0.005,
          sepalMid,
          sepalFresh,
          3,
          3,
          2,
          0.18,
        )

        const isBud = j >= bells - 1
        const r = (0.145 - 0.04 * f) * (isBud ? 0.68 : 1)
        if (isBud) {
          b.bead(pedTip.clone().add(V(0, -r * 0.85, 0)), r * 0.78, r * 0.95, hi, near ? 7 : 4, 0, 0.12)
          continue
        }
        // Pendulous globose scalloped urn-bell with 6 dainty recurved rim teeth!
        const hangDir = unitDir(V(0.12, -1, 0.04))
        const rot = orientTo(hangDir)
        b.patch(near ? 20 : far ? 8 : 12, near ? 9 : far ? 4 : 6, (u, v) => {
          const ang = PI * u
          const belly = sin(0.16 + v * 2.52)
          const neck = 1 - 0.12 * exp(-((v - 0.8) ** 2) / 0.012)
          const flare = 0.24 * smooth(0.78, 1.0, v)
          const tooth = 0.11 * smooth(0.82, 1.0, v) * (0.5 + 0.5 * cos(6 * ang))
          const w = max(0.004, r * (belly * neck + flare + tooth * 0.45))
          const h = r * (1.58 * v + tooth - 0.08 * smooth(0.9, 1.0, v))
          const pos = radial(ang, w, h).applyQuaternion(rot).add(pedTip)
          const col = blend(lo, hi, 0.25 + 0.75 * v)
          return [pos, col, mix(0.28, 0.06, v), 0]
        })
        if (!far) b.bead(pedTip.clone().addScaledVector(hangDir, r * 1.1), 0.026, 0.03, gold, 4, 3, 0.25)
      }
      return
    }

    if (id === 'freesia') {
      // Freesia: signature horizontal-angled zig-zag comb rachis with upward-facing 6-tepal funnels + graduated buds!
      const combPts = [
        V(0, 0, 0),
        V(-0.04, 0.52, 0.02),
        V(0.02, 0.96, 0.05),
        V(0.28, 1.14, 0.1),
        V(0.66, 1.24, 0.16),
      ]
      const comb = new T.CatmullRomCurve3(combPts)
      curveTube(b, combPts, 0.021, 0.008, sepalDeep, sepalFresh, near ? 6 : 4, near ? 12 : 6, 2, 0.2)

      const count = far ? 5 : 7
      for (let j = 0; j < count; j++) {
        const f = j / count
        const node = comb.getPoint(0.46 + 0.5 * f)
        // Small green clasping bract at comb node
        if (!far) b.bead(node, 0.028, 0.038, sepalMid, 4, 1, 0.35)
        const dir = unitDir(V(0.18 + 0.25 * f, 1, 0.08 * (j % 2 ? 1 : -1)))
        const rot = orientTo(dir)
        const openAmt = cl(1.18 - 1.25 * f, 0, 1)

        if (openAmt < 0.25) {
          // Unopened green-gold terminal freesia bud!
          const budP = node.clone().addScaledVector(dir, 0.11)
          b.bead(budP, 0.048 * (1.2 - 0.3 * f), 0.12, blend(sepalFresh, lo, 0.35 + openAmt), near ? 6 : 4, 0, 0.16)
          continue
        }

        const r = 0.22 * (0.7 + 0.35 * openAmt)
        // Slender funnel tube flaring into 6 rounded tepals with deep golden throat blaze!
        b.patch(near ? 14 : 6, near ? 5 : 3, (u, v) => {
          const ang = PI * u
          const w = max(0.015, r * (0.14 + 0.42 * v * v))
          const pos = radial(ang, w, r * 1.15 * v).applyQuaternion(rot).add(node)
          return [pos, blend(sepalFresh, lo, 0.35 + 0.65 * v), mix(0.42, 0.2, v), 0]
        })
        const mouth = node.clone().addScaledVector(dir, r * 1.08)
        for (let k = 0; k < 6; k++) {
          petal(b, {
            origin: mouth,
            angle: (k * TAU) / 6 + 0.2,
            length: r * 0.95,
            width: r * (k % 2 ? 0.46 : 0.38),
            widestAt: 0.58,
            claw: 0.32,
            tipPoint: 0.32,
            lift: r * (0.42 - 0.18 * openAmt),
            arch: 0.14,
            recurve: 0.16 * openAmt,
            cup: 0.26,
            rot,
            baseColor: amber,
            midColor: blend(lo, hi, 0.55),
            tipColor: hi,
            blotchColor: k === 0 ? amber : undefined,
            blotchSize: k === 0 ? 0.45 : 0,
            occBase: 0.48,
            occTip: 0.06,
            cols: near ? 6 : 3,
            rows: near ? 6 : 3,
          })
        }
        if (!far) b.bead(mouth.clone().addScaledVector(dir, r * 0.28), 0.025, 0.04, gold, 4, 3, 0.16)
      }
      return
    }

    if (id === 'ireland') {
      // Bells of Ireland: whorled tiers of broad netted-vein apple-green shell calyces cradling dainty white inner bells!
      const stemPts = [V(0, 0, 0), V(0.04, 0.5, 0.02), V(-0.03, 1.08, 0.04), V(0.03, 1.56, 0.02), V(0, 1.86, 0)]
      const stem = new T.CatmullRomCurve3(stemPts)
      curveTube(b, stemPts, 0.026, 0.011, sepalDeep, sepalFresh, near ? 6 : 4, near ? 12 : 6, 2, 0.22)

      const tiers = far ? 5 : near ? 8 : 6
      for (let tIdx = 0; tIdx < tiers; tIdx++) {
        const tf = tIdx / tiers
        const node = stem.getPoint(0.16 + 0.78 * tf)
        const perWhorl = far ? 2 : 3
        for (let w = 0; w < perWhorl; w++) {
          const a = tIdx * 1.1 + (w * TAU) / perWhorl
          const dir = unitDir(radial(a, 0.88, 0.42 + 0.25 * tf))
          const o = node.clone().add(radial(a, 0.04, 0))
          const rot = orientTo(dir)
          const r = 0.26 * (1.06 - 0.42 * tf)

          // Wide translucent apple-green funnel-shell calyx (kind = 1 for crisp leaf vein relief!)
          b.patch(near ? 18 : far ? 7 : 11, near ? 8 : 4, (u, v) => {
            const ang = PI * u
            const flare = 0.16 + 0.92 * spow(v, 0.78)
            const lobe = 1 + 0.08 * cos(5 * ang) * smooth(0.55, 1.0, v)
            const crinkle = 0.025 * sin(14 * ang) * v * v
            const rad = max(0.01, r * (flare * lobe + crinkle))
            const h = r * (1.28 * v - 0.08 * cos(5 * ang) * v * v)
            const pos = radial(ang, rad, h).applyQuaternion(rot).add(o)
            const col = blend(lo, hi, 0.22 + 0.76 * v)
            return [pos, col, mix(0.56, 0.08, v), 1]
          })

          // Tiny fragrant pure-white two-lipped inner corolla nestled inside each green shell!
          if (!far || tIdx < 3) {
            const innerP = o.clone().addScaledVector(dir, r * 0.56)
            b.bead(innerP, r * 0.22, r * 0.28, cream, near ? 6 : 4, 0, 0.28)
          }
        }
      }
      return
    }

    if (id === 'foxglove') {
      // Foxglove: tall woodland spire with one-sided cascade of pendulous spotted thimble-bells + ascending peak buds!
      const stemPts = [V(0, 0, 0), V(0.03, 0.52, 0.02), V(-0.02, 1.12, 0.05), V(0.04, 1.58, 0.07), V(0.07, 1.88, 0.1)]
      const stem = new T.CatmullRomCurve3(stemPts)
      curveTube(b, stemPts, 0.028, 0.009, sepalDeep, sepalFresh, near ? 6 : 4, near ? 12 : 6, 2, 0.24)

      const count = far ? 7 : near ? 13 : max(9, n)
      for (let j = 0; j < count; j++) {
        const f = j / count
        const node = stem.getPoint(0.14 + 0.82 * f)
        // Secund (mostly front-facing) spiral arrangement
        const a = 0.9 * sin(j * 2.2) + PI * 0.5 * 0.2
        const faceAngle = a + PI * 0.35
        const o = node.clone().add(radial(faceAngle, 0.09 * (1 - 0.45 * f), 0.02))
        tubeSeg(b, node, o, 0.011, 0.008, sepalMid, sepalFresh, 3, 2, 0.24)

        const isBud = f > 0.78
        const hangY = isBud ? 0.25 : -0.78 + 0.55 * f
        const dir = unitDir(radial(faceAngle, 0.75, hangY))
        const rot = orientTo(dir)
        const r = 0.21 * (1.08 - 0.52 * f)

        // 5-pointed green sepal calyx at thimble base
        if (!far) {
          for (let k = 0; k < 5; k++) {
            petal(b, {
              origin: o,
              angle: (k * TAU) / 5,
              length: r * 0.58,
              width: r * 0.22,
              tipPoint: 0.9,
              lift: r * 0.25,
              cup: 0.24,
              rot,
              baseColor: sepalDeep,
              midColor: sepalMid,
              tipColor: sepalFresh,
              occBase: 0.45,
              occTip: 0.15,
              kind: 1,
              cols: 2,
              rows: 2,
            })
          }
        }

        if (isBud) {
          b.bead(o.clone().addScaledVector(dir, r * 1.1), r * 0.62, r * 1.15, blend(sepalFresh, lo, 0.65), near ? 6 : 4, 0, 0.16)
          continue
        }

        // Pendulous inflated tubular thimble-bell with flared lower lip & pale speckled throat!
        b.patch(near ? 18 : far ? 7 : 11, near ? 9 : 4, (u, v) => {
          const ang = PI * u
          const pouch = 1 + 0.22 * sin(ang) * sin(PI * v)
          const tubeW = r * (0.28 + 0.58 * sin(0.24 + v * 1.45) + 0.18 * smooth(0.75, 1.0, v)) * pouch
          const lowerLip = 0.28 * max(0, sin(ang)) * smooth(0.76, 1.0, v)
          const lobe = 0.06 * cos(4 * ang) * smooth(0.82, 1.0, v)
          const pos = radial(ang, max(0.008, tubeW), r * (2.15 * v + lowerLip + lobe))
            .applyQuaternion(rot)
            .add(o)

          const spot =
            near && v > 0.35 && v < 0.88 && sin(ang) > 0.1
              ? smooth(0.55, 0.92, sin(ang * 14) * sin(v * 28))
              : 0
          let col = blend(lo, hi, 0.18 + 0.72 * v + 0.22 * max(0, sin(ang)))
          if (spot > 0.05) col = blend(col, wine, spot * 0.75)
          return [pos, col, mix(0.5, 0.08, v), 0]
        })
      }
      return
    }

    // gladiolus & tuberose (stately sword-spike / paired waxy star-trumpet spike with acropetal progression & buds!)
    const isGladiolus = id === 'gladiolus'
    const stemPts = [V(0, 0, 0), V(0.02, 0.52, 0.01), V(-0.02, 1.1, 0.03), V(0.02, 1.56, 0.05), V(0.04, 1.9, 0.07)]
    const stem = new T.CatmullRomCurve3(stemPts)
    curveTube(b, stemPts, 0.028, 0.009, sepalDeep, sepalFresh, near ? 6 : 4, near ? 12 : 6, 2, 0.22)

    const count = far ? min(6, n) : near ? (isGladiolus ? 9 : 11) : n
    for (let j = 0; j < count; j++) {
      const f = j / count
      const node = stem.getPoint(0.14 + 0.81 * f)
      const a = isGladiolus ? 0.38 * (j % 2 ? 1 : -1) + PI * 0.42 : (j % 2 ? 0.55 : -0.55) + Math.floor(j / 2) * 1.2
      const dir = unitDir(radial(a, 0.78 * (1 - 0.45 * f), 0.62 + 0.55 * f))
      const rot = orientTo(dir)

      // Clasping green boat-shaped spathe bract at every node!
      petal(b, {
        origin: node,
        angle: a,
        length: (isGladiolus ? 0.38 : 0.24) * (1 - 0.35 * f),
        width: isGladiolus ? 0.14 : 0.09,
        widestAt: 0.38,
        tipPoint: 0.96,
        lift: 0.24,
        incurve: 0.18,
        cup: 0.44,
        keel: -0.14,
        baseColor: sepalDeep,
        midColor: sepalMid,
        tipColor: sepalFresh,
        occBase: 0.45,
        occTip: 0.14,
        kind: 1,
        cols: near ? 5 : 2,
        rows: near ? 5 : 2,
      })

      const openAmt = cl(1.18 - 1.28 * f, 0, 1)
      const r = (isGladiolus ? 0.34 : 0.22) * (0.62 + 0.42 * openAmt)
      const o = node.clone().addScaledVector(dir, 0.08)

      if (openAmt < 0.24) {
        b.bead(
          o.clone().addScaledVector(dir, r * 0.8),
          r * 0.38,
          r * 0.95,
          blend(sepalFresh, hi, 0.55),
          near ? 6 : 4,
          0,
          0.16,
        )
        continue
      }

      // Curved throat funnel + 6 sculpted ruffled/waxy star tepals!
      const mouth = o.clone().addScaledVector(dir, isGladiolus ? r * 0.52 : r * 0.82)
      tubeSeg(b, o, mouth, 0.018, r * 0.24, blend(sepalFresh, lo, 0.5), lo, near ? 6 : 4, 0, 0.38)
      for (let k = 0; k < 6; k++) {
        const inner = k % 2 === 1
        petal(b, {
          origin: mouth,
          angle: (k * TAU) / 6,
          length: r * (isGladiolus ? 1.05 : 0.86),
          width: r * (isGladiolus ? (inner ? 0.58 : 0.44) : 0.36),
          widestAt: isGladiolus ? 0.62 : 0.48,
          claw: 0.28,
          tipPoint: isGladiolus ? 0.38 : 0.82,
          lift: r * (0.52 - 0.32 * openAmt),
          arch: 0.16,
          recurve: (isGladiolus ? 0.18 : 0.26) * openAmt,
          cup: 0.28,
          ruffle: isGladiolus ? 0.16 * openAmt : 0.03,
          ruffleFreq: 11,
          rot,
          baseColor: isGladiolus ? cream : lo,
          midColor: blend(lo, hi, 0.45),
          tipColor: hi,
          occBase: 0.48,
          occTip: 0.06,
          cols: near ? 7 : far ? 2 : 4,
          rows: near ? 7 : far ? 3 : 4,
        })
      }
      if (!far) {
        const stTip = mouth.clone().addScaledVector(dir, r * 0.55)
        tubeSeg(b, mouth, stTip, 0.008, 0.005, cream, hi, 3, 2, 0.25)
        b.bead(stTip, 0.024, 0.032, gold, 4, 3, 0.12)
      }
    }
    return
  }

  // --------------------------------------------------------------------------
  // SPIRE (lilac, hyacinth, delphinium, snapdragon, stock, liatris, veronica)
  // --------------------------------------------------------------------------
  const isVeronica = id === 'veronica',
    isLiatris = id === 'liatris',
    isHyacinth = id === 'hyacinth',
    isLilac = id === 'lilac',
    isDelph = id === 'delphinium',
    isSnap = id === 'snapdragon',
    isStock = id === 'stock'

  // Sinuous tapering central rachis (gooseneck S-curve tip on Veronica!)
  const stemPts = isVeronica
    ? [V(0, 0, 0), V(0.03, 0.5, 0.02), V(-0.04, 1.08, 0.04), V(0.06, 1.56, 0.08), V(0.18, 1.88, 0.14)]
    : [V(0, 0, 0), V(0.03, 0.48, 0.02), V(-0.02, 1.04, 0.03), V(0.02, 1.52, 0.02), V(0, 1.88, 0)]
  const stem = new T.CatmullRomCurve3(stemPts)
  curveTube(
    b,
    stemPts,
    isHyacinth ? 0.036 : isLilac ? 0.028 : 0.025,
    0.008,
    isLilac ? woodBark : sepalDeep,
    sepalFresh,
    near ? 6 : 4,
    near ? 12 : 6,
    2,
    0.24,
  )

  // Species-specific basal leaves (cordate heart leaves on Lilac; grey-green lance leaves on Stock/Veronica; grassy bracts on Liatris)
  if (!far && (isLilac || isStock || isLiatris || isVeronica)) {
    const lCnt = isLiatris ? 4 : 2
    for (let l = 0; l < lCnt; l++) {
      const a = l * (isLilac || isVeronica ? PI : GOLDEN) + 0.45
      petal(b, {
        origin: stem.getPoint(0.06 + 0.07 * l),
        angle: a,
        length: isLilac ? 0.52 : isLiatris ? 0.46 : 0.44,
        width: isLilac ? 0.28 : isLiatris ? 0.048 : 0.11,
        widestAt: isLilac ? 0.34 : 0.46,
        claw: 0.2,
        tipPoint: 0.92,
        lift: 0.22,
        arch: 0.14,
        recurve: 0.12,
        cup: 0.2,
        keel: -0.15,
        baseColor: isStock ? sepalSage : sepalDeep,
        midColor: isStock ? blend(sepalSage, sepalFresh, 0.4) : sepalMid,
        tipColor: sepalFresh,
        occBase: 0.42,
        occTip: 0.1,
        kind: 1,
        cols: near ? 5 : 3,
        rows: near ? 5 : 3,
      })
    }
  }

  if (isLilac) {
    // Lilac: lush conical panicle (thyrse) of short branchlets packed with 4-lobed tubular cruciform florets + deep-violet buds!
    const clusters = far ? 10 : near ? 26 : 16
    for (let j = 0; j < clusters; j++) {
      const f = (j + 0.3) / clusters
      const a = j * GOLDEN
      const node = stem.getPoint(0.16 + 0.78 * f)
      const panicleR = 0.46 * sin(0.32 + f * 2.35) * (1 - 0.35 * f)
      const branchTip = node.clone().add(radial(a, panicleR, 0.14))
      tubeSeg(b, node, branchTip, 0.011, 0.007, sepalMid, blend(sepalFresh, lo, 0.4), 3, 2, 0.28)

      const sub = far ? 1 : near ? 3 : 2
      for (let m = 0; m < sub; m++) {
        const sa = a + (m * TAU) / sub + 0.4
        const fo = m === 0 ? branchTip : branchTip.clone().add(radial(sa, 0.095, 0.045))
        const dir = unitDir(radial(sa, 0.82, 0.55 + 0.35 * f))
        const rot = orientTo(dir)

        if (f > 0.82 || (m === 2 && f > 0.6)) {
          b.bead(fo.clone().addScaledVector(dir, 0.04), 0.045, 0.055, lo, 4, 0, 0.22)
          continue
        }
        // Slender corolla tube + 4 cupped rounded cruciform lobes + golden eye!
        const mouth = fo.clone().addScaledVector(dir, 0.09)
        if (!far) tubeSeg(b, fo, mouth, 0.014, 0.018, lo, blend(lo, hi, 0.4), 3, 0, 0.42)
        const fr = 0.125 * (1.06 - 0.22 * f)
        for (let k = 0; k < 4; k++) {
          petal(b, {
            origin: far ? fo : mouth,
            angle: (k * TAU) / 4 + j,
            length: fr,
            width: fr * 0.64,
            widestAt: 0.62,
            claw: 0.28,
            tipPoint: 0.34,
            lift: fr * 0.16,
            arch: 0.08,
            incurve: 0.14,
            cup: 0.34,
            rot,
            baseColor: lo,
            midColor: blend(lo, hi, 0.58),
            tipColor: hi,
            occBase: 0.4,
            occTip: 0.06,
            cols: near ? 3 : 2,
            rows: near ? 3 : 2,
          })
        }
        if (!far) b.bead(mouth.clone().addScaledVector(dir, 0.015), 0.02, 0.018, gold, 4, 3, 0.2)
      }
    }
    return
  }

  if (isHyacinth) {
    // Hyacinth: dense cylindrical-ovoid spike packed with thick waxy tubular-bells flaring into 6 strongly reflexed star lobes!
    const count = far ? 12 : near ? 30 : 20
    for (let j = 0; j < count; j++) {
      const f = (j + 0.4) / count
      const a = j * GOLDEN
      const node = stem.getPoint(0.18 + 0.76 * f)
      const env = sin(0.35 + f * 2.45)
      const o = node.clone().add(radial(a, 0.08 * env, 0.02))
      const dir = unitDir(radial(a, 1.0, 0.15 + 0.45 * f))
      const rot = orientTo(dir)

      if (f > 0.88) {
        b.bead(o.clone().addScaledVector(dir, 0.09), 0.055, 0.095, lo, 5, 0, 0.22)
        continue
      }
      const mouth = o.clone().addScaledVector(dir, 0.13)
      tubeSeg(b, o, mouth, 0.034, 0.044, lo, blend(lo, hi, 0.38), near ? 6 : 4, 0, 0.45)
      const fr = 0.165 * (0.82 + 0.25 * env)
      for (let k = 0; k < 6; k++) {
        petal(b, {
          origin: mouth,
          angle: (k * TAU) / 6 + 0.2,
          length: fr,
          width: fr * 0.44,
          widestAt: 0.52,
          claw: 0.38,
          tipPoint: 0.58,
          lift: fr * 0.1,
          arch: 0.18,
          recurve: 0.52,
          cup: 0.24,
          rot,
          baseColor: lo,
          midColor: blend(lo, hi, 0.55),
          tipColor: hi,
          stripeColor: lo,
          stripeAmp: 0.35,
          occBase: 0.44,
          occTip: 0.06,
          cols: near ? 4 : 2,
          rows: near ? 5 : 2,
        })
      }
    }
    return
  }

  if (isDelph) {
    // Delphinium: stately raceme of pedicellate 5-sepal spurred blue stars + contrasting white/dark fuzzy central "bee" + spurred buds!
    const count = far ? 7 : near ? 13 : max(9, n)
    for (let j = 0; j < count; j++) {
      const f = j / count
      const a = j * GOLDEN
      const node = stem.getPoint(0.14 + 0.82 * f)
      const spread = 0.26 * (1 - 0.62 * f) + 0.05
      const o = node.clone().add(radial(a, spread, 0.1))
      tubeSeg(b, node, o, 0.012, 0.008, sepalMid, sepalFresh, 3, 2, 0.24)
      const dir = unitDir(radial(a, 0.92, 0.28 + 0.4 * f))
      const rot = orientTo(dir)

      // Backward-pointing conical dorsal nectar spur!
      const spurTip = o.clone().addScaledVector(dir, -0.17 * (1 - 0.3 * f)).add(V(0, 0.04, 0))
      if (!far) tubeSeg(b, o, spurTip, 0.036, 0.006, lo, tint(lo, 0.78), 4, 0, 0.35)

      if (f > 0.78) {
        b.bead(o.clone().addScaledVector(dir, 0.06), 0.068 * (1.2 - 0.4 * f), 0.095, blend(sepalFresh, lo, 0.7), 5, 0, 0.18)
        continue
      }

      const fr = 0.28 * (1.06 - 0.42 * f)
      for (let k = 0; k < 5; k++) {
        petal(b, {
          origin: o,
          angle: (k * TAU) / 5 - PI * 0.5,
          length: fr,
          width: fr * 0.62,
          widestAt: 0.58,
          claw: 0.22,
          tipPoint: 0.36,
          lift: fr * (0.22 + 0.22 * f),
          arch: 0.12,
          incurve: 0.14,
          cup: 0.32,
          ruffle: 0.06,
          rot,
          baseColor: lo,
          midColor: blend(lo, hi, 0.58),
          tipColor: hi,
          occBase: 0.42,
          occTip: 0.06,
          cols: near ? 6 : 3,
          rows: near ? 6 : 3,
        })
      }
      // Contrasting creamy-white central "bee" petal cluster!
      b.bead(o.clone().addScaledVector(dir, 0.04), fr * 0.22, fr * 0.18, cream, near ? 6 : 4, 3, 0.18)
      if (!far) b.bead(o.clone().addScaledVector(dir, 0.055), fr * 0.11, fr * 0.1, gold, 4, 3, 0.1)
    }
    return
  }

  if (isSnap) {
    // Snapdragon: tapering raceme of true bilabiate personate dragon-snout florets with golden palate boss + apex buds!
    const count = far ? 8 : near ? 15 : max(10, n)
    for (let j = 0; j < count; j++) {
      const f = j / count
      const a = j * GOLDEN
      const node = stem.getPoint(0.14 + 0.82 * f)
      const o = node.clone().add(radial(a, 0.08 * (1 - 0.5 * f), 0.03))
      tubeSeg(b, node, o, 0.014, 0.011, sepalMid, sepalFresh, 3, 2, 0.28)
      const dir = unitDir(radial(a, 0.88, 0.42 + 0.45 * f))
      const rot = orientTo(dir)

      // Green 5-sepal calyx cup
      if (!far) b.bead(o, 0.048 * (1 - 0.3 * f), 0.045, sepalMid, 5, 1, 0.4)

      if (f > 0.78) {
        const br = 0.075 * (1.3 - 0.65 * f)
        b.bead(o.clone().addScaledVector(dir, br), br * 0.82, br * 1.35, blend(sepalFresh, lo, 1.35 - f), 5, 0, 0.18)
        continue
      }

      const r = 0.21 * (1.06 - 0.44 * f)
      // Inflated bilabiate pouched corolla tube
      b.patch(near ? 14 : 6, near ? 6 : 3, (u, v) => {
        const ang = PI * u
        const pouch = 1 + 0.28 * max(0, sin(ang)) * sin(PI * v)
        const w = max(0.015, r * (0.28 + 0.38 * sin(0.3 + v * 2.1)) * pouch)
        const pos = radial(ang, w, r * 1.18 * v).applyQuaternion(rot).add(o)
        return [pos, blend(lo, hi, 0.2 + 0.55 * v), mix(0.46, 0.16, v), 0]
      })
      const mouth = o.clone().addScaledVector(dir, r * 1.12)
      // Arched 2-lobed upper hood lip (-PI/2)
      petal(b, {
        origin: mouth,
        angle: -PI * 0.5,
        length: r * 0.78,
        width: r * 0.68,
        widestAt: 0.65,
        claw: 0.42,
        tipPoint: 0.18,
        notch: 0.14,
        teeth: 1,
        lift: r * 0.32,
        arch: 0.18,
        recurve: 0.22,
        cup: 0.34,
        ruffle: 0.1,
        rot,
        baseColor: lo,
        midColor: blend(lo, hi, 0.55),
        tipColor: hi,
        occBase: 0.38,
        occTip: 0.06,
        cols: near ? 6 : 3,
        rows: near ? 5 : 2,
      })
      // Puffy 3-lobed lower jaw lip (+PI/2) + bright golden palate swelling!
      petal(b, {
        origin: mouth,
        angle: PI * 0.5,
        length: r * 0.82,
        width: r * 0.74,
        widestAt: 0.68,
        claw: 0.42,
        tipPoint: 0.14,
        notch: 0.12,
        teeth: 2,
        lift: r * 0.22,
        arch: 0.24,
        recurve: 0.34,
        cup: 0.28,
        ruffle: 0.12,
        rot,
        baseColor: gold,
        midColor: blend(lo, hi, 0.6),
        tipColor: hi,
        blotchColor: pollen,
        blotchSize: 0.46,
        occBase: 0.4,
        occTip: 0.06,
        cols: near ? 6 : 3,
        rows: near ? 5 : 2,
      })
      if (!far) b.bead(mouth.clone().addScaledVector(dir, r * 0.08), r * 0.24, r * 0.18, gold, 5, 0, 0.18)
    }
    return
  }

  if (isStock) {
    // Stock (Matthiola): lush column of miniature double ruffled clove-scented rosettes + round crown buds!
    const count = far ? 8 : near ? 15 : n
    for (let j = 0; j < count; j++) {
      const f = j / count
      const a = j * GOLDEN
      const node = stem.getPoint(0.18 + 0.77 * f)
      const o = node.clone().add(radial(a, 0.14 * (1 - 0.52 * f), 0.06))
      tubeSeg(b, node, o, 0.013, 0.01, sepalSage, sepalFresh, 3, 2, 0.28)
      const dir = unitDir(radial(a, 0.88, 0.42 + 0.4 * f))
      const rot = orientTo(dir)

      if (f > 0.82) {
        b.bead(o.clone().addScaledVector(dir, 0.05), 0.065 * (1.2 - 0.4 * f), 0.08, blend(sepalSage, hi, 0.65), 5, 0, 0.2)
        continue
      }
      const fr = 0.22 * (1.06 - 0.38 * f)
      const petalsCnt = far ? 5 : near ? 10 : 7
      for (let k = 0; k < petalsCnt; k++) {
        const kt = k / petalsCnt
        petal(b, {
          origin: o.clone().addScaledVector(dir, 0.02 * (1 - kt)),
          angle: k * GOLDEN + j,
          length: fr * (0.58 + 0.44 * kt),
          width: fr * (0.42 + 0.22 * kt),
          widestAt: 0.68,
          claw: 0.22,
          tipPoint: 0.16,
          lift: fr * (0.52 - 0.34 * kt),
          arch: 0.15,
          incurve: 0.22 * (1 - kt),
          cup: 0.34,
          ruffle: 0.18,
          ruffleFreq: 11,
          rot,
          baseColor: lo,
          midColor: blend(lo, hi, 0.35 + 0.45 * kt),
          tipColor: hi,
          occBase: mix(0.62, 0.34, kt),
          occTip: 0.06,
          cols: near ? 5 : 2,
          rows: near ? 5 : 2,
        })
      }
    }
    return
  }

  if (isLiatris) {
    // Liatris: iconic TOP-DOWN (basipetal) blooming bottlebrush spike! Upper heads explode with curly magenta thread styles!
    const count = far ? 11 : near ? 24 : n
    for (let j = 0; j < count; j++) {
      const f = j / count
      const a = j * GOLDEN
      const node = stem.getPoint(0.16 + 0.8 * f)
      const dir = unitDir(radial(a, 0.94, 0.32))
      const cupPos = node.clone().addScaledVector(dir, 0.045)
      // Green scaly involucre cup on every head
      b.bead(cupPos, 0.048, 0.046, sepalMid, 5, 1, 0.38)

      // Top-down bloom factor (f near 1.0 = fully open fluffy thread tuft; f < 0.25 = plump closed green-magenta bud!)
      const bloom = smooth(0.16, 0.58, f)
      const tipCore = cupPos.clone().addScaledVector(dir, 0.055)
      b.bead(tipCore, 0.052 * (0.8 + 0.3 * bloom), 0.055, blend(sepalMid, lo, 0.35 + 0.65 * bloom), near ? 6 : 4, 0, 0.22)

      if (bloom > 0.15) {
        const threads = far ? 3 : near ? 9 : 5
        for (let k = 0; k < threads; k++) {
          const ka = a + (k * TAU) / threads
          const curlDir = unitDir(dir.clone().add(radial(ka, 0.55, 0.28 * sin(k * 2.3 + j))))
          const tLen = (0.14 + 0.05 * sin(k * 3)) * bloom
          const pMid = tipCore.clone().addScaledVector(dir, tLen * 0.55)
          const pEnd = tipCore.clone().addScaledVector(curlDir, tLen)
          if (near) {
            curveTube(b, [tipCore, pMid, pEnd], 0.008, 0.004, lo, hi, 3, 3, 3, 0.12)
          } else {
            tubeSeg(b, tipCore, pEnd, 0.009, 0.004, lo, hi, 3, 3, 0.12)
          }
        }
      }
    }
    return
  }

  // Veronica: slender gooseneck tapering tail spike densely tiled with tiny 4-lobed starry florets & protruding white-tipped stamens!
  const count = far ? 12 : near ? 32 : 20
  for (let j = 0; j < count; j++) {
    const f = j / count
    const a = j * GOLDEN
    const node = stem.getPoint(0.16 + 0.81 * f)
    const taper = 1 - 0.72 * spow(f, 1.2)
    const dir = unitDir(radial(a, 0.95, 0.35 + 0.4 * f))
    const o = node.clone().addScaledVector(dir, 0.03 * taper)
    const rot = orientTo(dir)

    if (f > 0.84) {
      b.bead(o.clone().addScaledVector(dir, 0.025), 0.032 * taper + 0.014, 0.04, blend(sepalFresh, lo, 1.15 - f), 4, 1, 0.2)
      continue
    }

    const fr = 0.145 * taper + 0.025
    for (let k = 0; k < 4; k++) {
      petal(b, {
        origin: o,
        angle: (k * TAU) / 4 + j,
        length: fr,
        width: fr * 0.52,
        widestAt: 0.55,
        claw: 0.26,
        tipPoint: 0.65,
        lift: fr * 0.24,
        arch: 0.08,
        cup: 0.2,
        rot,
        baseColor: lo,
        midColor: blend(lo, hi, 0.55),
        tipColor: hi,
        occBase: 0.38,
        occTip: 0.06,
        cols: near ? 3 : 2,
        rows: near ? 3 : 2,
      })
    }
    if (!far) {
      const stEnd = o.clone().addScaledVector(dir, fr * 0.95)
      tubeSeg(b, o, stEnd, 0.005, 0.003, hi, cream, 3, 2, 0.15)
      b.bead(stEnd, 0.015, 0.015, cream, 4, 3, 0.08)
    }
  }
}

// ============================================================================
// 7. GLOBE FORM (pin, billy, holly, thistle)
// ============================================================================
function sculptGlobe(b: Builder, id: string, lo: T.Color, hi: T.Color, n: number, lod: number) {
  const near = lod === 0,
    far = lod === 2

  if (id === 'pin') {
    // Pincushion Protea (Leucospermum): scaly woody cup + core dome launching 45-65 curved ribbon styles with golden pollen-presenters!
    receptacle(b, -0.22, 0.24, 0.052, 0.26, 0.05, near ? 12 : 6, near ? 4 : 2, 8, woodBark, sepalDeep)
    sepals(b, far ? 7 : 11, 0.17, -0.1, 0.34, 0.1, 'scaly', lod, far ? 1 : 2)
    b.bead(V(0, 0.18, 0), 0.32, 0.28, tint(lo, 0.72), near ? 14 : far ? 6 : 10, 0, 0.42)

    const pins = far ? 22 : near ? 64 : 42
    for (let j = 0; j < pins; j++) {
      const f = (j + 0.3) / pins
      const y = 1 - 1.38 * f
      const rHoriz = ssqrt(max(0.01, 1 - y * y))
      const a = j * GOLDEN
      const dir = unitDir(V(rHoriz * cos(a), y, rHoriz * sin(a)))
      const p0 = dir.clone().multiplyScalar(0.27).add(V(0, 0.18, 0))
      const pMid = dir
        .clone()
        .multiplyScalar(0.64)
        .add(V(0, 0.24 + 0.08 * (1 - f), 0))
      const pTip = dir
        .clone()
        .multiplyScalar(0.95 + 0.08 * sin(j * 3.1))
        .add(V(0, 0.28 + 0.1 * (1 - f), 0))
      const pinCol = blend(lo, hi, 0.22 + 0.65 * (1 - f))
      if (far) {
        tubeSeg(b, p0, pTip, 0.014, 0.008, lo, pinCol, 3, 2, 0.22)
      } else {
        curveTube(b, [p0, pMid, pTip], 0.014, 0.008, lo, pinCol, near ? 4 : 3, near ? 4 : 3, 2, 0.22)
      }
      // Golden pollen-presenter tip bead!
      b.bead(pTip, 0.028, 0.044, j % 2 ? hi : pollen, near ? 5 : 4, 3, 0.08)
    }
    return
  }

  if (id === 'billy') {
    // Billy Balls (Craspedia): sleek green pedicel collar + velvety golden Fibonacci-tiled sphere!
    receptacle(b, -0.34, 0.18, 0.036, 0.12, 0.02, near ? 10 : 6, 3, 5, sepalDeep, sepalFresh)
    b.bead(V(0, 0.24, 0), 0.44, 0.44, lo, near ? 16 : far ? 7 : 11, 3, 0.26)
    const count = far ? 20 : near ? 72 : 42
    for (let j = 0; j < count; j++) {
      const f = (j + 0.5) / count
      const y = 1 - 1.92 * f
      const rH = ssqrt(max(0.005, 1 - y * y))
      const a = j * GOLDEN
      const p = V(rH * cos(a), y, rH * sin(a)).multiplyScalar(0.45).add(V(0, 0.24, 0))
      const col = blend(lo, hi, 0.35 + 0.6 * (0.5 + 0.5 * cos(j * 5.2)))
      const fr = far ? 0.115 : near ? 0.072 : 0.09
      b.bead(p, fr, fr * 0.92, col, near ? 5 : 4, 3, mix(0.24, 0.06, 0.5 + 0.5 * y))
    }
    return
  }

  // holly (Sea Holly / Eryngium) & thistle (Globe Thistle / Echinops)
  const isHolly = id === 'holly'
  receptacle(
    b,
    -0.22,
    0.2,
    0.044,
    0.16,
    0.04,
    near ? 10 : 6,
    near ? 3 : 2,
    6,
    isHolly ? C('#2f526e') : sepalSage,
    isHolly ? C('#48779c') : sepalMid,
  )

  // Spiky jagged metallic-blue collar bracts!
  const collarCnt = isHolly ? (far ? 7 : near ? 12 : 9) : far ? 6 : 9
  for (let i = 0; i < collarCnt; i++) {
    const a = (i * TAU) / collarCnt + 0.15 * sin(i * 3)
    petal(b, {
      origin: radial(a, 0.14, isHolly ? -0.02 : -0.06),
      angle: a,
      length: isHolly ? 0.96 + 0.12 * (i % 2) : 0.52,
      width: isHolly ? 0.15 : 0.085,
      widestAt: 0.36,
      claw: 0.25,
      tipPoint: 1.0,
      notch: isHolly ? 0.05 : 0,
      teeth: isHolly ? 3 : 0,
      lift: isHolly ? -0.14 + 0.08 * (i % 2) : -0.22,
      arch: 0.12,
      recurve: 0.16,
      cup: 0.24,
      keel: -0.16,
      ruffle: isHolly ? 0.12 : 0.04,
      ruffleFreq: 14,
      baseColor: isHolly ? C('#2e5266') : sepalSage,
      midColor: isHolly ? lo : blend(sepalSage, lo, 0.45),
      tipColor: hi,
      occBase: 0.44,
      occTip: 0.06,
      kind: 1,
      cols: near ? 7 : far ? 2 : 4,
      rows: near ? 8 : far ? 3 : 5,
    })
  }

  // Ovoid metallic-blue cone (holly) or spherical spiky globe (thistle)
  const coreY = isHolly ? 0.3 : 0.34
  const coreR = isHolly ? 0.34 : 0.45
  const coreH = isHolly ? 0.46 : 0.45
  b.bead(V(0, coreY, 0), coreR, coreH, lo, near ? 14 : far ? 6 : 10, 0, 0.32)

  const florets = far ? 18 : near ? (isHolly ? 48 : 66) : 34
  for (let j = 0; j < florets; j++) {
    const f = (j + 0.4) / florets
    const y = 1 - (isHolly ? 1.72 : 1.88) * f
    const rH = ssqrt(max(0.008, 1 - y * y))
    const a = j * GOLDEN
    const dir = unitDir(V(rH * cos(a), y, rH * sin(a)))
    const p0 = V(dir.x * coreR * 0.92, coreY + dir.y * coreH * 0.92, dir.z * coreR * 0.92)
    const spikeLen = isHolly ? 0.13 : 0.17
    const pTip = p0.clone().addScaledVector(dir, spikeLen)
    const col = blend(lo, hi, 0.25 + 0.7 * (0.5 + 0.5 * sin(j * 4.3)))
    if (far) {
      b.bead(pTip, 0.065, 0.095, col, 4, 3, 0.14)
    } else {
      tubeSeg(b, p0, pTip, 0.024, 0.007, lo, col, 4, 0, 0.22)
      b.bead(pTip, 0.022, 0.032, blend(hi, cream, 0.35), 4, 3, 0.08)
    }
  }
}

// ============================================================================
// 8. SPATHE FORM (calla, anthurium)
// ============================================================================
function sculptSpathe(b: Builder, id: string, lo: T.Color, hi: T.Color, lod: number) {
  const near = lod === 0,
    far = lod === 2

  if (id === 'calla') {
    // Calla Lily: sleek green pedicel collar + continuous 360°+ spiral rolled funnel cornet spathe tapering to recurved acuminate spout + textured golden spadix!
    receptacle(b, -0.22, 0.24, 0.048, 0.115, 0.02, near ? 12 : 6, near ? 4 : 2, 0, sepalDeep, sepalFresh)

    b.patch(near ? 36 : far ? 12 : 22, near ? 22 : far ? 7 : 13, (u, t) => {
      // Spiral wrap > 360° at base, uncurling into flared lip & recurved pointed spout at u = 0!
      const wrap = mix(1.22, 0.86, smooth(0.15, 0.95, t))
      const ang = u * PI * wrap
      const overlapShift = 0.055 * (1 - t * 0.65) * u
      const flare = 0.105 + 0.42 * spow(t, 1.38) + 0.12 * smooth(0.65, 1.0, t) * (1 - 0.55 * u * u)
      const r = max(0.03, flare + overlapShift)

      // Spout height rises highest at back (u = 0), drops lower at front lip (|u| = 1)
      const lipDip = 0.72 * spow(abs(u), 1.45) * smooth(0.25, 1.0, t)
      const spoutTip = 0.34 * smooth(0.68, 1.0, t) * max(0, 1 - 2.6 * u * u)
      const rimRecurve = 0.22 * smooth(0.76, 1.0, t) * (1 - 0.35 * u * u)
      const y = 1.48 * t - lipDip + spoutTip - 0.18 * smooth(0.84, 1.0, t)

      const x = r * sin(ang)
      const z = -r * cos(ang) - rimRecurve * cos(ang * 0.8)

      // Subtle green throat blush at base transitioning to creamy-ivory silk!
      let col = blend(lo, hi, smooth(0.08, 0.82, t))
      if (t < 0.28) col = blend(sepalFresh, col, smooth(0.0, 0.28, t))
      const occ = cl(mix(0.62, 0.05, smooth(0.05, 0.78, t)), 0, 0.85)
      return [V(x, y, z), col, occ, 0]
    })

    // Textured golden finger-like spadix rising from inside the spiral throat!
    const spadixPts = [V(0, 0.06, 0), V(0.01, 0.46, 0.04), V(0.02, 0.86, 0.1), V(0.03, 1.12, 0.15)]
    curveTube(b, spadixPts, 0.052, 0.028, amber, gold, near ? 10 : 5, near ? 10 : 4, 3, 0.26)
    b.bead(V(0.03, 1.13, 0.15), 0.028, 0.036, pollen, near ? 6 : 4, 3, 0.1)
    dewdrop(b, V(0.24, 0.94, 0.12), V(0.42, 0.86, 0.28), 0.034, near)
    return
  }

  // Anthurium (Flamingo Flower): glossy cordate heart-shaped quilted veined spathe + curved cream-gold spadix!
  receptacle(b, -0.2, 0.22, 0.046, 0.095, 0.02, near ? 10 : 6, near ? 3 : 2, 0, sepalDeep, sepalFresh)

  b.patch(near ? 28 : far ? 10 : 18, near ? 22 : far ? 7 : 13, (u, t) => {
    const au = abs(u)
    // True cordate heart outline: two rounded basal ear-lobes + wide waxy belly + pointed drip-tip!
    const heartW = 0.84 * sin(PI * spow(cl(t, 0.002, 0.998), 0.64))
    const earDip = -0.32 * (1 - t) * (1 - t) * sin(PI * au)
    const x = u * max(0.005, heartW)
    const y = 1.42 * t + earDip - 0.06 * au * au * t

    // Quilted lateral vein corrugations + waxy arch!
    const quilt = 0.026 * sin(t * 22 - au * 7.5) * sin(PI * au) * sin(PI * t)
    const midribGroove = -0.045 * (1 - smooth(0.0, 0.18, au)) * sin(PI * t)
    const z = -0.34 * t + 0.22 * sin(PI * t) + 0.16 * u * u * (0.4 + 0.6 * t) + quilt + midribGroove

    let col = blend(lo, hi, 0.2 + 0.65 * t)
    // Glossy darker veins & pale-green sinus blush right where spadix emerges
    col = tint(col, 0.96 + 0.06 * sin(t * 22 - au * 7.5))
    if (t < 0.22 && au < 0.25) col = blend(C('#8cb058'), col, smooth(0.04, 0.22, ssqrt(t * t + u * u)))
    const occ = cl(mix(0.38, 0.06, t) + 0.06 * (1 - smooth(0.0, 0.2, au)), 0, 0.85)
    return [V(x, y, z), col, occ, 0]
  })

  // Curved cream-to-gold granular spadix emerging cleanly from the heart sinus!
  const spadPts = [V(0, 0.1, 0.06), V(0.02, 0.36, 0.24), V(0.04, 0.64, 0.42), V(0.05, 0.86, 0.56)]
  curveTube(b, spadPts, 0.056, 0.036, ivory, gold, near ? 12 : 6, near ? 10 : 4, 3, 0.18)
  b.bead(V(0.05, 0.87, 0.56), 0.036, 0.042, pollen, near ? 6 : 4, 3, 0.08)
  dewdrop(b, V(-0.26, 0.72, 0.08), V(-0.18, 0.45, 0.88), 0.036, near)
}

// ============================================================================
// 9. BIRD, BEAK (heliconia), CONE (ginger) & FAN (celosia) FORMS
// ============================================================================
function sculptExotic(
  b: Builder,
  id: string,
  form: string,
  lo: T.Color,
  hi: T.Color,
  n: number,
  lod: number,
) {
  const near = lod === 0,
    far = lod === 2

  if (form === 'bird') {
    // Bird of Paradise (Strelitzia): stout stalk + horizontal green-crimson keeled canoe spathe + fiery orange crane-crest sepals + royal-blue arrow tongue!
    curveTube(
      b,
      [V(0, 0, 0), V(-0.04, 0.34, 0), V(-0.08, 0.68, 0)],
      0.048,
      0.042,
      sepalDeep,
      sepalMid,
      near ? 8 : 5,
      near ? 6 : 3,
      2,
      0.24,
    )

    // Boat-shaped horizontal keeled canoe spathe (emerald green with crimson-purple upper margin!)
    const boatOrigin = V(-0.34, 0.62, 0)
    petal(b, {
      origin: boatOrigin,
      angle: 0.0,
      length: 1.48,
      width: 0.26,
      widestAt: 0.32,
      claw: 0.42,
      tipPoint: 1.0,
      lift: 0.14,
      arch: 0.06,
      incurve: 0.04,
      involute: 1.45,
      keel: -0.22,
      baseColor: sepalDeep,
      midColor: sepalMid,
      tipColor: C('#7a9e48'),
      edgeColor: C('#9c2240'),
      occBase: 0.46,
      occTip: 0.12,
      kind: 1,
      cols: near ? 12 : far ? 4 : 7,
      rows: near ? 12 : far ? 4 : 7,
    })

    // 4 vivid fiery-orange flame-lanceolate sepals fanning upward like a tropical crane's crest!
    const crest: [number, number, number, number][] = [
      [0.14, 0.92, 0.88, -0.06],
      [0.32, 0.98, 0.72, 0.05],
      [0.48, 0.86, 0.56, -0.04],
      [0.64, 0.74, 0.42, 0.03],
    ]
    crest.forEach(([xOff, len, lft, zTwist], idx) => {
      petal(b, {
        origin: V(-0.28 + xOff, 0.68, zTwist * 0.5),
        angle: zTwist * 2.2,
        length: len,
        width: 0.145,
        widestAt: 0.38,
        claw: 0.22,
        tipPoint: 0.98,
        lift: lft,
        arch: 0.12,
        recurve: 0.12,
        cup: 0.28,
        keel: 0.14,
        baseColor: lo,
        midColor: blend(lo, hi, 0.45 + 0.12 * idx),
        tipColor: hi,
        occBase: 0.4,
        occTip: 0.05,
        cols: near ? 8 : far ? 3 : 5,
        rows: near ? 10 : far ? 3 : 6,
      })
    })

    // Royal-blue hastate arrow-tongue (2 fused inner petals) darting forward!
    for (const s of [-1, 1]) {
      petal(b, {
        origin: V(0.14, 0.7, s * 0.02),
        angle: s * 0.12,
        length: 0.78,
        width: 0.125,
        widestAt: 0.28,
        claw: 0.35,
        tipPoint: 1.0,
        lift: 0.28,
        arch: 0.06,
        cup: 0.32,
        keel: 0.18,
        baseColor: C('#1a228f'),
        midColor: royalBlue,
        tipColor: C('#4a6cff'),
        occBase: 0.38,
        occTip: 0.06,
        cols: near ? 7 : far ? 3 : 4,
        rows: near ? 8 : far ? 3 : 5,
      })
    }
    return
  }

  if (form === 'beak') {
    // Heliconia (Lobster-Claw): bold zig-zagging crimson-gold alternating boat bracts!
    const count = far ? min(5, n) : max(6, n)
    const zigPts: T.Vector3[] = [V(0, 0, 0)]
    for (let j = 0; j < count; j++) {
      const f = (j + 0.5) / count
      const side = j % 2 ? 1 : -1
      zigPts.push(V(side * 0.09, 0.22 + 1.38 * f, 0.02 * side))
    }
    curveTube(b, zigPts, 0.044, 0.018, sepalDeep, lo, near ? 7 : 4, near ? 12 : 6, 2, 0.24)

    for (let j = 0; j < count; j++) {
      const f = j / count
      const side = j % 2 ? 1 : -1
      const origin = zigPts[j + 1]
      petal(b, {
        origin,
        angle: side > 0 ? 0.05 : PI - 0.05,
        length: 0.96 * (1 - 0.44 * f),
        width: 0.28 * (1 - 0.24 * f),
        widestAt: 0.3,
        claw: 0.44,
        tipPoint: 1.0,
        lift: 0.42 + 0.12 * f,
        arch: 0.08,
        incurve: 0.14,
        involute: 1.48,
        keel: -0.22,
        baseColor: tint(lo, 0.82),
        midColor: lo,
        tipColor: hi,
        edgeColor: blend(hi, sepalFresh, 0.48),
        occBase: 0.48,
        occTip: 0.08,
        cols: near ? 10 : far ? 3 : 6,
        rows: near ? 10 : far ? 3 : 6,
      })
      if (!far && j < count - 2) {
        b.bead(origin.clone().add(V(side * 0.24, 0.18, 0)), 0.035, 0.06, sepalFresh, 4, 3, 0.25)
      }
    }
    return
  }

  if (form === 'cone') {
    // Red Ginger (Alpinia purpurata): stately torch of glossy imbricated crimson pinecone bracts with tiny white inner florets!
    curveTube(b, [V(0, 0, 0), V(0, 0.72, 0), V(0, 1.42, 0)], 0.046, 0.022, sepalDeep, lo, near ? 7 : 4, 6, 2, 0.28)
    const count = far ? 14 : near ? 26 : n
    for (let j = 0; j < count; j++) {
      const f = j / count
      const a = j * GOLDEN
      const rCore = 0.09 * (1 - 0.52 * f)
      const origin = radial(a, rCore, 0.06 + 1.36 * f)
      petal(b, {
        origin,
        angle: a,
        length: 0.62 * (1 - 0.56 * f),
        width: 0.31 * (1 - 0.44 * f),
        widestAt: 0.46,
        claw: 0.32,
        tipPoint: 0.72,
        lift: 0.36 + 0.14 * f,
        arch: 0.14,
        incurve: 0.12 + 0.18 * f,
        cup: 0.42,
        keel: 0.1,
        baseColor: tint(lo, 0.78),
        midColor: blend(lo, hi, 0.32 + 0.45 * f),
        tipColor: hi,
        edgeColor: blend(hi, cream, 0.22),
        occBase: mix(0.62, 0.38, f),
        occTip: 0.06,
        cols: near ? 7 : far ? 3 : 4,
        rows: near ? 7 : far ? 3 : 4,
      })
      // Occasional tiny ivory floret peeking from a lower bract axil!
      if (!far && j > 2 && j < count - 5 && j % 5 === 0) {
        b.bead(origin.clone().add(radial(a, 0.18, 0.16)), 0.032, 0.052, cream, 4, 0, 0.22)
      }
    }
    return
  }

  // fan = Celosia (Cockscomb): thick ribbed stalk + basal green leaves + velvety sinusoidal brain-coral ribbon folds!
  curveTube(b, [V(0, 0, 0), V(0, 0.32, 0)], 0.056, 0.088, sepalDeep, blend(sepalMid, lo, 0.35), near ? 8 : 5, 4, 2, 0.26)
  sepals(b, 5, 0.09, 0.22, 0.54, 0.17, 'star', lod, 1)

  // Continuous sinuous folded velvety cockscomb ribbon crest (multi-lobed brain-coral ridges!)
  const folds = near ? 3 : far ? 1 : 2
  for (let layer = 0; layer < folds; layer++) {
    const zOff = (layer - (folds - 1) * 0.5) * 0.24
    const scaleL = layer === 1 || folds === 1 ? 1.0 : 0.78
    b.patch(near ? 44 : far ? 16 : 26, near ? 14 : far ? 5 : 8, (u, t) => {
      // u traverses along the meandering sinusoidal cockscomb ribbon!
      const s = u * PI
      const fanX = 0.66 * scaleL * sin(s * 0.58) + 0.14 * sin(s * 4.5 + layer * 1.4) * smooth(0.18, 1.0, t)
      const fanZ =
        zOff +
        0.25 * cos(s * 3.5 + layer * 1.9) * smooth(0.12, 1.0, t) +
        0.09 * sin(s * 8.5 + layer) * smooth(0.45, 1.0, t)
      const dome = cos(s * 0.46)
      const crestH = (0.88 * dome + 0.12 * cos(s * 6.0 + layer)) * scaleL
      const y = 0.26 + t * crestH + 0.045 * sin(s * 12) * smooth(0.7, 1.0, t)

      // Velvety deep-crimson pleated base brightening to plush glowing magenta-coral crest!
      const ridge = 0.5 + 0.5 * cos(s * 7.0 + layer * 1.9)
      let col = blend(tint(lo, 0.76), blend(lo, hi, 0.85), smooth(0.15, 0.92, t))
      col = blend(col, hi, ridge * 0.28 * t)
      const occ = cl(mix(0.68, 0.08, smooth(0.08, 0.85, t)) + (1 - ridge) * 0.14, 0, 0.85)
      return [V(fanX * (0.34 + 0.66 * t), y, fanZ * (0.28 + 0.72 * t)), col, occ, 0]
    })
  }
}

// ============================================================================
// 10. BRANCH (ruscus, olive, asparagus) & SPLIT (monstera) FOLIAGE FORMS
// ============================================================================
function sculptFoliage(
  b: Builder,
  id: string,
  form: string,
  lo: T.Color,
  hi: T.Color,
  n: number,
  lod: number,
) {
  const near = lod === 0,
    far = lod === 2

  if (form === 'split') {
    // Monstera deliciosa: stout glossy petiole + raised arched central midrib + iconic deeply fenestrated cordate tropical leaf!
    const spinePts = [
      V(0, 0, 0),
      V(0, 0.36, 0.06),
      V(0, 0.84, 0.18),
      V(0, 1.32, 0.32),
      V(0, 1.66, 0.44),
    ]
    const spine = new T.CatmullRomCurve3(spinePts)
    curveTube(b, spinePts, 0.042, 0.011, lo, hi, near ? 8 : 5, near ? 12 : 6, 2, 0.22)

    // 5-6 paired sweeping glossy pinnae lobes separated by deep clean lateral splits (fenestrations)!
    const lobes = far ? 4 : 6
    for (let j = 0; j < lobes; j++) {
      const f = j / (lobes - 1)
      const node = spine.getPoint(0.14 + 0.76 * f)
      // Cordate heart envelope: widest at lower-mid lobes, sweeping gracefully to pointed apex!
      const env = sin(PI * (0.22 + 0.72 * f))
      const lobeLen = 0.86 * env + 0.14
      const lobeW = (0.165 - 0.03 * f) * (j === 0 ? 1.15 : 1)
      for (const side of [-1, 1]) {
        const yaw = side > 0 ? 0.18 - 0.55 * f : PI - (0.18 - 0.55 * f)
        const dir = unitDir(V(side * (0.95 - 0.3 * f), 0.25 + 0.65 * f, -0.18 + 0.14 * f))
        const lobeQ = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.28)
        petal(b, {
          origin: node.clone().add(V(side * 0.015, 0, 0)),
          angle: yaw,
          length: lobeLen,
          width: lobeW,
          widestAt: 0.54,
          claw: 0.42,
          tipPoint: 0.48,
          lift: 0.14 + 0.22 * f + dir.y * 0.08,
          arch: 0.14,
          recurve: 0.18,
          cup: 0.12,
          keel: -0.15,
          rot: lobeQ,
          baseColor: lo,
          midColor: blend(lo, hi, 0.45 + 0.2 * f),
          tipColor: hi,
          occBase: 0.36,
          occTip: 0.06,
          kind: 1,
          cols: near ? 8 : far ? 3 : 5,
          rows: near ? 8 : far ? 3 : 5,
        })
      }
    }
    // Terminal acuminate apex lobe capping the midrib!
    petal(b, {
      origin: spine.getPoint(0.84),
      angle: 0,
      length: 0.46,
      width: 0.22,
      widestAt: 0.35,
      claw: 0.4,
      tipPoint: 0.94,
      lift: 0.22,
      arch: 0.08,
      recurve: 0.14,
      cup: 0.14,
      keel: -0.14,
      rot: new T.Quaternion().setFromAxisAngle(V(0, 0, 1), PI * 0.5 - 0.35),
      baseColor: lo,
      midColor: blend(lo, hi, 0.6),
      tipColor: hi,
      occBase: 0.3,
      occTip: 0.06,
      kind: 1,
      cols: near ? 6 : 3,
      rows: near ? 6 : 3,
    })
    dewdrop(b, spine.getPoint(0.55).add(V(0.32, 0.08, 0.1)), V(0.15, 0.85, 0.48), 0.038, near)
    return
  }

  // BRANCH FOLIAGE: ruscus, olive, asparagus
  const isOlive = id === 'olive',
    isAsparagus = id === 'asparagus'

  const mainPts = [
    V(0, 0, 0),
    V(0.05, 0.46, 0.02),
    V(-0.04, 0.98, 0.06),
    V(0.06, 1.46, 0.12),
    V(0.03, 1.8, 0.16),
  ]
  const main = new T.CatmullRomCurve3(mainPts)
  curveTube(
    b,
    mainPts,
    isOlive ? 0.028 : 0.024,
    0.008,
    isOlive ? C('#6b6351') : lo,
    isOlive ? C('#8d8670') : hi,
    near ? 6 : 4,
    near ? 12 : 6,
    2,
    0.22,
  )

  if (isAsparagus) {
    // Asparagus Fern (Plumosa): graceful flat-fanned triangular feathery plumose frond tiers!
    const tiers = far ? 8 : near ? 15 : 11
    for (let j = 0; j < tiers; j++) {
      const f = j / tiers
      const a = (j % 2 ? 0.22 : PI - 0.22) + 0.35 * sin(j * 1.7)
      const node = main.getPoint(0.14 + 0.82 * f)
      const span = 0.78 * (1 - 0.68 * f) + 0.12
      const tip = node.clone().add(radial(a, span, 0.16 - 0.06 * f))
      tubeSeg(b, node, tip, 0.011, 0.004, lo, hi, 3, 2, 0.2)

      const needles = far ? 4 : near ? 10 : 6
      for (let k = 0; k < needles; k++) {
        const kt = (k + 0.5) / needles
        const p = node.clone().lerp(tip, kt)
        const nLen = 0.34 * (1 - 0.45 * kt) * (1 - 0.35 * f)
        for (const s of [-1, 1]) {
          petal(b, {
            origin: p,
            angle: a + s * 1.05,
            length: nLen,
            width: 0.028,
            widestAt: 0.42,
            claw: 0.3,
            tipPoint: 0.98,
            lift: 0.06,
            arch: 0.05,
            cup: 0.12,
            baseColor: lo,
            midColor: blend(lo, hi, 0.5 + 0.3 * kt),
            tipColor: hi,
            occBase: 0.3,
            occTip: 0.06,
            kind: 1,
            cols: 2,
            rows: near ? 3 : 2,
          })
        }
      }
    }
    return
  }

  if (isOlive) {
    // Olive Branch: woody silvery-tan twig + decussate opposite slender willow-lance leaves (sage-green top, silvery underside) + plump olive drupes!
    const pairs = far ? 6 : near ? 10 : 8
    for (let j = 0; j < pairs; j++) {
      const f = j / pairs
      const node = main.getPoint(0.12 + 0.84 * f)
      const pairAngle = (j % 2) * (PI * 0.5) + 0.25 * sin(j)
      for (const s of [0, PI]) {
        const a = pairAngle + s
        const lLen = 0.54 * (1.05 - 0.38 * f)
        petal(b, {
          origin: node,
          angle: a,
          length: lLen,
          width: 0.095,
          widestAt: 0.52,
          claw: 0.2,
          tipPoint: 0.92,
          lift: 0.22 + 0.1 * f,
          arch: 0.1,
          recurve: 0.14,
          cup: 0.16,
          keel: -0.18,
          twist: 0.18 * (j % 2 ? 1 : -1),
          baseColor: lo,
          midColor: blend(lo, hi, 0.48),
          tipColor: hi,
          edgeColor: blend(hi, cream, 0.25),
          occBase: 0.38,
          occTip: 0.06,
          kind: 1,
          cols: near ? 5 : 2,
          rows: near ? 6 : 3,
        })
      }
      // Small oval green-plum olive drupes tucked at select axils!
      if (!far && j > 1 && j < pairs - 2 && j % 3 === 0) {
        const oa = pairAngle + 0.75
        const op = node.clone().add(radial(oa, 0.11, -0.05))
        tubeSeg(b, node, op, 0.008, 0.006, C('#7b745d'), sepalMid, 3, 2, 0.25)
        b.bead(op.clone().add(V(0, -0.06, 0)), 0.055, 0.082, j % 2 ? C('#6b8744') : C('#4e384b'), near ? 7 : 4, 0, 0.12)
      }
    }
    return
  }

  // Italian Ruscus: glossy emerald arching cladodes alternating smoothly up a wiry stem!
  const count = far ? 8 : near ? 14 : max(11, n)
  for (let j = 0; j < count; j++) {
    const f = j / count
    const a = j * GOLDEN
    const node = main.getPoint(0.12 + 0.85 * f)
    const lLen = 0.62 * (1.08 - 0.46 * f)
    petal(b, {
      origin: node,
      angle: a,
      length: lLen,
      width: 0.2 * (1.04 - 0.32 * f),
      widestAt: 0.44,
      claw: 0.16,
      tipPoint: 0.96,
      lift: 0.24 + 0.12 * f,
      arch: 0.12,
      recurve: 0.14,
      cup: 0.2,
      keel: -0.18,
      twist: 0.14 * sin(j * 2.1),
      baseColor: lo,
      midColor: blend(lo, hi, 0.45 + 0.2 * f),
      tipColor: hi,
      occBase: 0.38,
      occTip: 0.06,
      kind: 1,
      cols: near ? 7 : far ? 3 : 4,
      rows: near ? 7 : far ? 3 : 4,
    })
  }
}

function exp(x: number) {
  return Math.exp(x)
}

// ============================================================================
// PUBLIC ENTRY POINT
// ============================================================================
// Local flower axis is +Y. Every profile builds full 3D botanical geometry
// with surface kind & cavity occlusion metadata for the AAA petal shader.
export function sculpt(b: Petals, id: string, lod: number) {
  const f = species(id)
  const lo = C(f.primaryColorHex)
  const hi = C(f.secondaryGradientHex)
  const form = f.form
  const n = f.petalLayers
  const builder = b as unknown as Builder

  if (form === 'double') return sculptDouble(builder, id, lo, hi, n, lod)
  if (form === 'ray') return sculptRay(builder, id, lo, hi, n, lod)
  if (form === 'crown') return sculptCrown(builder, lo, hi, n, lod)
  if (form === 'lily' || form === 'trumpet' || form === 'iris')
    return sculptLilyTrumpetIris(builder, id, form, lo, hi, lod)
  if (form === 'orchid' || form === 'sweet')
    return sculptOrchidAndSweet(builder, id, form, lo, hi, n, lod)
  if (form === 'globe') return sculptGlobe(builder, id, lo, hi, n, lod)
  if (form === 'spathe') return sculptSpathe(builder, id, lo, hi, lod)
  if (form === 'bird' || form === 'beak' || form === 'cone' || form === 'fan')
    return sculptExotic(builder, id, form, lo, hi, n, lod)
  if (form === 'branch' || form === 'split')
    return sculptFoliage(builder, id, form, lo, hi, n, lod)

  return sculptInflorescence(builder, id, form, lo, hi, n, lod)
}
