// Opt-in nursery study, limited to permanent outdoor plots. Keep the shop,
// wild respawns, workbench and production game on the original models.
import * as T from 'three'
import type { Petals, sculptLeafBlade, tubePatch } from './plant'
import { fieldAxis } from './stems'
import { V } from '../world/shapes'

export const studyEnabled =
  import.meta.env.DEV && new URLSearchParams(location.search).get('flowers') === 'study'
export function studySpecies(id: string) {
  return studyEnabled && ['rose', 'hydra', 'sun', 'tulip', 'lav'].includes(id)
}
const { sin, cos, PI } = Math
const color = (hex: string) => new T.Color(hex)
const step = (o: T.Vector3, a: number, d: number, h: number) =>
  o.clone().add(V(cos(a) * d, h, sin(a) * d))
const golden = 2.399963

// Different postures within a clump, with a more upright central flower.
// Orientations are fixed in world space, independent of the viewer.
export function studyPose(id: string, o: T.Object3D, i: number, phase: number) {
  const seed = sin(i * 11.31 + phase)
  const tilt = id === 'sun' ? 0.96 : id === 'rose' ? 0.44 : id === 'hydra' ? 0.23 : 0.15
  o.rotation.set(
    tilt * (1 + 0.44 * seed),
    i === 0 ? 0.28 : i * golden + phase,
    0.12 * cos(i * 7 + phase),
    'YXZ',
  )
  o.scale.multiplyScalar(i === 0 ? 1.09 : 0.96 + 0.1 * seed)
}

export function studyFoliage(
  id: string,
  lod: number,
  b: Petals,
  blade: typeof sculptLeafBlade,
  tube: typeof tubePatch,
) {
  const stemNodes = new Set<number>()
  const axis = (id: string, t: number) => {
    stemNodes.add(t)
    return fieldAxis(id).getPoint(t)
  }
  const near = lod === 0,
    far = lod === 2
  const deep = color('#204734'),
    green = color('#70964b'),
    young = color('#a5b953')
  const shoot = (path: T.Vector3[], r: number, end = r * 0.48) => {
    tube(
      b,
      path,
      r,
      end,
      near ? 5 : 3,
      near ? (path.length - 1) * 2 : path.length - 1,
      deep,
      green,
      2,
      0.26,
    )
    return path[path.length - 1]
  }

  if (id === 'rose') {
    // Alternate compound leaves. Mature nodes have five leaflets. New
    // growth is shorter and coppery, with a single pair beside the terminal.
    for (let i = 0; i < 6; i++) {
      const a = i * golden + 0.31 * sin(i * 4.2),
        base = axis(id, 0.18 + i * 0.129)
      const scale = 1 - 0.29 * (i / 5) ** 3
      const tip = step(base, a, 0.186 * scale, 0.045 + 0.011 * i)
      const mid = step(base, a, 0.09 * scale, 0.04 + 0.005 * i)
      if (far && i % 2 === 0) continue
      shoot([base, mid, tip], 0.007)
      const leaf = (origin: T.Vector3, dir: number, length: number, j: number) => {
        const k = i * 5 + j
        blade(b, {
          origin,
          angle: dir,
          length: length * scale,
          width: length * scale * 0.305,
          lift: 0.018 + 0.028 * sin(k * 5.6) + 0.01 * i,
          arch: 0.17 + 0.06 * cos(k),
          recurve: 0.18,
          fold: 0.32,
          twist: 0.27 * sin(k * 4),
          point: 0.79,
          serrateAmp: near ? 0.115 : 0,
          serrateFreq: near ? 8 : 0,
          cBase: i === 5 ? color('#743f2b') : deep,
          cTip: i === 5 ? color('#d69b58') : green.clone().lerp(young, 0.27 + 0.22 * sin(k)),
          cols: near ? 4 : 2,
          rows: near ? 16 : far ? 3 : 5,
          waveAmp: 0.077,
          waveSeed: k,
          occ: 0.29,
        })
      }
      leaf(tip, a, 0.155, 0)
      if (!far)
        for (const s of [-1, 1]) {
          leaf(mid.clone().lerp(tip, 0.44), a + s * 0.91, 0.126, s)
          if (i < 4) leaf(base.clone().lerp(mid, 0.71), a + s * 1.47, 0.106, 2 * s)
        }
      if (near) {
        const root = axis(id, 0.12 + i * 0.129)
        tube(
          b,
          [root, step(root, a + PI, 0.019, 0.002), step(root, a + PI, 0.026, -0.012)],
          0.009,
          0.0006,
          5,
          3,
          color('#775632'),
          color('#bd7053'),
        )
      }
    }
    // A short axillary shoot with a closed bud, not another harvest target.
    if (!far) {
      const a = 1.12,
        root = axis(id, 0.553),
        bend = step(root, a, 0.173, 0.15)
      const cup = shoot([root, bend, step(root, a, 0.295, 0.359)], 0.009)
      for (const s of [-1, 1])
        blade(b, {
          origin: bend,
          angle: a + s * 1.1,
          length: 0.095,
          width: 0.028,
          lift: 0.053,
          arch: 0.25,
          twist: s * 0.34,
          cBase: deep,
          cTip: young,
          cols: 4,
          rows: near ? 8 : 4,
        })
      b.bead(step(cup, a, 0, 0.021), 0.032, 0.04, green, near ? 9 : 5, 1)
      for (let j = 0; j < 5; j++) {
        const angle = j * golden
        b.patch(near ? 6 : 3, near ? 7 : 3, (u, t) => {
          const r = (0.022 + 0.017 * sin(t * PI) - 0.017 * t * t) * (1 + 0.09 * u)
          return [
            step(cup, angle + u * 1.27 + 0.45 * t, r, 0.027 + 0.075 * t - 0.014 * u * u * t),
            color('#90213b').lerp(color('#ff8d8a'), t * t),
            0.4 - 0.27 * t,
            0,
          ]
        })
        b.patch(near ? 4 : 2, near ? 5 : 3, (u, t) => [
          step(
            cup,
            angle + u * 0.54 * (1 - t),
            0.009 + 0.024 * sin(t * 2.2) + 0.01 * t,
            0.079 * t - 0.004,
          ),
          deep.clone().lerp(young, t),
          0.24,
          1,
        ])
      }
    }
  } else if (id === 'hydra' || id === 'sun') {
    const hydra = id === 'hydra'
    // Opposite pairs below a hydrangea dome, alternate heart-shaped blades
    // above the sunflower's low paired leaves.
    for (let i = 0; i < 8; i++) {
      if (far && i < 4) continue
      const paired = hydra || i < 4
      const y = paired ? 0.225 + 0.202 * Math.floor(i / 2) : 0.48 + (i - 4) * 0.124
      const a = (paired ? (i % 2) * PI + Math.floor(i / 2) * 1.55 : i * golden) + 0.13 * sin(9 * i)
      const base = axis(id, y),
        scale = (1 + 0.12 * sin(i * 7.2)) * (i > 5 ? 0.78 : 1)
      const reach = (hydra ? 0.104 : 0.123) * scale
      const origin = shoot(
        [base, step(base, a, reach * 0.51, 0.048), step(base, a, reach, 0.074)],
        0.009,
      )
      blade(b, {
        origin,
        angle: a,
        length: (hydra ? 0.316 : 0.28) * scale,
        width: (hydra ? 0.117 : 0.111) * scale,
        lift: 0.02 + 0.082 * sin(7.7 * i) + 0.062 * y,
        arch: 0.24,
        recurve: 0.29,
        fold: 0.29,
        twist: 0.39 * cos(i * 7),
        point: hydra ? 0.64 : 0.62,
        cordate: hydra ? 0 : 0.52,
        serrateAmp: near ? 0.094 : 0,
        serrateFreq: 10,
        waveAmp: 0.125,
        waveSeed: i * 3,
        cBase: hydra ? color('#154338') : deep,
        cTip: (hydra ? color('#5e9858') : green.clone()).lerp(young, 0.07 + 0.46 * y),
        cols: near ? 6 : far ? 2 : 4,
        rows: near ? 20 : far ? 4 : 7,
        occ: 0.32,
      })
    }
  } else if (id === 'lav') {
    const pale = color('#adc69d'),
      inner = color('#466c5c')
    // Short internodes, paired silvery leaves, lower branches fanning out.
    for (let j = 0; j < (far ? 1 : 4); j++) {
      const a = j * golden,
        root = axis(id, 0.125 + 0.044 * j)
      const fork = step(root, a, 0.148, 0.106),
        end = step(root, a, 0.22, 0.39 + 0.08 * sin(j * 9))
      if (j) {
        shoot([root, fork], 0.005, 0.0038)
        shoot([fork, end], 0.0038)
      }
      const pairs = far ? 4 : j ? 4 : 7
      for (let i = 0; i < pairs; i++) {
        const t = i / (pairs - 1),
          origin = j
            ? t < 0.5
              ? root.clone().lerp(fork, t * 2)
              : fork.clone().lerp(end, t * 2 - 1)
            : axis(id, 0.19 + 0.52 * t)
        for (const s of [0, PI])
          blade(b, {
            origin,
            angle: a + s + i * 1.55,
            length: (0.14 - 0.065 * t) * (j ? 0.75 : 1),
            width: 0.014 - 0.004 * t,
            lift: 0.065 + 0.05 * t,
            arch: 0.13,
            fold: 0.56,
            twist: 0.2 * sin(i + s),
            cBase: inner,
            cTip: pale,
            cols: near ? 4 : 2,
            rows: near ? 6 : 3,
          })
      }
    }
  } else {
    // Tulip leaves clasp the lower stem, then unfurl in broad glaucous arcs.
    for (let i = 0; i < 5; i++) {
      const a = i * 2.91 + 0.36 * sin(i * 3.8)
      blade(b, {
        origin: axis(id, 0.12 + i * 0.103),
        angle: a,
        length: 0.385 - 0.049 * i,
        width: 0.082 - 0.007 * i,
        lift: 0.44 + 0.088 * cos(i * 5) - 0.018 * i,
        arch: 0.42,
        recurve: 0.41,
        fold: 0.62,
        sheath: 0.82,
        kind: 1.25, // Leaf sub-type with lengthwise venation
        twist: 0.57 * sin(i * 4 + 0.5),
        point: 0.78,
        waveAmp: 0.103,
        waveSeed: i * 9,
        cBase: color('#295b50'),
        cTip: color('#9fbd82'),
        cols: near ? 8 : far ? 2 : 4,
        rows: near ? 16 : far ? 5 : 9,
      })
    }
  }
  const geometry = b.build()
  geometry.userData.stemNodes = [...stemNodes]
  return geometry
}
