import * as T from 'three'
import { species } from './catalog'
import { V, cached } from '../world/shapes'

const { PI, sin, cos, pow, min, max, abs } = Math
const { lerp, smoothstep } = T.MathUtils

// The variation lives in the geometry, so every species shares one material.
const habits = {
  cane: { base: '#593925', tip: '#809042', rib: 0.047, knot: 0.26, taper: 0.56, texture: 0.87 },
  twig: { base: '#463321', tip: '#847343', rib: 0.058, knot: 0.23, taper: 0.48, texture: 1 },
  reed: { base: '#354935', tip: '#88a284', rib: 0.024, knot: 0.13, taper: 0.58, texture: 0.46 },
  fleshy: { base: '#385542', tip: '#97ac64', rib: 0.019, knot: 0.058, taper: 0.77, texture: 0.18 },
  stout: { base: '#334929', tip: '#789444', rib: 0.049, knot: 0.21, taper: 0.64, texture: 0.77 },
  fine: { base: '#333d24', tip: '#819153', rib: 0.027, knot: 0.14, taper: 0.48, texture: 0.44 },
  herb: { base: '#304526', tip: '#839c46', rib: 0.036, knot: 0.16, taper: 0.61, texture: 0.53 },
}

function habit(id: string) {
  if (['rose', 'austin', 'hydra', 'peony', 'gardenia', 'ruscus'].includes(id)) return habits.cane
  if (
    [
      'silver',
      'winterberry',
      'olive',
      'spirea',
      'forsythia',
      'magnolia',
      'lilac',
      'hypericum',
      'wax',
    ].includes(id)
  )
    return habits.twig
  if (['lav', 'pink', 'stat', 'thistle', 'holly', 'cornflower', 'iris', 'billy'].includes(id))
    return habits.reed
  if (
    ['tulip', 'narcissus', 'hyacinth', 'amaryllis', 'gerbera', 'monstera', 'agapanthus'].includes(
      id,
    ) ||
    ['spathe', 'orchid', 'bird', 'beak', 'cone'].includes(species(id).form)
  )
    return habits.fleshy
  if (
    [
      'sun',
      'dahlia',
      'lily',
      'king',
      'zinnia',
      'gladiolus',
      'delphinium',
      'foxglove',
      'snapdragon',
      'stock',
      'celosia',
    ].includes(id)
  )
    return habits.stout
  if (
    [
      'baby',
      'caspia',
      'cosmos',
      'valley',
      'pea',
      'asparagus',
      'poppy',
      'scabiosa',
      'freesia',
    ].includes(id) ||
    species(id).role === 'filler'
  )
    return habits.fine
  return habits.herb
}

function radius(id: string) {
  if (['sun', 'amaryllis', 'king', 'heliconia', 'ginger', 'bird', 'calla'].includes(id))
    return 0.016
  if (
    ['hydra', 'lily', 'peony', 'dahlia', 'gladiolus', 'hyacinth', 'monstera', 'tulip'].includes(id)
  )
    return 0.013
  if (
    [
      'baby',
      'caspia',
      'cosmos',
      'valley',
      'pea',
      'freesia',
      'scabiosa',
      'asparagus',
      'lav',
    ].includes(id)
  )
    return 0.0066
  if (species(id).role === 'filler') return 0.008
  return 0.0105
}

const axes = new Map<string, T.CatmullRomCurve3>()
export function fieldAxis(id: string) {
  let axis = axes.get(id)
  if (!axis) {
    const bow = species(id).stemCurvature * 0.63
    // Uniform control heights preserve t = y and both end points.
    axis = new T.CatmullRomCurve3(
      [
        V(),
        V(bow * 0.81, 0.25, -bow * 0.22),
        V(bow * 0.48, 0.5, bow * 0.64),
        V(-bow * 0.45, 0.75, bow * 0.42),
        V(0, 1, 0),
      ],
      false,
      'catmullrom',
      0.5,
    )
    axes.set(id, axis)
  }
  return axis
}

export function fieldStem(id: string, lod: number, foliage: T.BufferGeometry) {
  const nodes: number[] = foliage.userData.stemNodes
  return cached('stalk:' + id + ':' + lod + ':' + nodes.join(','), () =>
    stemGeometry(id, fieldAxis(id), nodes, lod, false, 0),
  )
}

// Sample every attachment exactly and add two shoulder rings around each
// close-up node. A narrow collar catches light where the leaf meets the cane.
export function stemGeometry(
  id: string,
  curve: T.CatmullRomCurve3,
  nodes: number[],
  lod: number,
  cut: boolean,
  seed: number,
) {
  const profile = habit(id)
  const steps = lod === 0 ? (cut ? 32 : 18) : lod === 1 ? 10 : 5
  const sides = lod === 0 ? (cut ? 14 : 10) : lod === 1 ? 7 : 5
  const stations = new Set<number>()
  const width = cut ? min(0.032, 0.015 / max(0.4, curve.points.at(-1)!.y)) : 0.021
  for (let i = 0; i <= steps; i++) stations.add(i / steps)
  for (const t of nodes) {
    stations.add(t)
    if (lod === 0) for (const dir of [-1, 1]) stations.add(t + dir * width)
  }
  const ts = [...stations]
    .sort((a, b) => a - b)
    .filter((t, i, all) => i === 0 || t - all[i - 1] > 0.0005)
  const base = new T.Color(profile.base),
    tip = new T.Color(profile.tip)
  const joint = new T.Color(
    id === 'winterberry'
      ? '#472f22'
      : profile === habits.twig
        ? '#695a40'
        : profile === habits.fleshy
          ? '#588145'
          : '#436224',
  )
  const rootRadius = radius(id) * (cut ? 1 + 0.075 * sin(seed * 3.7) : 1.22)
  const pos: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    idx: number[] = []
  const normal = V(),
    binormal = V(),
    prev = curve.getTangent(0),
    rotation = new T.Quaternion()
  normal.crossVectors(prev, abs(prev.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize()
  const shade = new T.Color()
  for (let j = 0; j < ts.length; j++) {
    const t = ts[j],
      p = curve.getPoint(t),
      tangent = curve.getTangent(t)
    rotation.setFromUnitVectors(prev, tangent)
    normal.applyQuaternion(rotation).normalize()
    binormal.crossVectors(tangent, normal).normalize()
    prev.copy(tangent)
    let knot = 0
    for (const y of nodes) knot = max(knot, 1 - smoothstep(abs(t - y), 0.002, width * 1.16))
    const neck = smoothstep(t, 0.87, 1)
    const taper = lerp(1, profile.taper, pow(t, 0.84))
    const flare = id === 'sun' ? 0.73 : profile === habits.twig ? 0.32 : 0.18
    const r = rootRadius * taper * (1 + profile.knot * knot + neck * flare)
    const light = (0.78 + 0.22 * smoothstep(t, 0.18, 0.54)) * (1 - 0.44 * neck) * (1 - 0.27 * knot)
    const green = smoothstep(t, 0.08, 0.97)
    for (let s = 0; s <= sides; s++) {
      const u = s / sides,
        a = u * PI * 2
      const ridge = cos(5 * a + t * 2.4 + seed) + 0.48 * sin(3 * a - t * 4)
      const irregular = 0.048 * sin(2 * a + seed + 7 * t) + 0.024 * cos(3 * a - 11 * t)
      const rad = r * (1 + irregular + (lod === 0 ? profile.rib * ridge : 0))
      const q = p
        .clone()
        .addScaledVector(normal, cos(a) * rad)
        .addScaledVector(binormal, sin(a) * rad)
      if (cut && t === 0) q.addScaledVector(tangent, rootRadius * 0.74 * cos(a))
      pos.push(q.x, q.y, q.z)
      uv.push(u, t)
      shade.copy(base).lerp(tip, green * 0.83 + 0.085 + 0.081 * sin(a + seed + 5 * t))
      shade.lerp(joint, neck)
      shade.multiplyScalar(
        light * (1 + profile.rib * ridge * 1.9 + 0.065 * cos(2 * a + t * 19 + seed)),
      )
      colors.push(shade.r, shade.g, shade.b)
      if (s && j) {
        const d = j * (sides + 1) + s,
          b = d - sides - 1
        idx.push(b - 1, b, d - 1, b, d, d - 1)
      }
    }
  }
  // Duplicate the cap boundary for a crisp, closed cut without flattening
  // the last ring of side normals.
  for (const end of [0, 1]) {
    const off = end * (ts.length - 1) * (sides + 1),
      start = pos.length / 3
    const p = curve.getPoint(end)
    const tint = end ? joint : new T.Color('#a89e67')
    pos.push(p.x, p.y, p.z)
    uv.push(0.5, end)
    colors.push(tint.r, tint.g, tint.b)
    for (let s = 0; s <= sides; s++) {
      const j = (off + s) * 3
      pos.push(pos[j], pos[j + 1], pos[j + 2])
      colors.push(colors[j], colors[j + 1], colors[j + 2])
      uv.push(s / sides, end)
      if (s) idx.push(start, start + s + 1 - end, start + s + end)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute(
    'surface',
    new T.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(profile.texture), 1),
  )
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const normals = geo.getAttribute('normal')
  for (let j = 0; j < ts.length; j++) {
    const k = j * (sides + 1)
    normal
      .fromBufferAttribute(normals, k)
      .add(binormal.fromBufferAttribute(normals, k + sides))
      .normalize()
    for (const i of [k, k + sides]) normals.setXYZ(i, normal.x, normal.y, normal.z)
  }
  return geo
}
