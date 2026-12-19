import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  PI = Math.PI,
  TAU = 2 * PI,
  up = V(0, 1)
let seed = 88331
export const R = (a = 0, b = 1) =>
  a + (b - a) * ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
export const pick = <A>(a: A[]) => a[Math.floor(R(0, a.length))]
export function put<A extends T.Object3D>(p: T.Object3D, o: A, x = 0, y = 0, z = 0) {
  o.position.set(x, y, z)
  p.add(o)
  return o
}
export const group = (p: T.Object3D, x = 0, y = 0, z = 0) => put(p, new T.Group(), x, y, z)
const geo = new Map<string, T.BufferGeometry>(),
  mats = new Map<string, T.Material>()
export function cached(k: string, f: () => T.BufferGeometry) {
  if (!geo.has(k)) geo.set(k, f())
  return geo.get(k)!
}
function texture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const a = c.getContext('2d')!
  a.fillStyle = '#eedac0'
  a.fillRect(0, 0, 1024, 256)
  for (let j = 0; j < 2300; j++) {
    let y = R(0, 256),
      s = R(-840, 1000)
    a.beginPath()
    a.moveTo(s, y)
    a.lineWidth = R(0.3, 2.8)
    for (let i = s; i < s + 880; i += 10)
      a.lineTo(i, y + Math.sin(i * 0.017 + y * 0.08) * 2 + Math.cos(0.007 * i) * 3 + R(-0.5, 0.5))
    a.strokeStyle = R() < 0.5 ? 'rgba(83,36,11,.082)' : 'rgba(255,249,224,.14)'
    a.stroke()
  }
  for (let j = 0; j < 7; j++) {
    const x = R(0, 1024),
      y = R(0, 256)
    a.save()
    a.translate(x, y)
    a.scale(R(4, 9), 1)
    for (let k = 1; k < 22; k++) {
      a.beginPath()
      a.ellipse(0, 0, k * 1.147, k * 0.63, 0.047 * Math.cos(k * 0.24), 0, TAU)
      a.lineWidth = R(0.16, 1.37)
      a.strokeStyle = k % 3 ? '#6947301a' : '#ffeed71f'
      a.stroke()
    }
    a.restore()
  }
  // Break the long grain into fibres, pores, and darker latewood bands.
  const image = a.getImageData(0, 0, c.width, c.height)
  const pixels = image.data
  let local = 217
  const random = () => (local = (Math.imul(local, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let y = 0; y < c.height; y++) {
    let streak = 0
    for (let x = 0; x < c.width; x++) {
      const i = 4 * (y * c.width + x)
      const arc = y + 1.9 * Math.sin(x * 0.017 + y * 0.08) + 3 * Math.cos(0.007 * x)
      const ring = Math.sin(arc * 0.51 + 0.59 * Math.cos(arc * 0.63))
      streak = 0.86 * streak + (random() - 0.5) * 6
      const grain = streak + 9 * (random() - 0.5) + ring * 5 - 16 * Math.max(0, ring) ** 8
      for (let k = 0; k < 3; k++) pixels[i + k] += grain
    }
  }
  a.putImageData(image, 0, 0)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
const wood = texture()
// Layered lime wash and mineral pores, generated once and filtered at glancing angles.
function mineralMap() {
  const w = 1024,
    data = new Uint8Array(w * w * 4)
  let seed = 11
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const sum = new Float32Array(w * w)
  for (let n = 4; n <= w; n *= 2) {
    const field = Float32Array.from({ length: n * n }, () => rand() - 0.5)
    const strength = 27 * (n === w ? 1.41 : n < 32 ? 0.43 : 1)
    for (let y = 0; y < w; y++) {
      const v = (y * n) / w,
        a = Math.floor(v),
        b = (a + 1) % n,
        t = v - a
      for (let x = 0; x < w; x++) {
        const u = (x * n) / w,
          c = Math.floor(u),
          d = (c + 1) % n,
          s = u - c
        const l = field[a * n + c] * (1 - s) + field[a * n + d] * s
        const r = field[b * n + c] * (1 - s) + field[b * n + d] * s
        sum[y * w + x] += (l * (1 - t) + r * t) * strength
      }
    }
  }
  for (let i = 0; i < sum.length; i++) {
    const c = Math.min(255, 223 + sum[i] * 0.94)
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = c
    data[i * 4 + 3] = 255
  }
  const t = new T.DataTexture(data, w, w)
  t.generateMipmaps = true
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}
const lime = mineralMap()
export function mat(c: string) {
  if (!mats.has(c)) {
    const col = c.slice(-7),
      k = c[0]
    const m =
      k === '!'
        ? new T.MeshBasicMaterial({ color: col })
        : k === '~'
          ? new T.MeshPhysicalMaterial({
              color: col,
              roughness: 0.23,
              clearcoat: 0.85,
              clearcoatRoughness: 0.13,
            })
          : new T.MeshStandardMaterial({
              color: col,
              roughness: k === '@' ? 0.31 : k === 'w' ? 0.92 : 0.94,
              metalness: k === '@' ? 0.42 : 0,
              map: k === 'w' ? wood : k === 's' ? lime : null,
              roughnessMap: k === 'w' ? wood : k === 's' ? lime : null,
              bumpMap: k === 'w' ? wood : k === 's' ? lime : null,
              bumpScale: k === 's' ? 0.005 : 0.003,
            })
    mats.set(c, m)
  }
  return mats.get(c)!
}
export function obj(p: T.Object3D, g: T.BufferGeometry, c: string | T.Material, x = 0, y = 0, z = 0) {
  let o = put(p, new T.Mesh(g, typeof c === 'string' ? mat(c) : c), x, y, z)
  o.castShadow = o.receiveShadow = true
  return o
}
export function box(
  p: T.Object3D,
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rounded = false,
) {
  const vertical = c[0] === 'w' && h > Math.max(w, d)
  let o = obj(
    p,
    cached((rounded ? 'round' : 'box') + (vertical ? '-post' : ''), () => {
      const g = rounded ? new RoundedBoxGeometry(1, 1, 1, 1, 0.052) : new T.BoxGeometry()
      if (vertical) {
        const uv = g.attributes.uv
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i))
      }
      return g
    }),
    c,
    x,
    y,
    z,
  )
  o.scale.set(w, h, d)
  return o
}
export function orb(
  p: T.Object3D,
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
  rough = false,
) {
  let o = obj(
    p,
    cached(rough ? 'pebble' : 'ball', () =>
      rough ? new T.IcosahedronGeometry(1, 2) : new T.SphereGeometry(1, 20, 14),
    ),
    c,
    x,
    y,
    z,
  )
  o.scale.set(w, h, d)
  return o
}
export function cyl(
  p: T.Object3D,
  c: string,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  b = r,
  n = 20,
) {
  const k = Math.round((b / r) * 100) / 100
  let o = obj(
    p,
    cached('c' + k + ':' + n, () => new T.CylinderGeometry(1, k, 1, n)),
    c,
    x,
    y,
    z,
  )
  o.scale.set(r, h, r)
  return o
}
export function bar(p: T.Object3D, c: string, a: T.Vector3, b: T.Vector3, r: number, end = r) {
  let mid = a.clone().lerp(b, 0.5),
    o = cyl(p, c, mid.x, mid.y, mid.z, end, a.distanceTo(b), r, 9)
  o.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
  return o
}
export function ring(p: T.Object3D, c: string, x: number, y: number, z: number, r: number, t: number) {
  const k = Math.round((t / r) * 100) / 100
  let o = obj(
    p,
    cached('r' + k, () => new T.TorusGeometry(1, k, 7, 36)),
    c,
    x,
    y,
    z,
  )
  o.scale.setScalar(r)
  o.rotation.x = PI / 2
  return o
}
export function tube(p: T.Object3D, c: string, points: number[][], r: number) {
  const g = new T.TubeGeometry(new T.CatmullRomCurve3(points.map((a) => V(...a))), 18, r, 7)
  return obj(p, g, c)
}
export function lathe(p: T.Object3D, c: string, pts: number[][]) {
  const g = cached(
    'v' + pts.flat().join(','),
    () =>
      new T.LatheGeometry(
        pts.map((a) => new T.Vector2(a[0], a[1])),
        52,
      ),
  )
  return obj(p, g, c)
}
// Flatten repeated rigid details into instanced draws. Interactive groups remain separate.
export function batch(root: T.Group) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  const buckets = new Map<string, T.Mesh[]>()
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh) return
    const m = o.material as T.MeshStandardMaterial
    if (![...mats.values()].includes(m)) return
    const k = o.geometry.uuid + m.type + (m.map?.uuid ?? '') + m.metalness + o.castShadow
    if (!buckets.has(k)) buckets.set(k, [])
    buckets.get(k)!.push(o)
  })
  buckets.forEach((list) => {
    if (list.length < 2) return
    const m = (list[0].material as T.MeshStandardMaterial).clone()
    m.color.set(0xffffff)
    const mesh = new T.InstancedMesh(list[0].geometry, m, list.length)
    mesh.castShadow = list[0].castShadow
    mesh.receiveShadow = true
    list.forEach((o, i) => {
      mesh.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
      mesh.setColorAt(i, (o.material as T.MeshStandardMaterial).color)
      o.removeFromParent()
    })
    root.add(mesh)
  })
}
export const brass = '@#cba66c',
  walnut = 'w#82593e',
  oak = 'w#a17757',
  dark = 'w#553d32',
  pine = 'w#744328'
