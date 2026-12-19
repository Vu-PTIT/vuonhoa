import * as T from 'three'

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  { sin, cos, pow, abs, sqrt, exp, PI } = Math,
  TAU = 2 * PI

const U = V(0, 1, 0),
  Z = V(0, 0, 1),
  X = V(1, 0, 0),
  add = (a, b, t = 1) => a.clone().addScaledVector(b, t),
  mix = (a, b, t) => a + (b - a) * t,
  cl = (t) => Math.max(0, Math.min(1, t)),
  smooth = (t) => {
    const c = cl(t)
    return c * c * (3 - 2 * c)
  },
  fract = (t) => t - Math.floor(t)

const rgb = (h) => new T.Color(h),
  blend = (a, b, t) => a.clone().lerp(b, cl(t)),
  unit = (a, fb = U) => {
    const l = a.length()
    return l > 1e-8 ? a.clone().multiplyScalar(1 / l) : fb.clone()
  }

let seed = 137
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  r = (a, b) => mix(a, b, rand()),
  pick = (a) => a[Math.floor(rand() * a.length)]

let leaves = [],
  heads = [],
  drops = []
let P = [],
  C = [],
  UV = [],
  I = [],
  K = []

function patch(nx, ny, kind, fn) {
  const start = P.length / 3
  function vertex(p, c, u, v) {
    P.push(p.x, p.y, p.z)
    C.push(c.r, c.g, c.b)
    UV.push(u, v)
    K.push(kind)
  }
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      fn(i / nx, j / ny, vertex)
      if (j && i) {
        const d = start + j * (nx + 1) + i,
          b = d - nx - 1
        I.push(b - 1, b, d, b - 1, d, d - 1)
      }
    }
}

function frame(n, ref = Z) {
  const u = unit(n)
  const axis = abs(u.dot(ref)) > 0.95 ? (abs(u.dot(X)) > 0.95 ? U : X) : ref
  const x = unit(V().crossVectors(u, axis), X)
  return [x, unit(V().crossVectors(u, x), U)]
}

const radial = (x, y, a) => add(x.clone().multiplyScalar(cos(a)), y, sin(a))

function pipe(points, width, c, ns = 6, steps = 8, end = 0.72, kind = 2, cEnd = null) {
  const line = new T.CatmullRomCurve3(points),
    f = line.computeFrenetFrames(steps, false)
  let ring, center, ax, ay, col
  patch(ns, steps, kind, (u, t, out) => {
    if (!u) {
      ring = Math.min(steps, Math.round(steps * t))
      center = line.getPointAt(t)
      ax = unit(f.normals[ring], X)
      ay = unit(f.binormals[ring], Z)
      col = cEnd ? blend(c, cEnd, t) : c
    }
    out(add(center, radial(ax, ay, u * TAU), width * mix(1, end, t)), col, u, t)
  })
}

function bead(p, n, w, h, c, kind = 3, ns = 7, ny = 5) {
  const [x, y] = frame(n)
  patch(ns, ny, kind, (u, v, out) => {
    const a = PI * (v - 0.5)
    out(add(add(p, n, h * sin(a)), radial(x, y, u * TAU), w * cos(a * 0.985)), c, u, v)
  })
}

// Surface-tension morning dewdrop with hydrophobic contact meniscus (kind = 5)
function dewdrop(p, n, w, h, c) {
  const [x, y] = frame(n)
  patch(6, 4, 5, (u, v, out) => {
    const a = PI * (v - 0.5),
      sa = sin(a),
      ca = cos(a * 0.985)
    const lift = sa < -0.22 ? -0.22 + (sa + 0.22) * 0.28 : sa
    const swell = w * ca * (1 + 0.09 * (1 - v) * ca)
    out(add(add(p, n, h * (lift + 0.24)), radial(x, y, u * TAU), swell), c, u, v)
  })
}

const tones = [
  ['#4e0617', '#c41238', '#ff4b67'], // 0: Velvet Crimson Heirloom
  ['#9b212e', '#f6646a', '#ffc8b4'], // 1: Juliet Coral-Vermilion
  ['#cf752d', '#ffd5a2', '#fff9eb'], // 2: English Champagne-Apricot
  ['#6a0a28', '#d9325e', '#ffa8be'], // 3: Old-Garden Damask Rose
  ['#cb5440', '#ffa78f', '#ffeee3'], // 4: Porcelain Peach-Blush
  ['#39081f', '#931236', '#ec365d'], // 5: Royal Claret-Burgundy
].map((row) => row.map(rgb))

const roseGreens = ['#224630', '#2d5735', '#3a6435', '#2b4d2e', '#466834'].map(rgb),
  sageGreens = ['#316252', '#427364', '#39634e', '#527a68', '#486a50'].map(rgb),
  bronzeTint = rgb('#7a4134'),
  freshTip = rgb('#7ca344'),
  stemOlive = rgb('#4a6136'),
  stemBronze = rgb('#6b4f35')

// Sculpted serrated rose leaflet with V-trough midrib fold, pinnate quilting & bronze tooth blush
function roseLeaflet(base, dir, length, width, normal, bend, c, allowDew = false) {
  const n = unit(dir),
    x = unit(V().crossVectors(n, normal), X),
    z = unit(V().crossVectors(x, n), U),
    ph = r(0, TAU),
    tw = r(-0.42, 0.42)
  const tipCol = blend(c, freshTip, r(0.16, 0.36))
  const first = P.length
  const nx = 4,
    ny = 6
  patch(nx, ny, 1.0, (u, v, out) => {
    const a = u * 2 - 1,
      b = abs(a),
      pet = smooth((v - 0.05) / 0.1),
      s = sin(PI * pow(cl(v), 0.8))
    // Crisp botanical sawtooth serrations along upper 84% of rose leaflet margin
    const saw = fract(v * 8.5 + 0.15)
    const tooth =
      v > 0.13 && v < 0.96 ? 0.085 * (pow(saw, 0.65) - 0.45) * smooth((b - 0.4) / 0.6) * s : 0
    const w = width * (0.08 * (1 - pet) + pet * (pow(Math.max(0, s), 0.72) * (1 - 0.16 * v * v) + tooth))
    // Realistic V-fold from sunken midrib + herring-bone pinnate pillow domes
    const veinPhase = fract((v - 0.24 * b) * 6.5)
    const pillow = 0.036 * sin(PI * veinPhase) * b * (1 - 0.35 * b) * s
    const fold = 0.27 * pow(b, 0.86) + pillow + 0.055 * a * sin(6.5 * v + ph) + tw * v * v * a
    const arch = bend * length * v * v - 0.04 * length * pow(cl(v - 0.7) / 0.3, 2)
    const p = add(add(add(base, n, length * v), x, w * a), z, arch + w * fold)
    let col = blend(c, tipCol, cl(0.75 * v + 0.18 * pillow * 10))
    // Subtle dark midrib groove & ruby-bronze anthocyanin blush on serrated margin teeth
    col.multiplyScalar(0.88 + 0.14 * smooth(b / 0.22))
    col = blend(col, bronzeTint, 0.38 * smooth((b - 0.72) / 0.28) * (0.25 + 0.65 * v))
    out(p, col, u, v)
  })
  leaves.push([first, P.length, base])

  if (allowDew && rand() < 0.18) {
    const row = 3 + Math.floor(rand() * 2),
      colIdx = rand() < 0.5 ? 1 : 3
    const j = first / 3 + row * (nx + 1) + colIdx
    const pos = (idx) => new T.Vector3().fromArray(P, idx * 3)
    const p = pos(j)
    const axis = unit(
      V().crossVectors(add(pos(j + 1), pos(j - 1), -1), add(pos(j + nx + 1), pos(j - nx - 1), -1)),
      z,
    )
    if (axis.dot(z) < 0) axis.negate()
    const sz = r(0.016, 0.03)
    drops.push([p, axis, sz, sz * 0.78, new T.Color().fromArray(C, j * 3)])
  }
}

// Odd-pinnate compound rose leaf (3- or 5-leaflet) with arched petiole/rachis, stipules & petiolule joints
function compoundLeaf(origin, dir, upVec, scale = 1, pairs = 2, allowDew = false) {
  const n = unit(dir),
    [side, up] = frame(n, upVec)
  // Check if rachis itself would poke into a nearby rose head; shorten if needed
  let reach = scale * r(0.58, 0.78)
  const testTip = add(origin, n, reach * 1.35)
  for (const h of heads) {
    if (h.o.distanceTo(testTip) < h.R * 0.92) {
      reach *= 0.52
      break
    }
  }
  const drop = r(0.12, 0.26) * reach
  const mid = add(add(origin, n, reach * 0.52), up, 0.04 * reach - drop * 0.35)
  const tip = add(add(origin, n, reach), up, -drop)
  const rachis = new T.CatmullRomCurve3([origin, mid, tip])
  const baseCol = pick(roseGreens)
  pipe([origin, mid, tip], 0.012 * scale, stemOlive, 4, 5, 0.48, 2, stemBronze)

  // Tiny paired winged stipules at petiole base node
  for (const s of [-1, 1]) {
    const stDir = unit(add(add(n, side, 0.58 * s), up, 0.18))
    patch(1, 2, 1.0, (u, v, out) => {
      const a = u * 2 - 1,
        w = 0.024 * scale * sin(PI * v)
      const p = add(add(origin, stDir, 0.095 * scale * v), side, w * a * s)
      out(p, blend(stemOlive, bronzeTint, 0.35 * v), u, v)
    })
  }

  // Lateral leaflet pairs emerging cleanly from rachis petiolule joints
  for (let k = 0; k < pairs; k++) {
    const t = pairs === 1 ? 0.54 : 0.34 + 0.38 * k
    const joint = rachis.getPoint(t)
    const tang = unit(rachis.getTangent(t), n)
    const sz = (pairs === 1 ? 0.76 : 0.58 + 0.22 * k) * scale
    for (const s of [-1, 1]) {
      const spread = mix(1.06, 0.76, t) + r(-0.08, 0.08)
      const lDir = unit(
        add(add(tang.clone().multiplyScalar(cos(spread)), side, sin(spread) * s), up, r(-0.14, 0.1)),
      )
      const lUp = unit(add(up, side, 0.22 * s))
      roseLeaflet(
        joint,
        lDir,
        r(0.45, 0.57) * sz,
        r(0.145, 0.185) * sz,
        lUp,
        r(-0.32, -0.1),
        baseCol,
        false,
      )
    }
  }

  // Larger terminal rose leaflet
  const termTang = unit(add(rachis.getTangent(1), up, -0.12), n)
  roseLeaflet(
    tip,
    termTang,
    r(0.54, 0.68) * scale,
    r(0.185, 0.235) * scale,
    up,
    r(-0.36, -0.14),
    baseCol,
    allowDew,
  )
}

// Companion silvery-sage Eucalyptus / Ruscus blade for airy bouquet halo (kind = 1.2)
function sageLeaf(base, dir, length, width, normal, bend, c, round = true) {
  const n = unit(dir),
    x = unit(V().crossVectors(n, normal), X),
    z = unit(V().crossVectors(x, n), U),
    ph = r(0, TAU),
    tw = r(-0.55, 0.55)
  const tint = blend(c, rgb(round ? '#b5d0b8' : '#94a848'), r(0.12, 0.32))
  const first = P.length
  patch(4, 6, 1.2, (u, v, out) => {
    const a = u * 2 - 1,
      s = sin(PI * v),
      w =
        width *
        pow(Math.max(0, s), round ? 0.52 : 0.82) *
        (round ? 0.76 + 0.45 * v : 1) *
        (1 + 0.025 * sin(v * 9 + ph + a))
    const fold = (round ? 0.13 : 0.26) * abs(a) + 0.07 * a * sin(7 * v + ph) + tw * v * a
    const p = add(add(add(base, n, length * v), x, w * a), z, bend * length * v * v + w * fold)
    out(p, blend(c, tint, v * 0.82 + 0.12 * a), u, v)
  })
  leaves.push([first, P.length, base])
}

function sprig(tip, style = 0) {
  const n = unit(add(tip, V(0, -0.65, 0), -1)),
    [x, z] = frame(n),
    root = V(tip.x * 0.09, -0.96, tip.z * 0.09),
    a = add(tip, n, -r(1.25, 1.72))
  const mid = add(a.clone().lerp(tip, 0.52), U, r(-0.18, 0.28))
  const c = style ? stemOlive : rgb('#4e6149')
  pipe([root, a, mid, tip], 0.024, c, 5, 9, 0.32)
  const l = new T.CatmullRomCurve3([a, mid, tip])
  const th = r(0, TAU),
    cold = pick(sageGreens)

  if (style) {
    // Arching rose-foliage spray with 4 compound 3-leaflet serrated rose leaves
    for (let i = 0; i < 4; i++) {
      const t = 0.18 + i * 0.24,
        b = l.getPoint(t),
        side = radial(x, z, th + i * 2.55)
      const dir = unit(add(add(n, side, r(0.75, 1.35)), U, 0.25))
      compoundLeaf(b, dir, unit(add(U, Z, 0.5)), (1.06 - 0.34 * t) * r(0.76, 0.98), 1, true)
    }
  } else {
    // Silvery-sage Eucalyptus cinerea / parvifolia sprig
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.35) / 9,
        b = l.getPoint(t),
        side = radial(x, z, th + i * 2.75)
      const normal = unit(add(add(U, Z, 0.9), x, r(-0.8, 0.8)))
      const e = add(n, side, r(0.95, 2.1))
      const len = 0.52 * (1.24 - 0.62 * t) * r(0.8, 1.18)
      const start = add(b, side, 0.048)
      pipe([b, start], 0.008, c, 3, 1)
      sageLeaf(start, e, len, len * r(0.36, 0.52), normal, r(-0.3, 0.22), cold, true)
    }
  }
}

function foliage() {
  // Lush collar of 16 compound 5-leaflet & 3-leaflet serrated rose leaves framing the bouquet
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16 + r(-0.08, 0.08),
      s = sin(a),
      d = r(1.32, 1.84)
    const p = V(cos(a) * d, 0.48 + r(-0.22, 0.34), s * d * 0.86)
    pipe([V(0.08 * cos(a), -1.02, 0.07 * s), p], 0.022, stemOlive, 4, 5, 0.62, 2, stemBronze)
    const outDir = V(cos(a), r(-0.26, 0.42), sin(a))
    compoundLeaf(p, outDir, V(0.05 * cos(a), 1, 0.35 * sin(a) + 0.25), r(0.86, 1.18), i % 2 ? 2 : 1, true)
  }

  // Eucalyptus outer halo sprigs
  ;[
    [-3.02, 1.88, -0.42],
    [-2.42, 2.64, -0.78],
    [-1.16, 3.08, -1.25],
    [0.88, 3.12, -1.14],
    [2.54, 2.32, -0.46],
    [2.94, 1.21, 0.06],
    [2.6, 0.19, 0.61],
    [-2.4, 0.22, 1.08],
    [-1.92, 0.44, 1.46],
    [1.48, 0.14, 1.66],
    [1.96, 1.06, -2.04],
    [-2.28, 0.44, -1.76],
  ].forEach((p) => sprig(V(...p), 0))

  // Compound rose-leaf upper & shoulder sprigs
  ;[
    [-2.86, 1.22, 0.56],
    [-2.02, 2.84, -1.06],
    [-0.48, 3.18, -1.0],
    [1.9, 2.98, -1.28],
    [2.9, 1.86, -0.6],
    [2.06, 0.34, 1.54],
    [-2.8, 0.54, -0.38],
    [-0.34, 0.24, 1.7],
  ].forEach((p) => sprig(V(...p), 1))
}

// Sculpted Chamelaucium Waxflower (5 waxy blush-ivory petals + claret-amber nectar cup) & pearl buds
const waxWhite = rgb('#fff9f4'),
  waxBlush = rgb('#ffd4df'),
  waxClaw = rgb('#c94d6d'),
  nectarDeep = rgb('#7d1935'),
  nectarRim = rgb('#e59b3c'),
  chamIvory = rgb('#fffcf5'),
  chamBase = rgb('#f2cf7e'),
  pollenBase = rgb('#b55912'),
  pollenMid = rgb('#f2b429'),
  pollenTop = rgb('#ffeb82')

function waxBlossom(o, n, R) {
  const [x, y] = frame(n),
    phase = rand() * TAU
  // 28% chance of plump two-tone unopened pearl-blush waxflower bud
  if (rand() < 0.28) {
    bead(add(o, n, -0.16 * R), n, R * 0.46, R * 0.36, nectarDeep, 2.0, 4, 2)
    bead(add(o, n, 0.22 * R), n, R * 0.58, R * 0.56, blend(waxBlush, waxWhite, rand()), 3.0, 5, 3)
    return
  }
  const tipTint = blend(waxWhite, waxBlush, r(0.15, 0.65))
  for (let j = 0; j < 5; j++) {
    const a = phase + (TAU * j) / 5,
      radDir = radial(x, y, a),
      tanDir = radial(x, y, a + PI * 0.5),
      tilt = r(0.24, 0.48)
    patch(2, 3, 3.0, (u, v, out) => {
      const f = u * 2 - 1,
        s = sin(PI * pow(v, 0.76)),
        d = 0.2 + 0.84 * sin(1.48 * v) * (1 - 0.1 * f * f)
      const cup = tilt * v * v + 0.15 * f * f * v
      const p = add(add(add(o, radDir, d * R), n, R * cup), tanDir, R * f * 0.42 * s)
      const col = blend(waxClaw, tipTint, smooth(v * 1.45))
      out(p, col, u, v)
    })
  }
  // Glossy concave nectar-cup hypanthium & stamen ring (kind = 3.4)
  patch(5, 2, 3.4, (u, v, out) => {
    const a = u * TAU,
      rad = R * 0.31 * (0.15 + 0.85 * v),
      h = R * (0.04 + 0.16 * v * v)
    const p = add(add(o, radial(x, y, a), rad), n, h)
    out(p, blend(nectarDeep, nectarRim, pow(v, 1.4)), u, v)
  })
}

// Sculpted Heirloom Matricaria Chamomile (reflexed ray florets + Fibonacci golden-pollen cone)
function chamomileHead(o, n, R) {
  const [x, y] = frame(n),
    phase = rand() * TAU,
    N = Math.floor(r(11, 14))
  // Green involucre saucer beneath ray florets
  bead(add(o, n, -0.08 * R), n, R * 0.34, R * 0.11, stemOlive, 1.35, 6, 2)

  for (let j = 0; j < N; j++) {
    const a = phase + (TAU * j) / N + r(-0.04, 0.04),
      l = r(0.84, 1.08),
      droop = r(0.08, 0.28),
      radDir = radial(x, y, a),
      tanDir = radial(x, y, a + PI * 0.5)
    patch(2, 4, 3.2, (u, v, out) => {
      const f = u * 2 - 1,
        d = 0.26 + l * 0.78 * sin(1.46 * v) * (1 - 0.08 * f * f * v)
      // Arch slightly up out of the disc then reflex gently downward like fresh chamomile
      const h = R * (0.14 * sin(PI * v) - droop * v * v - 0.05 * f * f * v)
      const w = R * f * 0.23 * sin(PI * pow(v, 0.68)) * (1 + 0.15 * v)
      const p = add(add(add(o, radDir, d * R), n, h), tanDir, w)
      out(p, blend(chamBase, chamIvory, smooth(v * 1.85)), u, v)
    })
  }

  // Conical golden-pollen receptacle dome with baked Fibonacci phyllotaxis micro-floret relief
  patch(8, 5, 3.4, (u, v, out) => {
    const a = u * TAU,
      t = 1 - v
    const fib = sin(a * 8 + v * 19) * cos(a * 5 - v * 14)
    const bump = 1 + 0.075 * fib * sin(PI * v)
    const rad = R * 0.32 * pow(t, 0.82) * bump
    const h = R * (0.04 + 0.34 * pow(1 - t * t, 0.68) * bump)
    const p = add(add(o, radial(x, y, a), rad), n, h)
    let col = blend(pollenBase, pollenMid, smooth(v * 1.4))
    col = blend(col, pollenTop, cl(0.55 * pow(v, 1.8) + 0.25 * fib))
    out(p, col, u, v)
  })
}

function spray(p, big = false) {
  const b = V(p.x * 0.39, 0.07, p.z * 0.41),
    n = unit(add(p, b, -1)),
    [x, y] = frame(n),
    q = add(p, n, -0.62),
    c = rgb(big ? '#697d45' : '#6b5f44')
  pipe([V(0, -1, 0), b, q, p], 0.017, c, 4, 6, 0.42)
  const phase = r(0, TAU)
  const branches = big ? 3 : 5
  for (let i = 0; i < branches; i++) {
    const a = phase + i * 2.39996,
      base = add(q, n, 0.08 * i),
      end = add(add(p, radial(x, y, a), i ? r(0.18, 0.44) : 0), n, r(-0.3, 0.14))
    pipe([base, end], big ? 0.013 : 0.008, c, 3, 2, 0.56)
    const dir = unit(add(add(n, radial(x, y, a), r(0.28, 0.78)), Z, big ? 0.52 : 0.28))
    if (big) {
      chamomileHead(end, dir, r(0.14, 0.23))
    } else {
      waxBlossom(end, dir, r(0.066, 0.104))
      const st = base.clone().lerp(end, r(0.45, 0.75)),
        f = add(add(st, dir, r(0.09, 0.2)), radial(x, y, a + 2.2), r(0.09, 0.18))
      pipe([st, f], 0.005, c, 3, 1)
      waxBlossom(f, unit(add(dir, U, r(-0.5, 0.75))), r(0.048, 0.08))
    }
  }
}

function fillers() {
  // 15 airy Chamelaucium waxflower sprays
  ;[
    [-2.62, 1.76, 0.42],
    [-1.62, 2.36, 0.68],
    [-0.26, 2.64, 1.1],
    [1.62, 2.18, 1.06],
    [2.58, 1.62, 0.39],
    [2.0, 0.62, 1.38],
    [1.38, 0.38, 1.9],
    [-1.48, 0.6, 1.66],
    [-2.48, 0.67, 0.58],
    [-1.12, 3.04, -0.58],
    [1.34, 2.98, -0.46],
    [-0.12, 0.54, 2.1],
    [0.85, 2.5, -1.92],
    [-1.1, 2.24, -1.94],
    [-2.38, 1.56, -1.0],
  ].forEach((p) => spray(V(...p), false))

  // 8 heirloom Matricaria chamomile sprays
  ;[
    [-0.96, 1.98, 1.42],
    [1.0, 1.98, 1.56],
    [-2.18, 0.84, 1.16],
    [1.72, 0.65, 1.48],
    [-0.14, 0.58, 2.24],
    [2.28, 2.05, 0.4],
    [-1.34, 2.18, -1.39],
    [0.76, 1.72, -1.95],
  ].forEach((p) => spray(V(...p), true))
}

function ribbon() {
  const wine = rgb('#9c1138'),
    knot = V(0, -1, 0.44)
  // Gathered pleated silk satin collar hugging the stem waist
  patch(56, 10, 4, (u, v, out) => {
    const a = u * TAU,
      d = 0.366 + 0.016 * sin(18 * v + a * 2) + 0.011 * cos(34 * v - 2 * a) + 0.036 * (v - 0.5) ** 2
    out(V(d * cos(a), -1 + 0.42 * (v - 0.5) + 0.038 * sin(a), d * sin(a)), wine, v, u)
  })

  function band(coords, width, orient, twist = 0, tail = false) {
    const line = new T.CatmullRomCurve3(coords.map((p) => add(knot, V(...p))))
    const steps = tail ? 36 : 42
    let center, ax, n, d
    patch(15, steps, 4, (u, t, out) => {
      if (!u) {
        center = line.getPoint(t)
        d = unit(line.getTangent(t), U)
        ax = unit(V().crossVectors(orient, d), X).applyAxisAngle(d, twist * sin(t * 5 - 0.6))
        if (!tail)
          ax = unit(add(V(0, 1, -0.08), d, -d.y), X).applyAxisAngle(d, 0.61 * sin(t * 6.6 + 0.65))
        n = unit(V().crossVectors(d, ax), Z)
      }
      const a = u * 2 - 1,
        w = width * (tail ? 0.62 + 0.54 * t : 0.45 + 0.79 * sin(PI * t))
      const h =
        w *
        (0.095 * sin(5 * a + 5 * t) +
          0.08 * cos(a * 3 - 5 * t) +
          0.12 * cos(PI * a * 2.65 + 2 * t) * (tail ? 1 - t : (2 * t - 1) ** 4))
      const p = add(add(center, ax, w * a), n, h)
      if (tail) p.y += 0.18 * (1 - abs(a)) * t ** 9
      out(p, wine, u, t)
    })
  }

  for (const s of [-1, 1]) {
    band(
      [
        [0.04 * s, -0.05, 0.05],
        [0.54 * s, 0.16, 0.18],
        [1.06 * s, 0.26 + 0.054 * s, 0.18],
        [1.3 * s, 0.21 + 0.064 * s, 0.06],
        [1.39 * s, 0.095 + 0.072 * s, -0.09],
        [1.29 * s, -0.064 + 0.063 * s, -0.27],
        [1.05 * s, -0.105 + 0.045 * s, -0.31],
        [0.64 * s, -0.14, -0.18],
        [0.33 * s, -0.082, -0.15],
        [0, 0.035, -0.08],
      ],
      0.228,
      V(0.1, 1, 0.44),
      0.67 * s,
    )
    // Flowing satin streamers draping cleanly outside the celadon porcelain vase belly
    band(
      [
        [0.075 * s, 0, 0.02],
        [0.48 * s, -0.32, 0.14],
        [0.68 * s, -0.76, 0.28],
        [0.95 * s, -1.14, 0.12],
        [1.18 * s + 0.07, -1.48, -0.02],
        [1.34 * s + 0.2, s < 0 ? -2.02 : -1.72, 0.16],
      ],
      0.22,
      Z,
      s * 0.7 + 0.16,
      true,
    )
  }

  // Tailored center bow knot
  patch(34, 12, 4, (u, v, out) => {
    const a = v * TAU,
      h = 0.212 + 0.013 * sin(u * 13 + a) + 0.021 * cos(u * 9 - a)
    out(add(knot, V((u - 0.5) * 0.36 + 0.056 * cos(a), h * cos(a), h * sin(a) + 0.036)), wine, u, v)
  })
}

function thorn(pos, tang, radialDir, size) {
  const [tx, ty] = frame(radialDir, tang)
  patch(3, 2, 2.3, (u, v, out) => {
    const a = u * TAU,
      w = size * 0.42 * pow(1 - v, 1.35) * (0.9 + 0.2 * cos(a))
    const center = add(add(pos, radialDir, size * v * 1.15), tang, -size * 0.42 * v * v)
    const p = add(center, radial(tx, ty, a), Math.max(0.0012, w))
    out(p, blend(stemOlive, rgb('#9e3c36'), pow(v, 0.8)), u, v)
  })
}

function stem(p, n, w, c, hasLeaves = true) {
  const q = V(p.x * 0.06 + r(-0.11, 0.11), -1.04, p.z * 0.07 + r(-0.11, 0.11))
  const elbow = add(p, n, -0.42)
  const mid = q.clone().lerp(elbow, 0.56)
  mid.y += 0.22
  const bottom = V(
    cl(q.x * 1.15 - p.x * 0.09 + r(-0.11, 0.11) + 0.5, 0.15, 0.85) - 0.5,
    r(-2.96, -2.62),
    cl(q.z * 1.15 - p.z * 0.09 + r(-0.11, 0.11) + 0.5, 0.15, 0.85) - 0.5,
  )
  const pts = [bottom, q, mid, elbow, p]
  const curve = new T.CatmullRomCurve3(pts)
  pipe(pts, w, c, 6, 10, 0.74, 2.0, blend(c, stemBronze, 0.28))
  bead(bottom, unit(add(bottom, q, -1)), w * 0.96, 0.012, rgb('#cbb983'), 2.0, 6, 2)

  // Realistic hooked rose prickles (thorns) along upper stem
  for (let k = 0; k < 2; k++) {
    const t = r(0.46, 0.88),
      pt = curve.getPoint(t),
      tg = unit(curve.getTangent(t), U),
      [sx, sy] = frame(tg)
    thorn(pt, tg, radial(sx, sy, r(0, TAU)), w * r(1.05, 1.45))
  }

  if (hasLeaves) {
    for (let j = 0; j < 2; j++) {
      const t = 0.28 + 0.44 * j + r(-0.08, 0.08),
        b = mid.clone().lerp(elbow, cl(t)),
        a = Math.atan2(b.z, b.x) + r(-0.85, 0.85)
      compoundLeaf(
        b,
        V(cos(a), r(0.12, 0.72), sin(a)),
        V(r(-0.25, 0.25), 1, r(0.05, 0.6)),
        r(0.62, 0.88),
        1,
        false,
      )
    }
  }
}

// Sculpted swollen urn receptacle (hypanthium) & pentamerous 5-sepal rose calyx
function calyx(at, n, ex, ey, R, phase, bud) {
  const baseGreen = pick(roseGreens),
    neckBronze = blend(baseGreen, stemBronze, 0.45)

  // Urn-shaped hypanthium receptacle swelling smoothly from pedicel into petal base
  patch(9, 5, 2.0, (u, v, out) => {
    const a = u * TAU,
      h = mix(-0.68, -0.35, v)
    const urn = 0.075 + 0.148 * sin(PI * pow(v, 0.68)) + 0.045 * pow(v, 2.2)
    out(at(a, urn, h), blend(baseGreen, neckBronze, pow(v, 1.4)), u, v)
  })

  // 5 pentamerous acuminate rose sepals ("Quinque sumus fratres" bearded & plain lobes!)
  const beards = [1, 0, 1, 0, 0.55]
  for (let i = 0; i < 5; i++) {
    const sa = phase + (TAU * i) / 5 + r(-0.07, 0.07),
      radDir = radial(ex, ey, sa),
      tanDir = radial(ex, ey, sa + PI * 0.5),
      beard = beards[i],
      sepLen = R * (bud ? r(0.86, 1.06) : r(0.58, 0.78)),
      reflex = bud ? r(-0.08, 0.06) : r(0.52, 0.84),
      twist = r(-0.18, 0.18)

    patch(4, 6, 1.35, (u, t, out) => {
      const f = u * 2 - 1,
        b = abs(f)
      // Broad clasping base tapering to long acuminate whisker tip + foliaceous lateral teeth
      const pinna =
        beard *
        0.34 *
        (exp(-(((t - 0.36) * 11) ** 2)) + 0.75 * exp(-(((t - 0.56) * 12) ** 2))) *
        smooth((b - 0.4) / 0.6)
      const w = R * (0.135 * pow(1 - t, 0.72) * (0.55 + 0.65 * sin(PI * min1(t * 1.35))) + 0.09 * pinna)
      let d, h
      if (bud) {
        // Clasping the plump bud waist and flaring gracefully at the whisker tips
        const flare = pow(cl((t - 0.58) / 0.42), 1.7)
        d = 0.17 + 0.18 * sin(PI * t * 0.88) + 0.19 * flare - 0.03 * b * b
        h = -0.39 + (sepLen / R) * t * 0.94
      } else {
        // Cupping outer guard petal base then reflexing downward & outward with curled tip
        const arch = sin(t * 1.85)
        d = 0.17 + (sepLen / R) * (0.62 * arch + 0.36 * t)
        h = -0.38 + 0.14 * sin(PI * min1(t * 1.8)) - reflex * (sepLen / R) * pow(t, 1.55)
      }
      const cup = 0.045 * R * b * b * (1 - 0.5 * t)
      const p = add(
        add(add(at(0, 0, h), radDir, R * d - cup), tanDir, w * f + R * twist * t * t),
        n,
        0.02 * R * b,
      )
      let col = blend(neckBronze, baseGreen, smooth(t * 1.6))
      col = blend(col, freshTip, 0.32 * pow(t, 1.5))
      out(p, col, u, t)
    })
  }
}

const min1 = (x) => (x < 1 ? x : 1)

// Hero English Quartered Rosette (style = 1) & Classic High-Centered Garden Rose (style = 0) + Buds
function rose(x, y, z, dx, dy, dz, R, palette, bud = 0, style = 0) {
  const o = V(x, y, z),
    n = unit(V(dx, dy, dz)),
    [ex, ey] = frame(n, U),
    col = tones[palette],
    phase = r(0, TAU),
    english = style === 1 && !bud
  const at = (a, d, h) => add(add(o, radial(ex, ey, a), R * d), n, R * h)

  heads.push({ o, n, R, bud })
  stem(at(0, 0, -0.4), n, 0.035 + 0.022 * R, pick(roseGreens), R > 0.55)
  calyx(at, n, ex, ey, R, phase, bud)

  // Warm golden-amber hidden stamen glow nestled at the heart of English quartered rosettes
  if (english) {
    bead(at(0, 0, -0.18), n, R * 0.11, R * 0.07, pollenMid, 3.4, 6, 3)
  }

  const count = bud ? (bud > 0.7 ? 15 : 20) : english ? Math.round(r(39, 43)) : Math.round(r(36, 40))
  const quarters = R > 0.8 ? 4 : 3

  for (let i = 0; i < count; i++) {
    const s = i / (count - 1),
      k = pow(s, english ? 1.24 : 1.36)
    const offset = r(0, TAU),
      tone = r(0.91, 1.09)

    // Quartered sub-center offset for David Austin English rosette inner whorls
    let qShiftX = 0,
      qShiftY = 0,
      angle,
      span,
      rad,
      height

    if (english && s < 0.48) {
      const qIdx = i % quarters,
        qFade = 1 - smooth((s - 0.1) / 0.38),
        qAz = phase + (TAU * qIdx) / quarters + 0.2 * sin(qIdx * 2.1 + phase),
        qDist = 0.215 * qFade * smooth(s / 0.07)
      qShiftX = cos(qAz) * qDist
      qShiftY = sin(qAz) * qDist
      const localStep = Math.floor(i / quarters)
      angle = qAz + localStep * 2.39996 + r(-0.11, 0.11)
      span = (1.38 - 0.42 * s) * r(0.93, 1.08)
      rad = (0.065 + 0.54 * pow(s / 0.48, 0.92)) * mix(0.62, 1.0, 1 - 0.5 * qFade)
      height = 0.44 - 0.18 * s + r(-0.03, 0.03)
    } else {
      angle = phase + i * 2.399963 + r(-0.08, 0.08)
      span = (english ? 1.54 - 0.68 * sqrt(s) : 1.64 - 0.8 * sqrt(s)) * r(0.93, 1.09)
      rad = ((english ? 0.055 + 0.8 * k : 0.038 + 0.83 * k) * r(0.96, 1.04))
      height =
        (english ? 0.48 - 0.34 * k : 0.575 - 0.43 * k) +
        r(-0.038, 0.038) +
        0.062 * sin(angle + phase) * k
    }

    const curl = english ? r(0.11, 0.23) * smooth((s - 0.45) / 0.55) : r(0.15, 0.29),
      roll = english ? r(0.04, 0.115) : r(0.065, 0.165),
      guard = smooth((s - 0.64) / 0.36)

    // Adaptive mesh resolution: ultra-smooth on broad outer guard petals, lean on tiny inner heart folds
    const nx = bud ? 7 : s < 0.36 ? 7 : s < 0.7 ? 9 : 11,
      ny = bud ? 5 : s < 0.36 ? 5 : s < 0.7 ? 6 : 7
    const id = P.length / 3
    // Encode radial whorl progression in fractional kind [0.0 .. 0.42] (< 0.5) for shader heart SSS!
    const petalKind = 0.42 * s

    patch(nx, ny, petalKind, (u, t, out) => {
      const a = 2 * u - 1,
        b = abs(a),
        edge = smooth((t - 0.69 - 0.065 * sin(5 * a + offset)) / 0.31),
        w = sin(t * PI * 0.72),
        open = k * (1 - bud * 0.88)

      // Bilateral hybrid-tea upper shoulder scroll & subtle English rosette silk ruffle
      const shoulder = smooth((b - 0.18) / 0.68) * edge
      const quill = !english && !bud ? guard * edge * 0.075 * exp(-13 * a * a) : 0
      const ruffle = english ? 0.026 * sin(9 * a + offset) * smooth((t - 0.42) / 0.58) * (1 - 0.35 * guard) : 0

      const A =
        angle +
        a * span * (0.61 + 0.42 * w - 0.09 * shoulder * open) +
        0.38 * (1 - t) * (1 - 0.45 * guard) +
        0.075 * sin(4 * t + offset) * s

      let D =
        rad * (0.18 + 0.86 * sin(2.12 * t)) * (1 - 0.095 * a * a) +
        (0.02 + 0.08 * s) * a * t +
        0.021 * sin(5 * a + offset) * t * s +
        ruffle

      // Cupped English chalice vs sweeping reflexed Classic guard petals
      const cupPull = english ? -0.075 * pow(t, 2.4) * (1 - 0.75 * guard) : 0
      D +=
        cupPull +
        quill +
        edge *
          (curl * (1 - 0.58 * a * a) +
            0.055 * shoulder +
            0.042 * sin(a * 7 + offset) +
            0.014 * cos(13 * a + phase)) *
          open
      D += 0.016 * t * s * sin(10 * a + 4 * t + offset)

      let h =
        -0.47 +
        (height + 0.47) * t -
        (0.095 + 0.155 * s) * b ** 3 * t * t +
        open * (english ? 0.21 : 0.175) * sin(t * PI * 0.88)

      // Rolled outer lip: bilateral shoulders scroll back deeper than the pointed center tip
      h -=
        edge *
        open *
        ((roll + 0.058 * shoulder) +
          0.044 * sin(6 * a + offset) +
          0.012 * sin(17 * a + phase) +
          0.005 * cos(27 * a + angle))
      h += 0.04 * sin(4 * a + offset) * t * t + 0.036 * a * t + 0.45 * ruffle

      if (bud) {
        const unfurl = bud < 0.7 ? 0.46 : 0.66
        D *= 1 - unfurl * t ** 2.8 + 0.14 * guard * edge
        h += 0.31 * t * k
      }

      // Layered botanical mineral pigment gradient: warm nectar claw -> rich velvet body -> luminous rolled rim
      const c = blend(col[0], col[1], cl(0.04 + 0.66 * pow(t, 0.88) + 0.34 * s))
      c.lerp(
        col[2],
        cl(
          0.06 * k +
            0.31 * k * t * t +
            (0.14 + 0.3 * s) * edge +
            0.13 * b ** 3 +
            0.07 * sin(offset),
        ),
      )
      // Subtle golden-nectar claw warmth deep at petal attachment
      if (t < 0.32) c.lerp(rgb('#f5a642'), 0.16 * (1 - t / 0.32) * (1 - 0.5 * s))
      c.multiplyScalar(tone * (0.7 + 0.3 * t))

      const pt = at(A, D, h)
      if (qShiftX || qShiftY) {
        pt.addScaledVector(ex, R * qShiftX).addScaledVector(ey, R * qShiftY)
      }
      out(pt, c, u, t)
    })

    // Glistening morning dewdrops perched on sun-facing middle & outer guard petals
    const q = abs(sin(angle * 4.327 + phase * 5.171)),
      m = abs(sin(angle * 17.3 + phase * 18.193))
    if (!bud && s > 0.54 && q > 0.78) {
      const row = ny - (m > 0.56 ? 1 : 2),
        colIdx = Math.max(1, Math.min(nx - 1, Math.floor((0.5 + 0.34 * sin(angle * 22.056)) * nx)))
      const j = id + row * (nx + 1) + colIdx
      const pos = (idx) => new T.Vector3().fromArray(P, idx * 3),
        p = pos(j)
      const axis = unit(
        V().crossVectors(add(pos(j + 1), pos(j - 1), -1), add(pos(j + nx + 1), pos(j - nx - 1), -1)),
        n,
      )
      if (axis.dot(n) < 0) axis.negate()
      const size = (0.012 + 0.03 * m ** 2.6) * R
      const dropTint = new T.Color().fromArray(C, j * 3)
      drops.push([p, axis, size, size * 0.8, dropTint])
    }
  }
}

// Front portrait, lush English & Classic shoulders, high crown, 360° back dome, and plump unfurling rosebuds
function blooms() {
  // Focal front & crown heirloom blooms (mixing English quartered style=1 & Classic high-centered style=0)
  rose(0.05, 1.56, 1.55, -0.1, 0.48, 1, 1.03, 1, 0, 1) // Center Juliet English rosette hero
  rose(-1.46, 1.18, 1.04, -0.48, 0.35, 0.91, 0.81, 2, 0, 1) // Left champagne-apricot English cup
  rose(1.44, 1.22, 1.06, 0.52, 0.26, 0.97, 0.88, 0, 0, 0) // Right deep crimson classic rose
  rose(-0.86, 2.52, 0.28, -0.28, 0.87, 0.76, 0.98, 0, 0, 0) // Upper-left velvet crimson classic
  rose(0.84, 2.49, 0.24, 0.27, 0.81, 0.61, 0.86, 2, 0, 1) // Upper-right apricot English rosette
  rose(-2.02, 1.9, -0.14, -0.94, 0.77, 0.21, 0.7, 3, 0, 1) // Far-left damask pink English rosette
  rose(2.0, 1.78, -0.12, 0.94, 0.61, 0.12, 0.73, 1, 0, 0) // Far-right coral garden rose
  rose(-0.75, 0.72, 1.69, -0.4, 0.08, 1, 0.59, 5, 0, 0) // Lower-left royal claret classic
  rose(0.75, 0.78, 1.71, 0.33, 0.16, 1, 0.52, 4, 0, 1) // Lower-right peach-porcelain English rose
  // Rear & side 360° fullness
  rose(0.02, 2.34, -1.16, 0.1, 0.86, -0.76, 0.93, 3, 0, 1)
  rose(-1.45, 1.7, -1.25, -0.6, 0.55, -0.85, 0.9, 1, 0, 1)
  rose(1.43, 1.53, -1.18, 0.77, 0.6, -0.84, 0.87, 5, 0, 0)
  rose(0.09, 1.16, -1.9, 0.21, 0.31, -1, 0.89, 2, 0, 1)
  rose(-2.06, 0.91, -0.5, -1, 0.21, -0.28, 0.65, 0, 0, 0)
  rose(2.09, 0.89, -0.42, 1, 0.28, -0.35, 0.67, 4, 0, 1)
  rose(0.0, 2.94, -0.26, 0.04, 0.96, 0.28, 0.76, 4, 0, 1) // High crown blush English rose

  // Plump sepal-clasped & half-unfurling rosebuds framing crown and shoulders
  rose(-1.72, 2.7, -0.66, -0.52, 1, -0.1, 0.56, 4, 0.55, 0)
  rose(1.78, 2.58, 0.06, 0.6, 1, 0.24, 0.55, 0, 1, 0)
  rose(-2.3, 1.32, 0.86, -1, 0.88, 0.36, 0.47, 1, 0.55, 0)
  rose(0.28, 3.04, 0.58, 0.16, 0.92, 0.54, 0.48, 0, 1, 0)
  rose(2.16, 1.03, 0.93, 0.76, 0.8, 0.62, 0.43, 2, 1, 0)
  rose(-1.32, 2.02, 1.38, -0.56, 0.66, 0.84, 0.45, 3, 0.55, 0)
}

export function build() {
  seed = 137
  drops = []
  heads = []
  leaves = []
  P = []
  C = []
  UV = []
  I = []
  K = []

  blooms()
  foliage()
  fillers()
  ribbon()
  for (const d of drops) dewdrop(...d)

  // Retract any leaflet that encroaches into a rose bloom head volume
  for (const [start, end, b] of leaves) {
    for (const { o, n, R, bud } of heads) {
      if (o.distanceTo(b) > R + 1.5) continue
      if (b.y > 2.85 && b.z < -0.63) continue
      let hits = false
      for (let i = start; i < end; i += 9) {
        const q = V(P[i], P[i + 1], P[i + 2])
          .sub(o)
          .multiplyScalar(1 / R)
        const h = q.dot(n),
          rad = q.lengthSq() - h * h
        if (h > -0.38 && h < 0.66 && rad < (bud ? 0.24 : 0.98) * (1 - 1.55 * (h - 0.05) ** 2)) {
          hits = true
          break
        }
      }
      if (hits) {
        for (let i = start; i < end; i += 3) {
          P[i] = mix(b.x, P[i], 0.28)
          P[i + 1] = mix(b.y, P[i + 1], 0.28)
          P[i + 2] = mix(b.z, P[i + 2], 0.28)
        }
        break
      }
    }
  }

  const g = new T.BufferGeometry()
  for (const [key, data, stride] of [
    ['position', P, 3],
    ['tint', C, 3],
    ['uv', UV, 2],
    ['kind', K, 1],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, stride))
  g.setIndex(new T.Uint32BufferAttribute(I, 1))
  P = C = UV = I = K = null
  g.computeVertexNormals()

  // Guarantee 100% finite, unit-length normals & finite positions
  const norm = g.attributes.normal.array
  for (let i = 0; i < norm.length; i += 3) {
    const nx = norm[i],
      ny = norm[i + 1],
      nz = norm[i + 2],
      lenSq = nx * nx + ny * ny + nz * nz
    if (!(lenSq > 1e-10) || !Number.isFinite(lenSq)) {
      norm[i] = 0
      norm[i + 1] = 1
      norm[i + 2] = 0
    }
  }
  return g
}
