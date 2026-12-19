import * as T from 'three'
import { V, TAU } from './shapes'
const { sin, cos } = Math
// Parametric sprigs in local space. Every leaflet starts on a woody axis.
// UVs distinguish the midrib, blade margins and woody parts in the shader.
class Sprig {
  constructor(private distant: boolean) {}
  p: number[] = []
  uv: number[] = []
  index: number[] = []
  twig(a: T.Vector3, b: T.Vector3, r: number) {
    const n = this.p.length / 3,
      axis = b.clone().sub(a).normalize()
    const u = (Math.abs(axis.y) > 0.99 ? V(1, 0, 0) : V(0, 1, 0)).cross(axis).normalize(),
      v = axis.clone().cross(u)
    for (let j = 0; j < 2; j++) {
      for (let k = 0; k < 4; k++) {
        const q = (k * TAU) / 4,
          d = r * (1 - 0.74 * j)
        const p = (j ? b : a)
          .clone()
          .addScaledVector(u, d * cos(q))
          .addScaledVector(v, d * sin(q))
        this.p.push(p.x, p.y, p.z)
        this.uv.push(0, -1)
        if (j) {
          const i = n + k,
            l = n + ((k + 1) % 4)
          this.index.push(i, l, i + 4, l, l + 4, i + 4)
        }
      }
    }
  }
  // Paired leaflets on the secondary stalk of a flamboyant leaf.
  pinna(o: T.Vector3, a: number, len: number, lift: number) {
    if (this.distant) {
      this.blade(o, a, len, 0.042, lift, 0.024, 0.2, 2)
      return
    }
    const axis = V(len * cos(a), lift, len * sin(a))
    this.twig(o, o.clone().add(axis), 0.0034)
    for (let j = 1; j <= 6; j++) {
      const t = j / 6
      const node = o.clone().addScaledVector(axis, t)
      const span = 0.046 + 0.033 * sin(2.96 * t)
      for (const sign of [-1, 1]) {
        const angle = a + sign * (1.34 - 0.38 * t)
        const u = cos(angle),
          v = sin(angle)
        const n = this.p.length / 3
        const w = len * 0.069
        for (const [x, z] of [
          [0, 0],
          [0.49, -1],
          [0.54, 1],
          [1, 0],
        ]) {
          this.p.push(
            node.x + u * x * span - v * z * w,
            node.y + 0.009 * z * sign - 0.027 * x * x,
            node.z + v * x * span + u * z * w,
          )
          this.uv.push(x, 0.5 + 0.5 * z)
        }
        this.index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
      }
    }
  }
  blade(
    o: T.Vector3,
    a: number,
    len: number,
    w: number,
    lift: number,
    bend: number,
    twist: number,
    rows: number,
    floral = false,
  ) {
    const n = this.p.length / 3,
      u = cos(a),
      v = sin(a)
    // Preserve the blade outline and arch at a distance without the folded midrib.
    if (this.distant) {
      for (const [t, k] of [
        [0, 0],
        [0.34, -1],
        [0.34, 1],
        [0.71, -1],
        [0.71, 1],
        [1, 0],
      ]) {
        const x = t * len,
          z = k * w * (floral ? t + 0.36 : 0.9)
        this.p.push(
          o.x + u * x - v * z,
          o.y + lift * t + bend * sin(t * Math.PI) + twist * z * 0.4,
          o.z + v * x + u * z,
        )
        this.uv.push(t, 0.5 + 0.5 * k)
      }
      this.index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4, n + 3, n + 5, n + 4)
      return
    }
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      const width = floral
        ? Math.pow(Math.max(0.001, sin(Math.PI * t ** 1.6)), 0.51)
        : Math.pow(Math.max(0.001, sin(Math.PI * t ** 0.91)), 0.78)
      for (let k = -1; k <= 1; k++) {
        const across = w * width * k
        const along = t * len + (floral ? 0.017 * width * k * k : 0)
        const y =
          lift * t + bend * sin(t * Math.PI) + Math.abs(across) * 0.27 + across * twist * (1.5 * t - 0.4)
        this.p.push(o.x + u * along - v * across, o.y + y, o.z + v * along + u * across)
        this.uv.push(t, k * 0.5 + 0.5)
        if (j && k > -1) {
          const q = n + 3 * j + k + 1
          this.index.push(q - 4, q - 1, q, q - 4, q, q - 3)
        }
      }
    }
  }
  build() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}
export function banyanSpray(distant = false) {
  const b = new Sprig(distant)
  const axis = V(0.74, 0.08, 0.025)
  b.twig(V(), axis, 0.009)
  for (let j = 0; j < 6; j++) {
    const a = j === 5 ? 0 : (j % 2 ? 1 : -1) * (1.21 - 0.095 * j),
      r = 0.49 + 0.11 * sin(11 * j),
      dy = 0.19 * cos(43 * j) + 0.035
    const start = axis.clone().multiplyScalar(0.14 + 0.16 * j)
    const tip = start.clone().add(V(r * cos(a), dy, r * sin(a)))
    b.twig(start, tip, 0.0055)
    for (let k = 0; k < 8; k++) {
      const t = (k + 1) / 8,
        angle = a + (k === 7 ? 0 : (k % 2 ? 1 : -1) * (1.42 - 0.56 * t))
      const len = 0.135 + 0.058 * (0.5 + 0.5 * cos(61 * k + j)) + 0.026 * t
      const node = start.clone().lerp(tip, t)
      b.blade(
        node,
        angle,
        len,
        len * 0.29,
        len * (0.37 * sin(j * 35 + k * 8) - 0.31),
        0.031,
        0.7 * cos(13 * j + k),
        3,
      )
    }
  }
  return b.build()
}
export function featherSpray(distant = false) {
  const b = new Sprig(distant)
  for (let j = 0; j < 2; j++) {
    const a = (j - 0.5) * 0.95,
      tip = V(cos(a) * 0.91, 0.16 * sin(j * 4), sin(a) * 0.91)
    b.twig(V(), tip, 0.009)
    for (let k = 1; k <= 7; k++) {
      const t = k / 7
      for (const sign of [-1, 1]) {
        const l = 0.21 + 0.22 * sin(t * 2.99)
        b.pinna(
          tip.clone().multiplyScalar(t),
          a + sign * (1.15 - 0.3 * t),
          l,
          -0.075 + 0.078 * sin(21 * k),
        )
      }
    }
  }
  return b.build()
}
export function flameSpray(distant = false) {
  const b = new Sprig(distant)
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4,
      r = 0.255 * Math.sqrt(j / 6)
    const core = V(r * cos(a), 0.204 - r * 0.49, r * sin(a))
    b.twig(V(), core, 0.005)
    for (let i = 0; i < 5; i++) {
      const theta = (i * TAU) / 5 + j * 0.94
      b.blade(
        core,
        theta,
        0.115 + 0.027 * sin(theta * 7),
        0.057,
        0.059 + 0.079 * cos(theta + a),
        -0.021,
        0.38 * sin(i),
        4,
        true,
      )
    }
    if (!distant)
      for (let k = 0; k < 4; k++) b.blade(core, k * 2.4, 0.026, 0.007, 0.092, 0.012, 0, 2, true)
  }
  return b.build()
}
