import { sleepingCat, steam } from './windowsill'
import { slateRoof } from './slate'
import { seasonLight } from './horizon'
import { lantern, ivy, porcelain } from './craft'
import * as T from 'three'
import {
  V,
  R,
  pick,
  group,
  batch,
  orb,
  cyl,
  box,
  bar,
  ring,
  brass,
  walnut,
  dark,
  oak,
  PI,
  TAU,
  lathe,
  obj,
} from './shapes'
import { rotunda, shopZ, flowerStands } from './plan'
import { counterArch, wrappingStation, ribbonTools } from './furnishings'
import { wrappingStock, ribbonWeave } from './finishes'
import { bush, wind, Petals, botanic } from '../flowers/plant'
import { prepareBush, type BushEntry } from '../flowers/sway'

const green = '~#376462',
  linen = '#ffe5ba',
  plaster = 's#efe3cc',
  plasterWarm = 's#e8dac0',
  shutterGreen = 'w#4d6b57',
  iron = '@#4b4540',
  stoneLight = 's#aba391',
  stoneMid = 's#968f7f',
  stoneDark = 's#7c7566',
  moss = '#5c7049'

export const containers = [
  'Ngọc bích',
  'Sứ lam',
  'Đất nung',
  'Giấy dó',
  'Kraft',
  'Lụa hồng',
  'Bóng kính sương',
  'Bó cành xoắn',
]

// Sculpted 3D pleated Korean florist wrapping sheet with gathered waist & diagonal origami peak
function wrapSheetGeo(
  arcSpan: number,
  yBot: number,
  waistY: number,
  yTop: number,
  rBot: number,
  rWaist: number,
  rTop: number,
  pleatFreq: number,
  pleatAmp: number,
  peakSkew: number,
  seed: number,
) {
  const geo = new T.PlaneGeometry(1, 1, 48, 28)
  const v = geo.attributes.position
  const waistT = (waistY - yBot) / Math.max(0.01, yTop - yBot)
  for (let j = 0; j < v.count; j++) {
    const u = v.getX(j) * 2 // -1..1 across sheet width
    const t = v.getY(j) + 0.5 // 0..1 bottom to top
    const au = Math.abs(u)
    const ang = u * (arcSpan * 0.5) + 0.19 * (t - waistT) + 0.04 * Math.sin(t * 5 + seed)

    // Smooth radial flare above and below the gathered waist pinch
    let r: number
    if (t >= waistT) {
      const f = (t - waistT) / Math.max(0.01, 1 - waistT)
      const flare = Math.pow(f, 1.18)
      r = rWaist + (rTop - rWaist) * flare
      // Diagonal Korean florist paper corner wing flare + gentle top outward curl
      r += 0.042 * f * (1 - 0.55 * au * au) + 0.036 * Math.pow(f, 3.0)
    } else {
      const f = (waistT - t) / Math.max(0.01, waistT)
      r = rWaist + (rBot - rWaist) * Math.pow(f, 1.08)
    }

    // Crisp multi-frequency pleats & natural hand-folded paper crinkle
    const waistEase = Math.min(1, Math.abs(t - waistT) * 3.1)
    const pleat =
      pleatAmp *
      (0.35 + 0.65 * waistEase) *
      (Math.sin(u * pleatFreq * PI + seed) * 0.72 +
        Math.sin(u * (pleatFreq * 2.1) * PI + t * 2.4 + seed) * 0.28)
    // Give overlapping sheets a consistent outside edge, like a spiral wrap.
    r += pleat + u * (0.012 + waistEase * 0.049)

    // Asymmetric diagonal folded top corner silhouette (Korean florist signature!)
    const cornerPeak =
      Math.max(0, t - waistT) *
      (0.11 * (1 - Math.abs(u - peakSkew) * 0.72) + 0.045 * Math.cos(u * PI * 1.4 + seed))
    const y =
      yBot +
      t * (yTop - yBot) +
      cornerPeak +
      Math.pow(t, 3) * (0.065 * u + 0.045 * au * au + 0.012 * Math.sin(u * 16 + seed))

    v.setXYZ(j, Math.sin(ang) * r, y, Math.cos(ang) * r)
  }
  geo.computeVertexNormals()
  return geo
}

// Helical spiral green stem bundle (European/Korean hand-tied technique)
function spiralStemBundle(
  g: T.Group,
  count: number,
  yBot: number,
  yTop: number,
  waistY: number,
  waistR: number,
  botR: number,
  topR: number,
) {
  const greens = ['#3c6a30', '#48793b', '#345d2a', '#528342', '#417135']
  const twist = 0.72 // spiral helical twist angle from bottom to top
  for (let k = 0; k < count; k++) {
    const ringLayer = k < Math.floor(count * 0.42) ? 0.58 : 1.0
    const a0 = (k * 2.399963) % (PI * 2)
    const aBot = a0 - twist * 0.48
    const aTop = a0 + twist * 0.52
    const rb = botR * ringLayer * (0.86 + 0.22 * Math.sin(k * 3.7))
    const rw = waistR * ringLayer * (0.88 + 0.16 * Math.cos(k * 2.9))
    const rt = topR * ringLayer * (0.88 + 0.2 * Math.sin(k * 5.1))
    const p0 = V(Math.cos(aBot) * rb, yBot, Math.sin(aBot) * rb)
    const pm = V(Math.cos(a0) * rw, waistY, Math.sin(a0) * rw)
    const p1 = V(Math.cos(aTop) * rt, yTop * 0.81, Math.sin(aTop) * rt)
    const curve = new T.CatmullRomCurve3([p0, pm, p1, V(0, 0.655, 0)])
    const rad = 0.0085 + 0.0022 * Math.sin(k * 4.3)
    const sGeo = new T.TubeGeometry(curve, 18, rad, 8, false)
    obj(g, sGeo, greens[k % greens.length])
    // Fresh-cut pale pith end cap visible when inspecting from underneath (-68 deg)
    const tip = cyl(g, '#b8cf8a', p0.x, yBot + 0.002, p0.z, rad * 0.92, 0.006, rad * 0.92, 7)
    tip.rotation.set(0, 0, 0)
  }
}

// Sculpted 3D silk ribbon bow with arched ribbon loops & flowing S-curved tails
function silkRibbonBow(
  g: T.Group,
  waistY: number,
  waistR: number,
  ribbonHex: number,
  sheenHex: number,
  withRaffia = false,
) {
  const ribbonMat = new T.MeshPhysicalMaterial({
    color: ribbonHex,
    map: ribbonWeave(),
    bumpMap: ribbonWeave(),
    bumpScale: 0.004,
    roughness: 0.34,
    metalness: 0.04,
    sheen: 0.92,
    sheenRoughness: 0.28,
    sheenColor: sheenHex,
    clearcoat: 0.18,
    side: T.DoubleSide,
  })

  // Multi-wrap gathered satin waist collar
  for (let w = 0; w < 3; w++) {
    const bandGeo = new T.TorusGeometry(waistR + 0.008 + (w === 1 ? 0.005 : 0), 0.017, 10, 40)
    bandGeo.scale(1, 1, 1.45)
    const band = obj(g, bandGeo, ribbonMat, 0, waistY + (w - 1) * 0.026, 0)
    band.rotation.x = PI / 2 + (w - 1) * 0.04
  }

  // Optional natural raffia twine accents
  if (withRaffia) {
    for (let w = 0; w < 4; w++) {
      const rBand = ring(
        g,
        w % 2 ? '#d9be8b' : '#c8a872',
        0,
        waistY + (w - 1.5) * 0.022,
        0,
        waistR + 0.016,
        0.0065,
      )
      rBand.rotation.x = PI / 2 + (w - 1.5) * 0.06
    }
  }

  // Sculpted 4-loop silk bow (2 upper + 2 lower plush arched ribbon loops)
  const knotZ = waistR + 0.022
  const knotGeo = new T.SphereGeometry(0.04, 32, 16)
  knotGeo.scale(1.15, 0.95, 0.78)
  obj(g, knotGeo, ribbonMat, 0, waistY, knotZ)
  const pin = group(g, 0, waistY, knotZ + 0.036)
  ring(pin, brass, 0, 0, 0, 0.031, 0.004).rotation.x = 0
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8
    orb(pin, brass, 0.02 * Math.sin(a), 0.02 * Math.cos(a), 0, 0.006, 0.011, 0.005).rotation.z = -a
  }
  orb(pin, '~#fff1cb', 0, 0, 0.006, 0.012)

  for (const side of [-1, 1]) {
    for (const tier of [0, 1]) {
      const lGeo = new T.PlaneGeometry(1, 1, 36, 10)
      const p = lGeo.attributes.position
      const loopLen = (tier === 0 ? 0.204 : 0.154) * (1 + side * 0.035)
      const loopH = tier === 0 ? 0.06 : 0.047
      const loopW = tier === 0 ? 0.09 : 0.064
      const tiltY = tier === 0 ? 0.24 : -0.22
      const yawOut = tier === 0 ? 0.22 : 0.34
      for (let j = 0; j < p.count; j++) {
        const s = p.getX(j) + 0.5 // 0..1 around loop
        const v = p.getY(j) * 2 // -1..1 ribbon width
        const theta = s * PI * 2
        const pinch = 0.22 + 0.78 * Math.sin(s * PI)
        const lx = side * (0.015 + loopLen * Math.sin(theta * 0.5))
        const ly = Math.sin(theta) * loopH * pinch + (tiltY + 0.049 * side) * (lx * side)
        const lz =
          knotZ + 0.012 + Math.sin(s * PI) * 0.055 * (1 - tier * 0.2) + Math.abs(lx) * yawOut * 0.25
        const bw = v * loopW * 0.5 * pinch
        const roll = 0.16 + 0.54 * Math.sin(s * PI) + 0.27 * Math.sin(theta)
        p.setXYZ(
          j,
          lx + side * bw * 0.32 * Math.sin(theta),
          ly + bw * Math.cos(roll),
          lz + bw * Math.sin(roll) + 0.017 * Math.sin(theta) - 0.012 * v * v * pinch,
        )
      }
      lGeo.computeVertexNormals()
      obj(g, lGeo, ribbonMat, 0, waistY, 0)
    }

    // Long flowing S-curved silk ribbon tail with V-notched swallowtail end
    const tGeo = new T.PlaneGeometry(1, 1, 12, 32)
    const tp = tGeo.attributes.position
    const tailLen = waistY - (side === 1 ? 0.072 : 0.043)
    for (let j = 0; j < tp.count; j++) {
      const u = tp.getX(j) * 2 // -1..1 across ribbon width
      const f = 0.5 - tp.getY(j) // 0 at knot -> 1 at bottom tip
      const w = (0.022 + 0.023 * f) * u
      const notch = f > 0.86 ? (1 - Math.abs(u)) * 0.026 * ((f - 0.86) / 0.14) : 0
      const fx =
        side * (0.018 + 0.15 * f + 0.023 * Math.sin(f * PI * 1.9 + side * 0.4)) +
        w * Math.cos(0.95 * Math.sin(f * 7))
      const fy = waistY - 0.012 - f * tailLen + notch
      const fz =
        knotZ +
        0.018 +
        0.068 * Math.pow(f, 0.85) +
        0.022 * Math.cos(f * PI * 2.1) +
        w * Math.sin(0.95 * Math.sin(f * 7)) +
        0.009 * u * u
      tp.setXYZ(j, fx, fy, fz)
      tGeo.attributes.uv.setXY(j, f, 0.5 + u * 0.5)
    }
    tGeo.computeVertexNormals()
    obj(g, tGeo, ribbonMat)
  }
}

// Only the stems change during editing. Share immutable container geometry and
// materials between the counter, shelf, customer's hands and outdoor table.
const containers3D = new Map<number, T.Group>()
export function vase(p: T.Group, i: number) {
  if (!containers3D.has(i)) containers3D.set(i, buildVase(i))
  const g = containers3D.get(i)!.clone()
  p.add(g)
  return g
}
function buildVase(i: number) {
  const g = new T.Group()
  if (i < 3) {
    const profile = [
      [
        [0, 0],
        [0.203, 0],
        [0.211, 0.057],
        [0.25, 0.106],
        [0.296, 0.223],
        [0.3, 0.316],
        [0.275, 0.426],
        [0.18, 0.554],
        [0.162, 0.622],
        [0.18, 0.67],
        [0.18, 0.69],
        [0.15, 0.69],
        [0.14, 0.653],
        [0.14, 0.58],
      ],
      [
        [0, 0],
        [0.18, 0],
        [0.17, 0.07],
        [0.25, 0.26],
        [0.266, 0.381],
        [0.19, 0.51],
        [0.153, 0.558],
        [0.175, 0.683],
        [0.152, 0.69],
        [0.126, 0.598],
      ],
      [
        [0, 0],
        [0.182, 0],
        [0.28, 0.13],
        [0.303, 0.33],
        [0.267, 0.48],
        [0.205, 0.616],
        [0.23, 0.69],
        [0.197, 0.69],
        [0.18, 0.61],
      ],
    ][i]
    porcelain(g, i, profile)
    cyl(g, '~#193e40', 0, 0.608, 0, [0.151, 0.137, 0.19][i], 0.013)
    const accent = [brass, '~#284e95', '#ffcd87'][i]
    for (const [r, y] of [
      [[0.205, 0.173, 0.195][i], 0.021],
      [[0.216, 0.173, 0.229][i], 0.062],
      [[0.18, 0.174, 0.23][i], 0.681],
    ])
      ring(g, accent, 0, y, 0, r, 0.005)
    const foot = [0.207, 0.18, 0.192][i]
    cyl(g, ['~#173d40', '~#e0e7e3', '#753d2a'][i], 0, 0.014, 0, foot, 0.028, foot - 0.005, 80)
    ring(g, accent, 0, 0.029, 0, foot, 0.007)
    ring(g, accent, 0, 0.692, 0, [0.169, 0.163, 0.213][i], 0.006)
  } else if (i <= 5) {
    // 3: Giấy dó (Hanji), 4: Kraft, 5: Lụa hồng — Luxury Multi-Sheet Korean Florist Bouquet Wrap
    const palettes = [
      { tissue: 0xfffaf0, ribbon: 0x9c243a, sheen: 0xffd5de },
      { tissue: 0xfbf0da, ribbon: 0x794531, sheen: 0xe6bfa0 },
      { tissue: 0xfff0f3, ribbon: 0xb02a4e, sheen: 0xffd6e2 },
    ][i - 3]

    const stock = wrappingStock(i)
    const outerMat = new T.MeshPhysicalMaterial({
      map: stock,
      bumpMap: stock,
      bumpScale: i === 5 ? 0.003 : 0.009,
      roughness: i === 5 ? 0.34 : 0.79,
      sheen: 0.72,
      sheenRoughness: 0.55,
      sheenColor: 0xfff2e0,
      side: T.DoubleSide,
    })
    const accentMat = outerMat.clone()
    accentMat.color.setHex(i === 5 ? 0xf8b7c6 : 0xeed7bc)
    const tissueMat = new T.MeshPhysicalMaterial({
      color: palettes.tissue,
      roughness: 0.82,
      sheen: 0.88,
      sheenColor: 0xffffff,
      transparent: true,
      opacity: 0.76,
      side: T.DoubleSide,
      depthWrite: false,
    })

    // 4 soft translucent inner tissue paper liners peeking delicately out the top flare
    for (let k = 0; k < 4; k++) {
      const yaw = (k * PI * 2) / 4 + 0.35
      const tGeo = wrapSheetGeo(
        PI * 0.78,
        0.16,
        0.27,
        0.84 + (k % 2) * 0.08,
        0.106,
        0.079,
        0.365 + (k % 2) * 0.03,
        4.5,
        0.022,
        k % 2 ? 0.25 : -0.25,
        k * 1.9,
      )
      const tm = obj(g, tGeo, tissueMat)
      tm.rotation.y = yaw
    }

    // 5 overlapping angled/pleated sculpted 3D Korean florist outer paper sheets
    // Taller back/side sheets frame the bouquet; lower front sheets let blooms spill over
    const sheetSpecs = [
      { yaw: PI, h: 1.0, rTop: 0.54, skew: 0.0, mat: outerMat },
      { yaw: PI - 1.12, h: 0.95, rTop: 0.52, skew: 0.32, mat: accentMat },
      { yaw: PI + 1.12, h: 0.94, rTop: 0.52, skew: -0.32, mat: accentMat },
      { yaw: 0.68, h: 0.79, rTop: 0.46, skew: -0.28, mat: outerMat },
      { yaw: -0.68, h: 0.78, rTop: 0.46, skew: 0.28, mat: outerMat },
    ]
    sheetSpecs.forEach((sp, idx) => {
      const sGeo = wrapSheetGeo(
        PI * 0.76,
        0.075 + (idx % 2) * 0.015,
        0.27,
        sp.h,
        0.175 + idx * 0.005,
        0.128 + idx * 0.004,
        sp.rTop,
        3.2 + (idx % 2) * 0.8,
        0.026,
        sp.skew,
        idx * 1.47,
      )
      const sm = obj(g, sGeo, sp.mat)
      sm.rotation.y = sp.yaw
    })

    // Exposed spiral green stem tips peeking cleanly out the bottom (y = 0.015..0.28)
    spiralStemBundle(g, 14, 0.004, 0.55, 0.26, 0.088, 0.135, 0.084)
    // Lush 4-loop flowing silk ribbon bow with swaying tails
    silkRibbonBow(g, 0.27, 0.148, palettes.ribbon, palettes.sheen, false)
  } else if (i === 6) {
    // 6: Bóng kính sương — Frosted Translucent Cellophane Luxury Wrap
    const celloMat = new T.MeshPhysicalMaterial({
      color: 0xf4f9ff,
      roughness: 0.14,
      metalness: 0.02,
      ior: 1.48,
      reflectivity: 0.92,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      sheen: 0.9,
      sheenColor: 0xffffff,
      transparent: true,
      opacity: 0.22,
      side: T.DoubleSide,
      depthWrite: false,
    })
    const frostLinerMat = new T.MeshPhysicalMaterial({
      color: 0xfffcf6,
      roughness: 0.66,
      sheen: 0.9,
      sheenColor: 0xffffff,
      transparent: true,
      opacity: 0.38,
      side: T.DoubleSide,
      depthWrite: false,
    })

    // Visible green spiral stems running through the translucent frosted cellophane cone
    spiralStemBundle(g, 16, 0.015, 0.56, 0.28, 0.095, 0.16, 0.145)

    // Soft inner white tissue collar
    for (let k = 0; k < 4; k++) {
      const lGeo = wrapSheetGeo(
        PI * 0.72,
        0.18,
        0.28,
        0.78 + (k % 2) * 0.07,
        0.14,
        0.118,
        0.44,
        4.0,
        0.02,
        k % 2 ? 0.2 : -0.2,
        k * 2.1,
      )
      const lm = obj(g, lGeo, frostLinerMat)
      lm.rotation.y = (k * PI * 2) / 4 + 0.4
    }

    // 6 overlapping crisp frosted cellophane sheets catching specular fold highlights
    for (let k = 0; k < 6; k++) {
      const yaw = (k * PI * 2) / 6 + 0.18
      const isBack = Math.cos(yaw) < -0.15
      const cGeo = wrapSheetGeo(
        PI * 0.72,
        0.06 + (k % 2) * 0.012,
        0.28,
        isBack ? 1.02 : 0.84,
        0.195 + (k % 3) * 0.008,
        0.132 + k * 0.003,
        isBack ? 0.58 : 0.5,
        3.6,
        0.032,
        k % 2 ? 0.3 : -0.3,
        k * 1.65,
      )
      const cm = obj(g, cGeo, celloMat)
      cm.rotation.y = yaw
      const rim = cGeo.attributes.position
      const line = Array.from({ length: 49 }, (_, j) => V().fromBufferAttribute(rim, j))
      const trim = obj(
        g,
        new T.TubeGeometry(new T.CatmullRomCurve3(line), 48, 0.0026, 5),
        '~#fff3d3',
      )
      trim.rotation.y = yaw
    }

    // Champagne-ivory silk + raffia twin tie & flowing bow
    silkRibbonBow(g, 0.28, 0.146, 0xe8d5ba, 0xfff8ec, true)
  } else {
    // 7: Bó cành xoắn — Pure Spiral Hand-Tied Bouquet (no paper wrap!)
    spiralStemBundle(g, 22, 0.004, 0.66, 0.34, 0.105, 0.193, 0.074)
    // Natural raffia twine + sage-cream satin ribbon collar at waist (y ~ 0.34)
    silkRibbonBow(g, 0.34, 0.118, 0x7b967c, 0xeef7eb, true)
  }
  return g
}

function pot(p: T.Group, x: number, y: number, z: number, id: string, scale = 1, color = green) {
  let g = group(p, x, y, z)
  g.scale.setScalar(scale)
  const glaze = color === '~#fff2cc' ? 1 : color.startsWith('~') ? 0 : 2
  porcelain(
    g,
    glaze,
    [
      [0, 0],
      [0.24, 0.006],
      [0.258, 0.021],
      [0.269, 0.056],
      [0.285, 0.104],
      [0.317, 0.31],
      [0.332, 0.446],
      [0.354, 0.463],
      [0.354, 0.506],
      [0.345, 0.528],
      [0.319, 0.528],
      [0.315, 0.468],
    ],
    0.533,
  )
  ring(g, brass, 0, 0.451, 0, 0.338, 0.004)
  ring(g, brass, 0, 0.511, 0, 0.343, 0.016)
  ring(g, brass, 0, 0.047, 0, 0.27, 0.013)
  cyl(g, '#543528', 0, 0.479, 0, 0.319, 0.023, 0.31, 56)
  bush(
    group(g, 0, 0.463),
    id,
    ['rose', 'pink', 'sun', 'daisy'].includes(id) ? 5 : 8,
    0.249,
    0.691,
    1,
  )
  return g
}

const DEG = PI / 180
const CX = rotunda.cx
const CZ = rotunda.cz
const WALL_R = (rotunda.innerR + rotunda.outerR) * 0.5 // 4.75
const WALL_H = 3.62

function polar(r: number, theta: number): [number, number] {
  return [CX + r * Math.sin(theta), CZ + r * Math.cos(theta)]
}

function curtainArc(p: T.Group, theta: number, dir: number) {
  const [x, z] = polar(rotunda.innerR - 0.14, theta)
  const holder = group(p, x, 0, z)
  holder.rotation.y = theta + PI // local +Z faces inward toward rotunda center
  const g = new T.PlaneGeometry(1, 1, 36, 18),
    v = g.attributes.position
  for (let j = 0; j < v.count; j++) {
    const u = v.getX(j) + 0.5,
      t = v.getY(j) + 0.5
    const w = 0.36 + 0.52 * t ** 3 + 0.12 * Math.cos(t * 6)
    v.setXYZ(
      j,
      dir * u * w,
      1.12 + t * 2.24 + 0.052 * Math.sin(u * 13) * (1 - t),
      0.08 + 0.078 * Math.sin(29 * u + t * 2) + 0.09 * t * (1 - t),
    )
  }
  g.computeVertexNormals()
  obj(
    holder,
    g,
    new T.MeshPhysicalMaterial({
      color: 0xf4ead6,
      sheen: 1,
      sheenColor: 0xffe6b5,
      side: T.DoubleSide,
    }),
  )
  box(holder, brass, dir * 0.16, 1.84, 0.21, 0.36, 0.052, 0.024, true)
  bar(holder, brass, V(0, 1.84, -0.02), V(0, 1.84, 0.2), 0.014)
}

const glassMat = new T.MeshPhysicalMaterial({
  color: 0xfff3dc,
  roughness: 0.12,
  reflectivity: 0.85,
  clearcoat: 0.8,
  transparent: true,
  opacity: 0.2,
  side: T.DoubleSide,
  depthWrite: false,
})

function chimneySmoke(p: T.Group, x: number, y: number, z: number) {
  const smokeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { time: wind },
    vertexShader: `uniform float time; varying vec2 coord;
      void main() {
        coord = uv;
        vec3 q = position;
        float h = uv.y;
        q.x += (0.28 * h + 0.14 * h * h) * sin(h * 4.5 - time * 0.95) + 0.22 * h * h;
        q.z += 0.16 * h * cos(h * 3.7 - time * 0.78);
        q.xz *= 0.65 + h * 1.45;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
      }`,
    fragmentShader: `varying vec2 coord;
      void main() {
        float fx = sin(coord.x * 3.14159);
        float fy = sin(coord.y * 3.14159) * (1.0 - 0.35 * coord.y);
        float wisp = 0.75 + 0.25 * sin(coord.y * 14.0 + coord.x * 7.0);
        gl_FragColor = vec4(0.97, 0.95, 0.9, 0.14 * fx * fx * fy * wisp);
      }`,
  })
  const g = group(p, x, y, z)
  for (let i = 0; i < 3; i++) {
    const plume = new T.Mesh(new T.PlaneGeometry(0.68, 2.8, 6, 20), smokeMat)
    plume.rotation.y = (i * PI) / 3
    plume.position.set(0.06 * i, 1.25 + 0.18 * i, 0)
    g.add(plume)
  }
}

function stonePlinthSegment(p: T.Group, thetaCenter: number, arcSpan: number, h = 0.72) {
  const chord = 2 * WALL_R * Math.sin(arcSpan * 0.5)
  const rMid = WALL_R * Math.cos(arcSpan * 0.5)
  const [x, z] = polar(rMid, thetaCenter)
  const g = group(p, x, 0, z)
  g.rotation.y = thetaCenter // local +Z points outward

  // Core dressed stone plinth
  box(g, stoneMid, 0, h * 0.45, 0, chord + 0.08, h + 0.12, 0.24)
  // Protruding exterior stone water-table coping ledge
  box(g, stoneLight, 0, h + 0.03, 0.05, chord + 0.12, 0.08, 0.34, true)

  // Interior paneled oak wainscoting
  const span = Math.max(0.32, chord - 0.18)
  const count = Math.max(1, Math.round(span / 0.58))
  box(g, dark, 0, 0.347, -0.14, span, 0.694, 0.038)
  for (let i = 0; i < count; i++) {
    const w = span / count
    const px = -span * 0.5 + (i + 0.5) * w
    box(g, walnut, px, 0.36, -0.165, Math.max(0.08, w - 0.02), 0.5, 0.024, true)
    box(g, i % 2 ? walnut : oak, px, 0.36, -0.182, Math.max(0.06, w - 0.085), 0.39, 0.018, true)
  }
  box(g, dark, 0, 0.065, -0.175, span + 0.04, 0.12, 0.055, true)
  box(g, walnut, 0, 0.72, -0.175, span + 0.04, 0.08, 0.062, true)

  // Staggered exterior ashlar blocks
  const rows = 3
  const rowH = h / rows
  for (let r = 0; r < rows; r++) {
    let cursor = -chord * 0.5 + (r % 2 ? 0.1 : 0)
    while (cursor < chord * 0.5 - 0.1) {
      const bw = Math.min(R(0.32, 0.54), chord * 0.5 - cursor)
      if (bw < 0.12) break
      const col = R() < 0.16 ? moss : pick([stoneLight, stoneMid, stoneDark])
      box(
        g,
        col,
        cursor + bw * 0.5,
        r * rowH + rowH * 0.5,
        0.13 + R(0, 0.022),
        bw - 0.024,
        rowH - 0.022,
        0.07,
        true,
      )
      cursor += bw
    }
  }
}

function cottageWindow(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  w: number,
  h: number,
  flowerId: string,
  withShutters = true,
) {
  const g = group(p, x, y, z)
  g.rotation.y = rotY
  // Deep timber frame
  for (const s of [-1, 1]) {
    box(g, dark, s * (w * 0.5 + 0.044), 0, 0, 0.115, h + 0.18, 0.26, true)
    box(g, dark, 0, s * (h * 0.5 + 0.046), 0, w + 0.221, 0.114, 0.26, true)
  }
  // Projecting dressed stone sill & timber lintel overhang
  box(g, stoneLight, 0, -h * 0.5 - 0.09, 0.08, w + 0.32, 0.11, 0.36, true)
  box(g, dark, 0, h * 0.5 + 0.1, 0.06, w + 0.34, 0.13, 0.32, true)
  // Mullions (cross + subtle leaded bars)
  box(g, oak, 0, 0, 0, 0.06, h, 0.1)
  box(g, oak, 0, 0.08, 0, w, 0.055, 0.1)
  for (const sx of [-1, 1]) box(g, oak, sx * w * 0.25, 0, 0, 0.028, h, 0.05)
  // Soft translucent pane
  const pane = new T.Mesh(new T.PlaneGeometry(w - 0.04, h - 0.04), glassMat)
  g.add(pane)

  // Hinged sage-green timber shutters swung open on exterior (+z local)
  if (withShutters) {
    const sw = w * 0.42
    for (const s of [-1, 1]) {
      const sh = group(g, s * (w * 0.5 + 0.07), 0, 0.165)
      sh.rotation.y = s * -0.26
      box(sh, shutterGreen, s * (sw * 0.5), 0, 0, sw, h + 0.02, 0.055, true)
      for (const py of [-h * 0.28, h * 0.28])
        box(sh, '#3c5645', s * (sw * 0.5), py, 0.02, sw - 0.12, h * 0.34, 0.03)
      box(sh, dark, s * (sw * 0.5), 0, 0.025, sw - 0.04, 0.06, 0.025)
      for (const hy of [-h * 0.34, h * 0.34])
        box(sh, iron, s * (sw * 0.32), hy, 0.036, sw * 0.62, 0.035, 0.015)
    }
  }

  // Exterior wooden window flower box with lush blooms
  const boxY = -h * 0.5 - 0.26
  const bw = w + 0.16
  box(g, walnut, 0, boxY, 0.24, bw, 0.22, 0.24, true)
  box(g, dark, 0, boxY + 0.1, 0.24, bw + 0.04, 0.035, 0.27, true)
  box(g, '#543528', 0, boxY + 0.09, 0.24, bw - 0.06, 0.03, 0.18)
  for (const s of [-1, 1]) {
    bar(g, dark, V(s * (bw * 0.34), boxY - 0.1, 0.28), V(s * (bw * 0.34), boxY - 0.32, 0.08), 0.032)
  }
  const nBush = w > 1 ? 2 : 1
  for (let i = 0; i < nBush; i++) {
    const bx = nBush === 1 ? 0 : (i === 0 ? -0.28 : 0.28) * w
    const planter = group(g, bx, boxY + 0.12, 0.272)
    planter.scale.set(0.855, 0.918, 0.54)
    bush(planter, flowerId, 4, 0.221, 0.494, 1)
  }
}

function buildRadialFloorAndMosaic(p: T.Group) {
  // Outer dressed limestone foundation collar seated well below floor top (zero Z-fighting)
  const collar = cyl(
    p,
    stoneMid,
    CX,
    -0.058,
    CZ,
    rotunda.outerR + 0.24,
    0.065,
    rotunda.outerR + 0.28,
    48,
  )
  collar.castShadow = false

  // Single clean non-overlapping circular oak floor slab (top flush at y = 0.000)
  const floorGeo = new T.CylinderGeometry(rotunda.outerR - 0.01, rotunda.outerR - 0.01, 0.14, 48)
  const fPos = floorGeo.attributes.position
  const fUv = floorGeo.attributes.uv
  for (let i = 0; i < fPos.count; i++) {
    if (Math.abs(fPos.getY(i)) > 0.06) {
      // Crisp planar wood grain UVs across the circular oak floor
      fUv.setXY(i, fPos.getX(i) * 0.34 + 0.5, fPos.getZ(i) * 0.48 + 0.5)
    }
  }
  const floorMesh = obj(p, floorGeo, oak, CX, -0.07, CZ)
  floorMesh.receiveShadow = true
  floorMesh.castShadow = false

  // Thin raised non-overlapping radial walnut seam strips (strictly above y = 0, never intersecting each other)
  const spokeCount = 12
  const rStart = 0.42
  const rEnd = 4.38
  const spokeLen = rEnd - rStart
  const rMid = (rStart + rEnd) * 0.5
  for (let i = 0; i < spokeCount; i++) {
    const a = (i * TAU) / spokeCount
    const seam = box(
      p,
      walnut,
      CX + Math.sin(a) * rMid,
      0.0025,
      CZ + Math.cos(a) * rMid,
      0.018,
      0.004,
      spokeLen,
    )
    seam.rotation.y = a
    seam.castShadow = false
  }
  // Concentric brass & dark-oak perimeter floor inlay rings
  ring(p, brass, CX, 0.006, CZ, 4.38, 0.011)
  ring(p, dark, CX, 0.005, CZ, 4.46, 0.026)

  // Central Floral Compass Stone Mosaic Medallion in the foyer (between counter & Spatial Portal)
  // Each layer has distinct vertical elevation for zero coplanar Z-fighting
  const mz = 5.45
  cyl(p, stoneLight, CX, 0.007, mz, 1.32, 0.012, 1.34, 48).castShadow = false
  ring(p, stoneDark, CX, 0.015, mz, 1.18, 0.02)
  cyl(p, 's#dfd4be', CX, 0.014, mz, 1.08, 0.01, 1.08, 40).castShadow = false
  ring(p, brass, CX, 0.02, mz, 1.09, 0.01)

  // 8-pointed botanical floral compass star in sage-stone & terracotta-ochre
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8
    const isCardinal = i % 2 === 0
    const len = isCardinal ? 0.78 : 0.56
    const wid = isCardinal ? 0.16 : 0.12
    const petal = box(
      p,
      isCardinal ? 's#6c8369' : 's#b8845a',
      CX + Math.sin(a) * (len * 0.52),
      0.021,
      mz + Math.cos(a) * (len * 0.52),
      wid,
      0.006,
      len,
      true,
    )
    petal.rotation.y = a
    petal.castShadow = false
    // Thin brass compass ray
    const ray = box(
      p,
      brass,
      CX + Math.sin(a) * 0.52,
      0.026,
      mz + Math.cos(a) * 0.52,
      0.018,
      0.004,
      0.92,
    )
    ray.rotation.y = a
    ray.castShadow = false
  }
  // Central brass floral boss
  cyl(p, stoneDark, CX, 0.022, mz, 0.28, 0.012, 0.28, 24).castShadow = false
  cyl(p, brass, CX, 0.029, mz, 0.19, 0.009, 0.19, 24).castShadow = false
  ring(p, brass, CX, 0.032, mz, 0.29, 0.008)
}

function buildWallPanelSegment(
  p: T.Group,
  thetaCenter: number,
  arcSpan: number,
  kind: 'solid' | 'window',
  flowerId = 'rose',
  warm = false,
) {
  stonePlinthSegment(p, thetaCenter, arcSpan, 0.72)

  const chord = 2 * WALL_R * Math.sin(arcSpan * 0.5)
  const rMid = WALL_R * Math.cos(arcSpan * 0.5)
  const [x, z] = polar(rMid, thetaCenter)
  const g = group(p, x, 0, z)
  g.rotation.y = thetaCenter // local +Z faces outward
  const wallMat = warm ? plasterWarm : plaster

  // Horizontal timber rails at plinth top (0.72) & wall plate (3.58)
  box(g, walnut, 0, 0.72, 0, chord + 0.08, 0.13, 0.25, true)
  box(g, dark, 0, WALL_H - 0.04, 0, chord + 0.14, 0.2, 0.28, true)

  if (kind === 'solid') {
    box(g, wallMat, 0, 2.16, 0, chord + 0.04, 2.86, 0.18)
    // Half-timbered center stud & diagonal knee braces
    box(g, dark, 0, 2.16, 0, 0.14, 2.84, 0.22, true)
    box(g, walnut, 0, 2.16, 0, chord, 0.11, 0.21, true)
    for (const s of [-1, 1]) {
      bar(g, dark, V(s * (chord * 0.45), 2.84, 0), V(s * (chord * 0.08), 3.5, 0), 0.056)
      bar(g, dark, V(s * (chord * 0.45), 1.48, 0), V(s * (chord * 0.08), 0.78, 0), 0.052)
    }
  } else {
    const ww = Math.min(1.22, chord * 0.54)
    const wh = 1.32
    const wy = 2.02
    const sideW = Math.max(0.24, (chord - ww) * 0.5 + 0.02)
    // Lime plaster around the window opening
    box(g, wallMat, 0, (0.72 + (wy - wh * 0.5)) * 0.5, 0, ww + 0.06, wy - wh * 0.5 - 0.72, 0.18)
    box(
      g,
      wallMat,
      0,
      (WALL_H + (wy + wh * 0.5)) * 0.5,
      0,
      ww + 0.06,
      WALL_H - (wy + wh * 0.5),
      0.18,
    )
    for (const s of [-1, 1]) {
      box(g, wallMat, s * (ww * 0.5 + sideW * 0.5), 2.16, 0, sideW, 2.86, 0.18)
      bar(g, dark, V(s * (chord * 0.47), 2.92, 0), V(s * (ww * 0.5 + 0.08), 3.52, 0), 0.05)
    }
    cottageWindow(g, 0, wy, 0, 0, ww, wh, flowerId, true)
    // Cozy interior windowsill ledge with potted bloom
    box(g, walnut, 0, wy - wh * 0.5 - 0.1, -0.22, ww + 0.22, 0.095, 0.36, true)
  }
}

function buildArchway(
  p: T.Group,
  thetaCenter: number,
  arcSpan: number,
  openW: number,
  openH: number,
  moonGate: boolean,
  withExteriorLanterns: boolean,
) {
  const chord = 2 * WALL_R * Math.sin(arcSpan * 0.5)
  const rMid = WALL_R * Math.cos(arcSpan * 0.5)
  const [x, z] = polar(rMid, thetaCenter)
  const g = group(p, x, 0, z)
  g.rotation.y = thetaCenter // local +Z faces outward

  // Wall plate & spandrel plaster above the arch
  box(g, dark, 0, WALL_H - 0.04, 0, chord + 0.16, 0.2, 0.28, true)
  const spandrelH = Math.max(0.32, WALL_H - openH - 0.08)
  box(g, plaster, 0, openH + spandrelH * 0.5, 0, chord + 0.06, spandrelH, 0.18)

  // Heavy dark oak archway jamb posts
  for (const s of [-1, 1]) {
    box(g, dark, s * (openW * 0.5 + 0.09), openH * 0.5 + 0.05, 0, 0.19, openH + 0.12, 0.28, true)
    box(g, stoneLight, s * (openW * 0.5 + 0.09), 0.22, 0, 0.24, 0.44, 0.32, true)
  }

  // Sculpted curved dark-oak arch ring (Moon-Gate or East Garden Arch)
  const archR = openW * 0.5 + 0.02
  const springY = openH - archR * (moonGate ? 0.85 : 0.55)
  const segs = 11
  for (let i = 0; i < segs; i++) {
    const t = (i + 0.5) / segs
    const a = PI * (1 - t)
    const ax = Math.cos(a) * archR
    const ay = springY + Math.sin(a) * (archR * (moonGate ? 0.88 : 0.58))
    const seg = box(g, dark, ax, ay, 0, 0.28, 0.16, 0.27, true)
    seg.rotation.z = a - PI / 2
    // Subtle decorative brass boss on the keystone
    if (i === Math.floor(segs / 2)) {
      orb(g, brass, ax, ay, 0.15, 0.045, 0.045, 0.02)
      orb(g, brass, ax, ay, -0.15, 0.045, 0.045, 0.02)
    }
  }

  // Stepped dressed limestone threshold leading cleanly into the garden
  box(g, stoneLight, 0, 0.015, 0.26, openW + 0.38, 0.055, 0.62, true)
  box(g, stoneMid, 0, -0.01, 0.72, openW + 0.62, 0.045, 0.48, true)

  if (withExteriorLanterns) {
    const lxList = moonGate || thetaCenter === 0 ? [-openW * 0.62, openW * 0.62] : [openW * 0.62]
    for (const lx of lxList) {
      box(g, walnut, lx, 3.08, 0.18, 0.14, 0.64, 0.12, true)
      box(g, iron, lx, 3.12, 0.44, 0.12, 0.07, 0.42, true)
      bar(g, brass, V(lx, 2.84, 0.22), V(lx, 3.08, 0.36), 0.018)
      lantern(g, lx, 2.42, 0.52, 3.1 - 2.42)
    }
  }
}

function buildPanoramicBayWindow(p: T.Group) {
  // Curved south-west panoramic garden bay window along theta in [170 deg, 225 deg]
  const startDeg = 170
  const endDeg = 225
  const subSegs = 5
  const stepRad = ((endDeg - startDeg) / subSegs) * DEG

  for (let i = 0; i < subSegs; i++) {
    const tCenter = startDeg * DEG + (i + 0.5) * stepRad
    stonePlinthSegment(p, tCenter, stepRad, 0.72)

    const chord = 2 * WALL_R * Math.sin(stepRad * 0.5)
    const rMid = WALL_R * Math.cos(stepRad * 0.5)
    const [x, z] = polar(rMid, tCenter)
    const g = group(p, x, 0, z)
    g.rotation.y = tCenter // local +Z faces outward toward the back garden

    // Low plaster apron below windowsill & upper plaster header above window
    box(g, plaster, 0, 0.89, 0, chord + 0.04, 0.34, 0.18)
    box(g, plaster, 0, 3.4, 0, chord + 0.04, 0.42, 0.18)
    box(g, dark, 0, WALL_H - 0.04, 0, chord + 0.12, 0.2, 0.28, true)

    // Deep curved interior oak windowsill (top at y = 1.134 so sleepingCat sits flush!)
    box(g, dark, 0, 1.074, -0.34, chord + 0.14, 0.12, 0.74, true)
    box(g, oak, 0, 1.13, -0.34, chord + 0.1, 0.016, 0.68)

    // Mullions & warm translucent glass pane
    box(g, walnut, 0, 2.74, 0, chord + 0.04, 0.075, 0.12)
    box(g, walnut, 0, 3.22, 0, chord + 0.06, 0.09, 0.16)
    box(g, oak, 0, 2.18, 0, 0.055, 2.1, 0.08)
    // Glazed transom with a pair of lozenges and brass flower centres.
    for (const side of [-1, 1]) {
      const mid = side * chord * 0.25
      box(g, dark, side * (chord * 0.5 - 0.014), 2.17, 0, 0.047, 2.12, 0.135)
      const corners = [
        V(mid, 2.77, 0),
        V(mid + 0.18, 2.98, 0),
        V(mid, 3.18, 0),
        V(mid - 0.18, 2.98, 0),
      ]
      for (let k = 0; k < 4; k++) bar(g, walnut, corners[k], corners[(k + 1) % 4], 0.014)
      orb(g, brass, mid, 2.975, 0, 0.038, 0.052, 0.021)
      bar(g, brass, V(mid, 2.81, 0), V(mid, 3.16, 0), 0.005)
    }
    box(g, dark, 0, 1.164, 0.054, chord + 0.02, 0.065, 0.185, true)
    box(g, oak, 0, 3.26, -0.014, chord + 0.052, 0.052, 0.219, true)
    const pane = new T.Mesh(new T.PlaneGeometry(chord - 0.02, 2.06), glassMat)
    pane.position.set(0, 2.18, 0)
    g.add(pane)

    // Exterior wooden window flower box brimming with blooms
    const bw = chord - 0.04
    box(g, walnut, 0, 0.92, 0.24, bw, 0.2, 0.22, true)
    box(g, '#543528', 0, 1.01, 0.24, bw - 0.06, 0.03, 0.16)
    const flowerIds = ['daisy', 'pink', 'lav', 'rose', 'tulip']
    const planter = group(g, 0, 1.03, 0.27)
    planter.scale.set(0.84, 0.9, 0.56)
    bush(planter, flowerIds[i % flowerIds.length], 4, 0.22, 0.48, 1)
  }

  // Flowing linen curtains framing both ends of the panoramic bay
  curtainArc(p, 173 * DEG, 1)
  curtainArc(p, 223 * DEG, -1)

  // Potted flowers resting on the curved windowsill flanking the sleeping cat
  const [p1x, p1z] = polar(4.28, 182 * DEG)
  pot(p, p1x, 1.134, p1z, 'lav', 0.55, '~#69847b')
  const [p2x, p2z] = polar(4.28, 219 * DEG)
  pot(p, p2x, 1.134, p2z, 'pink', 0.58, '~#a45a36')
}

function buildConicalRoofAndOculus(p: T.Group) {
  const eaveR = 5.65
  const eaveY = 3.44
  const oculusR = 1.12
  const oculusY = 6.26

  // 1. Inner dark-timber conical cathedral roof deck
  const deckH = oculusY - eaveY
  const deckGeo = new T.CylinderGeometry(oculusR, eaveR - 0.12, deckH, 24, 1, true)
  const deck = obj(
    p,
    deckGeo,
    new T.MeshStandardMaterial({ color: '#45352a', roughness: 0.85, side: T.DoubleSide }),
    CX,
    (eaveY + oculusY) * 0.5 - 0.08,
    CZ,
  )
  deck.castShadow = false

  const tiles = slateRoof(oculusR, eaveR + 0.06, deckH)
  tiles.position.set(CX, oculusY, CZ)
  tiles.castShadow = tiles.receiveShadow = true
  p.add(tiles)

  // Timber soffit and exposed rafter tails below the drip edge.
  for (let j = 0; j < 96; j++) {
    const a = (j * TAU) / 96
    const [x, z] = polar(5.18, a)
    const tail = box(p, j % 4 === 0 ? oak : walnut, x, 3.49, z, 0.088, 0.134, 0.86, true)
    tail.rotation.order = 'YXZ'
    tail.rotation.set(0.28, a, 0)
    const [tx, tz] = polar(5.56, a)
    box(p, dark, tx, 3.34, tz, 0.132, 0.082, 0.136, true).rotation.y = a
  }

  // Circular eave fascia ring & carved outer drip moulding
  ring(p, dark, CX, eaveY - 0.06, CZ, eaveR - 0.04, 0.085)
  ring(p, walnut, CX, eaveY + 0.04, CZ, eaveR + 0.02, 0.045)

  // 3. 12 Exposed Radial Oak Roof Trusses, Exterior Ridge Ribs & Overhanging Eave Rafters
  for (let k = 0; k < 12; k++) {
    const theta = (k * 30 + 15) * DEG
    const sinT = Math.sin(theta)
    const cosT = Math.cos(theta)

    // Exterior ridge hip rib along the conical roof
    bar(
      p,
      dark,
      V(CX + oculusR * sinT, oculusY + 0.106, CZ + oculusR * cosT),
      V(CX + (eaveR + 0.08) * sinT, eaveY + 0.073, CZ + (eaveR + 0.08) * cosT),
      0.045,
    )

    // Exposed interior cathedral principal rafter
    bar(
      p,
      dark,
      V(CX + (oculusR - 0.02) * sinT, oculusY - 0.14, CZ + (oculusR - 0.02) * cosT),
      V(CX + 4.62 * sinT, 3.56, CZ + 4.62 * cosT),
      0.085,
    )

    // Angled knee brace & timber corbel at each wall post
    bar(
      p,
      walnut,
      V(CX + 4.54 * sinT, 3.04, CZ + 4.54 * cosT),
      V(CX + 3.88 * sinT, 3.74, CZ + 3.88 * cosT),
      0.062,
    )
    const [cx, cz] = polar(4.56, theta)
    const corbel = box(p, dark, cx, 3.16, cz, 0.15, 0.58, 0.22, true)
    corbel.rotation.y = theta

    // Upper radial strut connecting rafter into circular tension ring
    bar(
      p,
      walnut,
      V(CX + 2.85 * sinT, 4.92, CZ + 2.85 * cosT),
      V(CX + (oculusR + 0.02) * sinT, 5.55, CZ + (oculusR + 0.02) * cosT),
      0.052,
    )

    // Creeping exterior ivy draping gracefully around the circular eaves (skip over chimney & portal center)
    if (k !== 0 && k !== 8) {
      const [ix, iz] = polar(eaveR - 0.08, theta)
      ivy(p, ix, eaveY - 0.05, iz, R(0.65, 1.28), 4, theta, 0.16)
    }
  }

  // Interior circular oak tension rings supporting the skylight drum
  ring(p, dark, CX, oculusY - 0.12, CZ, oculusR, 0.11)
  ring(p, walnut, CX, 5.55, CZ, oculusR + 0.04, 0.075)
  ring(p, brass, CX, oculusY - 0.2, CZ, oculusR - 0.04, 0.022)

  // 4. Open Circular Stained-Glass / Crystal Ocular Skylight at Apex (r = 1.08m, y = 6.26)
  obj(
    p,
    new T.CylinderGeometry(oculusR + 0.14, oculusR + 0.2, 0.51, 48, 1, true),
    dark,
    CX,
    oculusY + 0.025,
    CZ,
  )
  ring(p, brass, CX, oculusY + 0.29, CZ, oculusR + 0.1, 0.04)

  // Translucent sunlit crystal skylight dome
  const oculusGlassMat = new T.MeshPhysicalMaterial({
    color: 0xfff5d8,
    emissive: 0xffdf99,
    emissiveIntensity: 0.38,
    roughness: 0.14,
    metalness: 0.05,
    reflectivity: 0.9,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.44,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const domeGeo = new T.SphereGeometry(oculusR + 0.02, 24, 12, 0, TAU, 0, PI * 0.36)
  const dome = new T.Mesh(domeGeo, oculusGlassMat)
  dome.position.set(CX, oculusY - 0.12, CZ)
  dome.castShadow = false
  p.add(dome)

  // Radial brass leaded tracery ribs & finial atop the skylight
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    bar(
      p,
      brass,
      V(CX + Math.sin(a) * oculusR, oculusY + 0.26, CZ + Math.cos(a) * oculusR),
      V(CX, oculusY + 0.88, CZ),
      0.018,
    )
  }
  ring(p, brass, CX, oculusY + 0.56, CZ, oculusR * 0.54, 0.018)
  cyl(p, dark, CX, oculusY + 1.06, CZ, 0.04, 0.42, 0.065, 10)
  orb(p, brass, CX, oculusY + 1.32, CZ, 0.075)

  // Soft spill under the skylight, fading with the sun.
  const beamMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { time: wind, phase: seasonLight },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float time,phase;
      varying vec2 vUv;
      void main() {
        float fadeY = smoothstep(0.0, 0.38, vUv.y) * (1.-smoothstep(.72,1.,vUv.y));
        float streak = 0.65 + 0.35 * sin(vUv.x * 37.699 + time * 0.22);
        gl_FragColor = vec4(1.0, 0.9, 0.64, (phase==2.?.003:.026) * fadeY * streak);
      }
    `,
  })
  const beam = new T.Mesh(new T.CylinderGeometry(oculusR * 0.82, 2.35, 5.2, 24, 1, true), beamMat)
  beam.position.set(CX, 3.62, CZ)
  beam.castShadow = false
  p.add(beam)

  // 5. Circular Hanging Dried Herb & Flower Ring suspended below the skylight
  const ringR = 2.02
  const ringY = 3.55
  ring(p, iron, CX, ringY, CZ, ringR, 0.024)
  ring(p, brass, CX, ringY + 0.03, CZ, ringR - 0.04, 0.012)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.26
    bar(
      p,
      iron,
      V(CX + ringR * Math.sin(a), ringY + 0.02, CZ + ringR * Math.cos(a)),
      V(CX + (oculusR + 0.12) * Math.sin(a), 5.55, CZ + (oculusR + 0.12) * Math.cos(a)),
      0.008,
    )
  }
  const herbColors = [
    '#b48aca',
    '#e2c575',
    '#c67475',
    '#9c8dbe',
    '#d8a679',
    '#88b48a',
    '#e0989a',
    '#b69bd0',
  ]
  for (let i = 0; i < 8; i++) {
    if (i === 4) continue // Leave clearance for the counter arch
    const a = (i * TAU) / 8 + 0.18
    const [hx, hz] = polar(ringR, a)
    driedHerbBundle(p, hx, ringY - 0.16, hz, herbColors[i % herbColors.length], ringY)
  }

  // Four ceiling pendants and a matching pair suspended from the counter arch.
  for (let i = 0; i < 6; i++) {
    if (i === 2 || i === 3) {
      lantern(p, i === 2 ? 1.14 : -1.14, 2.18, 2.07, 0.63)
      continue
    }
    const a = (i * 60 + 30) * DEG
    const [lx, lz] = polar(3.62, a)
    lantern(p, lx, 2.86, lz, 4.18 - 2.86)
  }
}

function buildChimney(p: T.Group) {
  // Mossy stone chimney on the outer west curve (x ≈ -5.05, z ≈ 4.35)
  const cx = -5.05
  const cz = 4.35
  const ch = group(p, cx, 0, cz)
  ch.rotation.y = -0.14

  // Lower stepped firebox base
  box(ch, stoneMid, 0, 1.12, 0, 0.78, 2.28, 1.48, true)
  // Tapered mid shoulder
  box(ch, stoneDark, 0, 2.75, 0, 0.66, 1.15, 1.24, true)
  box(ch, stoneLight, -0.04, 2.26, 0, 0.84, 0.1, 1.54, true)
  // Upper chimney stack rising well above conical eaves
  box(ch, stoneMid, 0, 4.95, 0, 0.58, 3.35, 0.96, true)

  for (let i = 0; i < 16; i++) {
    const y = 0.25 + i * 0.39
    const w = y < 2.2 ? 0.8 : y < 3.3 ? 0.68 : 0.6
    const d = y < 2.2 ? 1.5 : y < 3.3 ? 1.26 : 0.98
    const col = i % 5 === 0 ? moss : pick([stoneLight, stoneMid, stoneDark])
    box(ch, col, -w * 0.48, y, R(-0.18, 0.18), 0.08, 0.28, d * 0.48, true)
    box(
      ch,
      pick([stoneLight, stoneMid]),
      R(-0.08, 0.08),
      y + 0.16,
      (i % 2 ? 1 : -1) * d * 0.48,
      w * 0.55,
      0.26,
      0.08,
      true,
    )
  }
  box(ch, stoneLight, 0, 6.64, 0, 0.74, 0.14, 1.12, true)
  box(ch, stoneDark, 0, 6.76, 0, 0.66, 0.12, 1.04, true)
  for (const dz of [-0.24, 0.24]) {
    cyl(ch, '#9c5a3c', 0, 7.04, dz, 0.125, 0.48, 0.155, 14)
    ring(ch, '#844930', 0, 7.26, dz, 0.135, 0.022)
  }
  chimneySmoke(ch, 0, 7.25, 0)
  box(ch, stoneDark, -0.073, 3.152, 0, 0.764, 0.118, 1.311, true)
  ivy(ch, -0.46, 3.17, 0.35, 1.85, 4, -PI / 2)
  ivy(ch, -0.46, 3.17, -0.32, 1.4, 3, -PI / 2)
}

function driedHerbBundle(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  color: string,
  supportY = 3.55,
) {
  const g = group(p, x, y, z)
  g.name = 'herbs'
  cyl(g, '#a88755', 0, (supportY - y) / 2, 0, 0.005, supportY - y)
  for (let j = 0; j < 4; j++) ring(g, j % 2 ? '#c19657' : '#dec88a', 0, -0.005 * j, 0, 0.024, 0.003)
  const b = new Petals()
  const { cos, sin } = Math
  const bloom = new T.Color(color)
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      r = 0.149 * Math.sqrt(i / 11),
      h = R(0.29, 0.444) - r * 0.43
    const node = (v: number) => V(cos(a) * r * (0.091 + v), -h * v, sin(a) * r * (0.091 + v))
    bar(g, '#7b7850', node(-0.125), node(1), 0.0038, 0.0026)
    for (let j = 0; j < 30; j++) {
      const leaf = j < 6,
        angle = a + 2.4 * j,
        t = leaf ? 0.14 + j * 0.075 : 0.635 + (j - 6) * 0.015
      const base = node(t),
        radial = V(cos(angle), 0, sin(angle)),
        tangent = V(-sin(angle), 0, cos(angle))
      const length = leaf ? 0.111 : 0.044 - 0.023 * (t - 0.63)
      const dye = leaf
        ? new T.Color(i % 2 ? '#70804a' : '#758362')
        : bloom.clone().multiplyScalar(0.66 + 0.55 * (0.5 + 0.5 * cos(j * 21 + i)))
      b.patch(leaf ? 6 : 4, leaf ? 8 : 5, (u, v) => {
        const w = Math.sin(v * PI) ** 0.68 * (leaf ? 0.013 : 0.009 * (0.45 + v))
        const pt = base
          .clone()
          .addScaledVector(radial, length * v * (leaf ? 0.64 : 0.55) + 0.31 * w * u * u)
          .addScaledVector(tangent, w * u)
        pt.y -= length * (0.45 * v + 0.52 * v * v)
        return [pt, dye.clone().multiplyScalar(0.49 + 0.7 * v), 0.35 * (1 - v), leaf ? 1 : 0]
      })
    }
  }
  obj(g, b.build(), botanic)
}

function apothecaryBottle(p: T.Group, x: number, y: number, z: number, color: string, sc = 1) {
  const g = group(p, x, y, z)
  g.scale.setScalar(sc)
  lathe(g, color, [
    [0, 0],
    [0.058, 0],
    [0.067, 0.005],
    [0.071, 0.018],
    [0.071, 0.184],
    [0.069, 0.202],
    [0.061, 0.216],
    [0.045, 0.228],
    [0.031, 0.234],
    [0.029, 0.24],
    [0.029, 0.26],
    [0.036, 0.263],
    [0.036, 0.274],
    [0.026, 0.276],
  ])
  for (const y of [0.017, 0.173]) ring(g, brass, 0, y, 0, 0.071, 0.0025)
  cyl(g, oak, 0, 0.287, 0, 0.025, 0.044, 0.023, 24)
  ring(g, brass, 0, 0.263, 0, 0.036, 0.002)
  cyl(g, linen, 0, 0.107, 0, 0.072, 0.081, 0.072, 40)
  for (const y of [0.073, 0.141]) ring(g, brass, 0, y, 0, 0.072, 0.0018)
  for (let j = 0; j < 7; j++) {
    const angle = (2 * PI * j) / 7
    orb(
      g,
      '#74452c',
      Math.sin(angle) * 0.012,
      0.107 + Math.cos(angle) * 0.012,
      0.071,
      0.004,
      0.009,
      0.002,
    ).rotation.z = -angle
  }
  return g
}

function crescentArcGeo(rIn: number, rOut: number, maxAng: number, height: number, bevel = false) {
  const rMid = (rIn + rOut) * 0.5
  const capR = (rOut - rIn) * 0.5
  const arcSteps = 32
  const capSteps = 12
  const sh = new T.Shape()

  // Outer convex arc (-maxAng -> +maxAng)
  for (let i = 0; i <= arcSteps; i++) {
    const a = -maxAng + (i / arcSteps) * (maxAng * 2)
    const sx = Math.sin(a) * rOut
    const sy = -Math.cos(a) * rOut
    if (i === 0) sh.moveTo(sx, sy)
    else sh.lineTo(sx, sy)
  }
  // Rounded end-cap at +maxAng
  const cxPos = Math.sin(maxAng) * rMid
  const cyPos = -Math.cos(maxAng) * rMid
  for (let i = 1; i < capSteps; i++) {
    const t = (i / capSteps) * PI
    const radX = Math.sin(maxAng),
      radY = -Math.cos(maxAng)
    const tanX = Math.cos(maxAng),
      tanY = Math.sin(maxAng)
    sh.lineTo(
      cxPos + (Math.cos(t) * radX + Math.sin(t) * tanX) * capR,
      cyPos + (Math.cos(t) * radY + Math.sin(t) * tanY) * capR,
    )
  }
  // Inner concave arc (+maxAng -> -maxAng)
  for (let i = 0; i <= arcSteps; i++) {
    const a = maxAng - (i / arcSteps) * (maxAng * 2)
    sh.lineTo(Math.sin(a) * rIn, -Math.cos(a) * rIn)
  }
  // Rounded end-cap at -maxAng
  const cxNeg = Math.sin(-maxAng) * rMid
  const cyNeg = -Math.cos(-maxAng) * rMid
  for (let i = 1; i < capSteps; i++) {
    const t = (i / capSteps) * PI
    const radX = Math.sin(-maxAng),
      radY = -Math.cos(-maxAng)
    const tanX = -Math.cos(-maxAng),
      tanY = -Math.sin(-maxAng)
    sh.lineTo(
      cxNeg + (-Math.cos(t) * radX + Math.sin(t) * tanX) * capR,
      cyNeg + (-Math.cos(t) * radY + Math.sin(t) * tanY) * capR,
    )
  }
  sh.closePath()

  const bSize = bevel ? 0.012 : 0
  const geo = new T.ExtrudeGeometry(sh, {
    depth: Math.max(0.01, height - bSize * 2),
    bevelEnabled: bevel,
    bevelThickness: bSize,
    bevelSize: bSize,
    bevelSegments: 2,
    curveSegments: 16,
  })
  // Rotate flat so extrusion goes cleanly upward along +Y and -sy maps to +Z
  geo.rotateX(-PI / 2)
  if (bevel) geo.translate(0, bSize, 0)

  // Clean planar XZ UVs on top/bottom surfaces so oak grain flows smoothly without stretching
  const pos = geo.attributes.position
  const norm = geo.attributes.normal
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i),
      py = pos.getY(i),
      pz = pos.getZ(i)
    if (Math.abs(norm.getY(i)) > 0.5) {
      uv.setXY(i, px * 0.42 + 0.5, pz * 0.42 + 0.5)
    } else {
      const ang = Math.atan2(px, pz)
      uv.setXY(i, ang * 2.2, py * 0.9)
    }
  }
  return geo
}

function cutFlowerDisplays(p: T.Group) {
  const stock = [
    ['sun', 'pink', 'hydra', 'lav', 'rose', 'daisy'],
    ['rose', 'lav', 'tulip', 'pink', 'baby', 'hydra'],
    ['tulip', 'rose', 'lav', 'daisy', 'pink', 'baby'],
    ['hydra', 'pink', 'sun', 'tulip', 'daisy', 'rose'],
  ]
  flowerStands.forEach(({ x, z, yaw, width, outside }, index) => {
    const stand = group(p, x, 0, z)
    stand.rotation.y = yaw
    for (let row = 0; row < 2; row++) {
      const top = row ? 0.57 : 0.17
      const shelf = group(stand, 0, top, row ? -0.21 : 0.21)
      box(shelf, walnut, 0, -0.045, 0, width, 0.09, 0.42, true)
      box(shelf, brass, 0, -0.035, 0.21, width, 0.012, 0.008)
      for (const sign of [-1, 1]) box(shelf, dark, sign * 0.68, -top / 2, 0, 0.076, top, 0.37)
      for (let column = 0; column < 3; column++) {
        const bucket = group(shelf, (column - 1) * 0.49)
        const id = stock[index][row * 3 + column]
        cyl(bucket, outside ? '@#77867e' : '@#526969', 0, 0.18, 0, 0.179, 0.36, 0.125)
        ring(bucket, brass, 0, 0.36, 0, 0.178, 0.01)
        ring(bucket, dark, 0, 0.023, 0, 0.128, 0.009)
        cyl(bucket, '#233834', 0, 0.362, 0, 0.169, 0.006)
        box(bucket, linen, 0, 0.218, 0.16, 0.123, 0.069, 0.008).rotation.x = 0.15
        const stems = group(bucket, 0, 0.35, 0)
        stems.rotation.y = column * 1.13 + index
        bush(stems, id, id === 'hydra' ? 4 : 9, 0.215, row ? 0.63 : 0.43, 1)
      }
    }
  })
}

function floristBouquet(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  wrap: number,
  id: string,
  scale: number,
) {
  const bunch = group(p, x, y, z)
  bunch.scale.setScalar(scale)
  vase(bunch, wrap)
  bush(group(bunch, 0, 0.59, 0), id, 10, 0.48, 0.94, 1)
  bush(group(bunch, 0, 0.62, 0), 'baby', 8, 0.54, 0.81, 1)
}

function buildCrescentCounter(p: T.Group) {
  // Graceful curved crescent oak reception counter centered around (0, 0, 2.23)
  // Single continuous ExtrudeGeometry tiers -> ZERO coplanar overlap, ZERO Z-fighting!
  const arcZ = -1.65
  const rMid = 3.98
  const depth = 1.14
  const maxAng = 25 * DEG

  // 1. Continuous curved oak countertop slab (y = 0.88..1.00, top flush at y = 1.00)
  const topGeo = crescentArcGeo(
    rMid - (depth + 0.12) * 0.5,
    rMid + (depth + 0.12) * 0.5,
    maxAng,
    0.12,
    true,
  )
  obj(p, topGeo, 'w#b0855f', 0, 0.88, arcZ)
  obj(p, crescentArcGeo(rMid - 0.626, rMid + 0.626, maxAng, 0.013), brass, 0, 0.865, arcZ)
  obj(p, crescentArcGeo(rMid - 0.602, rMid + 0.602, maxAng, 0.062, true), dark, 0, 0.802, arcZ)

  // 2. Painted wood cabinet body
  const bodyRIn = rMid - (depth - 0.06) * 0.5
  const bodyROut = rMid + (depth - 0.06) * 0.5
  const bodyGeo = crescentArcGeo(bodyRIn, bodyROut, maxAng, 0.798, false)
  obj(p, bodyGeo, 'w#38635a', 0, 0.08, arcZ)
  obj(p, crescentArcGeo(bodyRIn, bodyROut + 0.008, maxAng, 0.015), brass, 0, 0.457, arcZ)

  // 3. Continuous recessed dark-oak toe-kick base (y = 0.002..0.08)
  const baseGeo = crescentArcGeo(bodyRIn + 0.05, bodyROut - 0.06, maxAng, 0.078, false)
  obj(p, baseGeo, dark, 0, 0.002, arcZ)

  // 4. Non-overlapping decorative front oak drawers & wainscoting panels proud of the convex cabinet face
  const segs = 9
  for (let i = 0; i < segs; i++) {
    const a0 = -maxAng + (i / segs) * (maxAng * 2)
    const a1 = -maxAng + ((i + 1) / segs) * (maxAng * 2)
    const aMid = (a0 + a1) * 0.5
    // Strictly narrower than chord so adjacent panels never touch or Z-fight
    const panelW = 2 * bodyROut * Math.sin((a1 - a0) * 0.5) - 0.06
    const fx = Math.sin(aMid) * (bodyROut + 0.015)
    const fz = arcZ + Math.cos(aMid) * (bodyROut + 0.015)
    const front = group(p, fx, 0, fz)
    front.rotation.y = aMid // local +Z faces convex front toward customers (z = 4.18)

    // Beveled oak drawers with brass ring pulls on the 3 central/flanking front segments
    if (i === 1 || i === 4 || i === 7) {
      box(front, oak, 0, 0.67, 0.014, panelW * 0.9, 0.27, 0.036, true)
      box(front, '@#714835', 0, 0.676, 0.036, 0.17, 0.066, 0.012, true)
      ring(front, brass, 0, 0.638, 0.062, 0.042, 0.008).rotation.x = 0
      orb(front, brass, 0, 0.68, 0.048, 0.019, 0.019, 0.026)
    }

    // Lower beveled oak wainscoting & brass diamond inlay
    box(front, dark, 0, 0.285, 0.008, panelW * 0.88, 0.21, 0.022, true)
    box(front, oak, 0, 0.285, 0.022, panelW * 0.78, 0.165, 0.016, true)
    const diamond = box(front, brass, 0, 0.285, 0.034, 0.032, 0.032, 0.01)
    diamond.rotation.z = PI / 4
  }

  counterArch(p)
  floristBouquet(p, -0.63, 1, 2.04, 5, 'rose', 0.56)
  floristBouquet(p, 1.21, 1, 1.71, 4, 'pink', 0.43)
  for (const side of [-1, 1]) {
    const basket = group(p, side * 1.88, 2.13, 2.13)
    for (const offset of [-0.15, 0.15])
      bar(basket, brass, V(offset, 0.15, 0), V(-side * 0.15, 1.09, 0), 0.006)
    cyl(basket, walnut, 0, 0.09, 0, 0.195, 0.18, 0.11)
    ring(basket, brass, 0, 0.18, 0, 0.194, 0.012)
    bush(group(basket, 0, 0.16), side < 0 ? 'pink' : 'rose', 9, 0.218, 0.32, 1)
    ivy(basket, 0, 0.17, 0.17, 0.48, 4)
  }
  ribbonTools(group(p, 0.84, 1, 2.12))
}

function buildCurvedApothecaryShelf(p: T.Group, scene: T.Group) {
  // Curved apothecary display shelf hugging the west circular wall (theta in [226 deg, 256 deg], r = 3.74)
  const shelfR = 3.74
  const startDeg = 226
  const endDeg = 256
  const segs = 3
  const stepRad = ((endDeg - startDeg) / segs) * DEG

  // Curved vertical stiles
  for (let k = 0; k <= segs; k++) {
    const theta = startDeg * DEG + k * stepRad
    const [sx, sz] = polar(shelfR, theta)
    const stile = box(p, dark, sx, 1.24, sz, 0.095, 2.52, 0.54, true)
    stile.rotation.y = theta
  }

  // 4 curved oak/walnut shelf tiers
  for (let segIdx = 0; segIdx < segs; segIdx++) {
    const tMid = startDeg * DEG + (segIdx + 0.5) * stepRad
    const chord = 2 * shelfR * Math.sin(stepRad * 0.5) + 0.08
    const [sx, sz] = polar(shelfR, tMid)
    const bay = group(p, sx, 0, sz)
    bay.rotation.y = tMid + PI // local +Z faces inward into the rotunda

    for (let tier = 0; tier < 4; tier++) {
      const y = 0.225 + tier * 0.705
      box(bay, walnut, 0, y, 0, chord, 0.092, 0.64, true)
      box(bay, oak, 0, y + 0.006, 0.32, chord + 0.02, 0.055, 0.024)
    }

    // The lower tier carries spare vases, the middle one holds ready-made bouquets.
    for (let tier = 0; tier < 2; tier++) {
      const vg = group(bay, 0, 0.276 + tier * 0.705, 0)
      if (tier) floristBouquet(vg, 0, 0, 0, 3 + segIdx, ['hydra', 'rose', 'daisy'][segIdx], 0.34)
      else vase(vg, segIdx).scale.setScalar(0.64 + (segIdx % 2) * 0.09)
    }

    // Top tier stocked with apothecary bottles & potted herbs
    if (segIdx === 0) {
      apothecaryBottle(bay, -0.14, 2.38, 0.06, '~#c47c2b', 0.92)
      pot(bay, 0.14, 2.385, 0, 'lav', 0.58)
    } else if (segIdx === 1) {
      pot(bay, 0, 2.385, 0, 'fern', 0.6, '#b56838')
    } else {
      apothecaryBottle(bay, 0.12, 2.38, 0.06, '~#4b6ca8', 1.0)
      apothecaryBottle(bay, -0.16, 2.38, -0.02, '~#3b7a64', 0.88)
    }
  }

  // 2 shelf bouquet anchor groups positioned cleanly on tier 3 (y = 1.689) facing inward
  const display = [235 * DEG, 247 * DEG].map((theta) => {
    const [dx, dz] = polar(shelfR - 0.04, theta)
    const g = group(scene, dx, 1.689, dz)
    g.rotation.y = theta + PI
    g.scale.setScalar(0.37)
    return g
  })
  return display
}

function details(p: T.Group) {
  const g = group(p, 0, 1, 2.24)
  // Open grimoire-style flower ledger (matches game.ts hitbox at (-1.13, 1.09, 2.53))
  const book = group(g, -1.13, 0.025, 0.29)
  book.rotation.y = 0.42
  box(book, '#5b2a1e', 0, 0, 0, 0.74, 0.06, 0.47, true)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) box(book, brass, sx * 0.34, 0.01, sz * 0.21, 0.07, 0.065, 0.06)
  for (const i of [-1, 1]) {
    box(book, linen, i * 0.17, 0.041, 0, 0.34, 0.029, 0.429, true).rotation.z = i * -0.055
    for (let j = 0; j < 8; j++)
      box(book, '#bf9566', i * 0.17, 0.065, j * 0.035 - 0.146, 0.22 + R(-0.07, 0.02), 0.002, 0.006)
  }
  box(book, '#b12e2e', 0.006, 0.071, 0.081, 0.026, 0.005, 0.399)

  // Polished brass shopkeeper call-bell on the reception counter
  const bell = group(g, 0.56, 0.0, 0.28)
  cyl(bell, dark, 0, 0.009, 0, 0.094, 0.018, 0.098, 24)
  ring(bell, brass, 0, 0.019, 0, 0.084, 0.008)
  lathe(bell, brass, [
    [0.084, 0.018],
    [0.082, 0.036],
    [0.074, 0.058],
    [0.058, 0.078],
    [0.034, 0.092],
    [0.012, 0.098],
    [0, 0.099],
  ])
  cyl(bell, dark, 0, 0.105, 0, 0.01, 0.018, 0.01, 14)
  cyl(bell, brass, 0, 0.116, 0, 0.024, 0.009, 0.022, 20)

  // Steaming herbal teacup on right curve of crescent counter
  const cup = group(g, 1.33, 0.016, -0.08)
  steam(cup)
  cyl(cup, green, 0, 0.02, 0, 0.205, 0.022, 0.174)
  cyl(cup, '~#f8e3b9', 0, 0.121, 0, 0.128, 0.194, 0.081)
  cyl(cup, '#914821', 0, 0.221, 0, 0.114, 0.006)
  ring(cup, brass, 0, 0.22, 0, 0.123, 0.007)
  ring(cup, '~#eedab1', 0.123, 0.135, 0, 0.069, 0.013).rotation.x = 0
}

export async function shop(scene: T.Scene) {
  const house = group(scene, 0, 0, shopZ(0))
  house.rotation.y = PI
  const p = group(house)

  // 1. Radial Oak Floor & Central Floral Compass Stone Mosaic
  buildRadialFloorAndMosaic(p)

  // 2. 12-Segment Circular Half-Timbered Cream Plaster & Stone Wall
  // Structural vertical oak posts at every 30-degree corner (skip 165 deg so Moon-Gate opens cleanly)
  for (let k = 0; k < 12; k++) {
    const deg = k * 30 + 15
    if (deg === 165) continue
    const theta = deg * DEG
    const [px, pz] = polar(WALL_R, theta)
    const post = group(p, px, 0, pz)
    post.rotation.y = theta
    box(post, dark, 0, WALL_H * 0.5, 0, 0.22, WALL_H + 0.08, 0.28, true)
    box(post, stoneLight, 0, 0.34, 0.02, 0.28, 0.68, 0.34, true)
    box(post, oak, 0, WALL_H - 0.12, 0, 0.26, 0.12, 0.32, true)
  }

  // Bay 0 opens directly onto the front lawn.
  buildArchway(p, 0, 30 * DEG, 2.02, 3.04, false, true)

  // Bay 1 (30 deg, [15..45]): Front-East Mullioned Cottage Window
  buildWallPanelSegment(p, 30 * DEG, 30 * DEG, 'window', 'rose', false)

  // Bay 2 (60 deg, [45..75]): Solid Half-Timbered Wall
  buildWallPanelSegment(p, 60 * DEG, 30 * DEG, 'solid', 'rose', true)

  // Bay 3 (90 deg, [75..105]): East Side Garden Archway (74..93 deg) + solid pier (93..105 deg)
  buildArchway(p, 83.5 * DEG, 19 * DEG, 1.48, 2.86, false, true)
  buildWallPanelSegment(p, 99 * DEG, 12 * DEG, 'solid', 'daisy', true)

  // Bay 4 (120 deg, [105..135]): North-East Mullioned Cottage Window
  buildWallPanelSegment(p, 120 * DEG, 30 * DEG, 'window', 'hydra', false)

  // Bay 5 (150 deg): Solid pier (135..149 deg) + Back Moon-Gate Garden Archway (149..170 deg, x in [0.88, 2.34])
  buildWallPanelSegment(p, 142 * DEG, 14 * DEG, 'solid', 'daisy', false)
  buildArchway(p, 159.5 * DEG, 21 * DEG, 1.54, 2.94, true, true)

  // Bays 6 & 7 ([170..225]): Curved Panoramic Garden Bay Window + curved windowsill for sleepingCat
  buildPanoramicBayWindow(p)

  // Bay 8 (240 deg, [225..255]): West Solid Wall backing the Curved Apothecary Display Shelf
  buildWallPanelSegment(p, 240 * DEG, 30 * DEG, 'solid', 'lav', true)

  // Bay 9 (270 deg, [255..285]): West Chimney Wall
  buildWallPanelSegment(p, 270 * DEG, 30 * DEG, 'solid', 'rose', true)

  // Bay 10 (300 deg, [285..315]): South-West Mullioned Cottage Window
  buildWallPanelSegment(p, 300 * DEG, 30 * DEG, 'window', 'lav', false)

  // Bay 11 (330 deg, [315..345]): Front-West Mullioned Cottage Window
  buildWallPanelSegment(p, 330 * DEG, 30 * DEG, 'window', 'tulip', false)

  // 3. 12-Ribbed Conical Shingled Witch-Apothecary Roof, Circular Ocular Skylight & Mossy Chimney
  buildConicalRoofAndOculus(p)
  buildChimney(p)

  // 4. Exterior Decorative Flower Pots flanking the circular garden entrance & perimeter
  for (const [deg, fId] of [
    [138, 'daisy'],
    [176, 'daisy'],
    [205, 'lav'],
    [68, 'rose'],
  ] as const) {
    const [px, pz] = polar(rotunda.outerR + 0.42, deg * DEG)
    pot(p, px, 0, pz, fId, 0.62, '#ad5737')
  }

  // 5. Interior Framed Botanical Plates & Glowing Apothecary Bottle Ledges on solid circular walls
  const bottleCols = ['~#c47c2b', '~#3b7a64', '~#4b6ca8', '~#9a5b88', '~#b8483e']
  for (const [deg, fId] of [
    [60, 'tulip'],
    [270, 'rose'],
  ] as const) {
    const theta = deg * DEG
    const [wx, wz] = polar(rotunda.innerR - 0.08, theta)
    const wallDeco = group(p, wx, 0, wz)
    wallDeco.rotation.y = theta + PI // local +Z points into the rotunda

    // Framed botanical plate
    box(wallDeco, '#446753', 0, 2.12, 0.04, 1.06, 1.28, 0.07)
    box(wallDeco, brass, 0, 2.12, 0.08, 0.88, 1.08, 0.05)
    box(wallDeco, '#f9dfad', 0, 2.12, 0.11, 0.82, 1.02, 0.03)
    const print = group(wallDeco, 0, 1.72, 0.15)
    print.scale.set(0.54, 0.7, 0.08)
    bush(print, fId, 5, 0.3, 0.86, 1)

    // Apothecary essence bottle wall ledge
    box(wallDeco, walnut, 0, 1.16, 0.14, 1.22, 0.07, 0.24, true)
    for (let b = 0; b < 5; b++) {
      apothecaryBottle(
        wallDeco,
        -0.46 + b * 0.23,
        1.195,
        0.14,
        bottleCols[(b + (deg > 180 ? 2 : 0)) % bottleCols.length],
        R(0.85, 1.12),
      )
    }
  }

  const cabinet = wrappingStation(p)
  pot(cabinet, -0.71, 0, 0, 'sun', 0.67)
  pot(cabinet, 0.76, 0, 0, 'baby', 0.61, '~#fff2cc')
  apothecaryBottle(cabinet, 0.47, 0, 0.1, '~#c47c2b', 0.9)

  // 6. Sleeping Calico Cat curled on the curved south-west panoramic bay windowsill
  const cat = sleepingCat(house)

  // 7. Curved Crescent Florist Counter & Curved Apothecary Display Shelf
  buildCrescentCounter(p)
  cutFlowerDisplays(p)
  const display = buildCurvedApothecaryShelf(p, house)
  details(p)

  // Inspect real mesh extents before instancing discards the local hierarchy.
  if (import.meta.env.DEV) {
    const fixtures: { name: string; min: number[]; max: number[] }[] = []
    p.updateWorldMatrix(true, true)
    p.traverse((o) => {
      if (!['door', 'ivy', 'pendant', 'herbs', 'plinth', 'corbel'].includes(o.name)) return
      const bounds = new T.Box3().setFromObject(o, true)
      fixtures.push({ name: o.name, min: bounds.min.toArray(), max: bounds.max.toArray() })
    })
    p.userData.fixtures = fixtures
  }
  batch(p)

  const planters: BushEntry[] = []
  p.traverse((o) => {
    if (!(o instanceof T.InstancedMesh) || !o.userData.planter || !(o.parent instanceof T.Group))
      return
    const site = o.getWorldPosition(V())
    if (Math.hypot(site.x - CX, site.z - CZ) <= WALL_R) return
    const { id, h } = o.userData.planter
    planters.push(prepareBush(o.parent, o, id, h, true))
  })
  return { cat, display, interior: house, planters }
}
