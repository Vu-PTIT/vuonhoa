import * as T from 'three'
import { paintGlaze } from './finishes'
import { V, pick, R, TAU, group, tube, obj, cached, brass, ring, dark, cyl, orb } from './shapes'
import { Petals, botanic } from '../flowers/plant'
import { seasonLight } from './horizon'
const { sin, cos } = Math
const pottery: T.MeshPhysicalMaterial[] = []
function glaze(k: number) {
  if (pottery[k]) return pottery[k]
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 1024
  const ctx = c.getContext('2d')!
  const dye = ctx.createLinearGradient(0, 0, 0, 1024)
  dye.addColorStop(0, ['#143440', '#bdc7c4', '#6b3526'][k])
  dye.addColorStop(0.36, ['#326a71', '#e4e6e1', '#bb6544'][k])
  dye.addColorStop(0.74, ['#225058', '#efede4', '#9e5135'][k])
  dye.addColorStop(1, ['#132939', '#cccfc7', '#532920'][k])
  ctx.fillStyle = dye
  ctx.fillRect(0, 0, 2048, 1024)
  for (let j = 0; j < 1000; j++) {
    ctx.fillStyle = j % 2 ? '#25292512' : '#ede9d70e'
    ctx.fillRect(0, j + 3 * cos(j * 5), 2048, 1)
  }
  paintGlaze(ctx, k)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.RepeatWrapping
  map.anisotropy = 8
  return (pottery[k] = new T.MeshPhysicalMaterial({
    map,
    roughness: k === 2 ? 0.73 : 0.31,
    clearcoat: k === 2 ? 0.09 : 0.86,
    clearcoatRoughness: 0.18,
    bumpMap: map,
    bumpScale: k === 2 ? 0.013 : 0.005,
  }))
}
export function porcelain(parent: T.Group, i: number, profile: number[][], height = 0.7) {
  const geo = cached('porcelain' + i + ':' + height, () => {
    const curve = new T.CatmullRomCurve3(profile.map(([x, y]) => V(x, y)))
    const vase = height === 0.7
    const segments = vase ? 160 : 64
    const g = new T.LatheGeometry(
      curve.getPoints(vase ? 108 : 48).map((p) => new T.Vector2(p.x, p.y)),
      segments,
    )
    if (vase) {
      const v = g.attributes.position
      for (let j = 0; j < v.count; j++) {
        const y = v.getY(j)
        const a = g.attributes.uv.getX(j) * TAU
        const flare = Math.sin(Math.PI * T.MathUtils.clamp((y - 0.07) / 0.51, 0, 1)) ** 2
        const groove =
          i === 2
            ? 0.0026 * Math.sin(138 * y + 0.25 * Math.sin(a * 4))
            : 0.009 * Math.cos(a * (i === 1 ? 16 : 12)) * flare
        const r = 1 + groove
        v.setXYZ(j, v.getX(j) * r, y, v.getZ(j) * r)
      }
      g.computeVertexNormals()
      // The UV seam shares the same normal on both edges.
      const normals = g.attributes.normal
      const rows = v.count / (segments + 1)
      for (let j = 0; j < rows; j++) {
        const end = j + segments * rows
        const average = V()
          .fromBufferAttribute(normals, j)
          .add(V().fromBufferAttribute(normals, end))
          .normalize()
        for (const k of [j, end]) normals.setXYZ(k, average.x, average.y, average.z)
      }
    }
    for (let j = 0; j < g.attributes.uv.count; j++)
      g.attributes.uv.setY(j, g.attributes.position.getY(j) / height)
    return g
  })
  obj(parent, geo, glaze(i))
}
// The local +Z axis points away from the supporting wall. Petioles and
// blades grow outwards. A bounded envelope keeps the strands off adjacent fittings.
export function ivy(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  length: number,
  n: number,
  yaw = 0,
  spread = 0.16,
) {
  const g = group(parent, x, y, z)
  g.rotation.y = yaw
  g.name = 'ivy'
  const b = new Petals()
  for (let j = 0; j < n; j++) {
    const xx = (((j + 0.5) * 2) / n - 1) * spread
    const h = length * (0.63 + 0.34 * (0.5 + 0.5 * sin(j * 19.3 + x * 4)))
    const pos = (t: number) =>
      V(xx + 0.029 * sin(9 * t + j), -t * h, 0.025 + 0.031 * t + 0.018 * sin(10 * t + j * 5))
    tube(
      g,
      '#465433',
      Array.from({ length: 17 }, (_, i) => pos(i / 16).toArray()),
      0.004,
    )
    const count = Math.ceil(10 * h)
    for (let i = 0; i < count; i++) {
      const t = (i + 0.61) / (count + 0.42),
        node = pos(t)
      const dir = (i + j) % 2 ? 1 : -1
      const size = (0.105 + 0.031 * cos(j * 11 + i * 12.3)) * (1 - 0.27 * t)
      const origin = node.clone().add(V(dir * 0.021, -0.016, 0.019))
      const angle = dir * (0.56 + 0.43 * cos(j * 5 + i))
      const green = new T.Color(pick(['#305841', '#42683b', '#5d813c', '#518159', '#789950']))
      const curve = 0.14 + 0.16 * sin(i * 2.5 + j)
      b.patch(4, 3, (u, v) => {
        const d = (2 * Math.PI * u) / 2
        return [
          node
            .clone()
            .lerp(origin, v)
            .add(V(0.0026 * cos(d), 0.0026 * sin(d), 0)),
          green,
          0.28,
          2,
        ]
      })
      b.patch(12, 13, (u, v) => {
        const k = Math.abs(u)
        const lobe =
          1 +
          0.17 * Math.exp(-((v - 0.29) ** 2) / 0.013) -
          0.13 * Math.exp(-((v - 0.55) ** 2) / 0.022)
        const width = powSafe(sin(v * Math.PI), 0.69) * (0.62 - 0.36 * v) * lobe
        const w = u * width
        const step = v - 0.174 * k * k * Math.exp(-((v - 0.22) ** 2) / 0.054)
        const arch = 0.235 * sin(v * 3.13) + v * 0.35 + width * (k * 0.16 + curve * u)
        const at = origin
          .clone()
          .addScaledVector(
            V(sin(angle) * step + cos(angle) * w, -cos(angle) * step + sin(angle) * w, arch),
            size,
          )
        const tint = green.clone().multiplyScalar(0.64 + 0.51 * v + 0.14 * (1 - k))
        return [at, tint, 0.31 * (1 - v), 1]
      })
    }
  }
  obj(g, b.build(), botanic)
  return g
}
function powSafe(v: number, p: number) {
  return Math.pow(Math.max(0.00001, v), p)
}
// A depth-tested halo stays behind masonry when viewed through a doorway.
const lampMist = new T.ShaderMaterial({
  uniforms: { phase: seasonLight },
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  vertexShader: `
   varying vec2 q;
   void main(){
     q=uv*2.-1.;
     vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
     p.xy+=position.xy*length(modelMatrix[0].xyz);
     gl_Position=projectionMatrix*p;
   }`,
  fragmentShader: `
   uniform float phase;
   varying vec2 q;
   void main(){
     float falloff=exp(-6.8*dot(q,q))*(1.-smoothstep(.72,1.,length(q)));
     gl_FragColor=vec4(1.,.48,.116,falloff*(phase<.5?.062:phase<1.5?.157:.28));
   }`,
})
export function lampGlow(parent: T.Group, y: number, diameter: number) {
  const o = new T.Mesh(
    cached('lamp-halo', () => new T.PlaneGeometry()),
    lampMist,
  )
  o.position.y = y
  o.scale.setScalar(diameter)
  parent.add(o)
}
const shade = new T.ShaderMaterial({
  vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 coord;
 void main(){float glow=sin(coord.y*3.14159);float stripe=abs(sin(coord.x*43.9823));
 vec3 silk=mix(vec3(.40,.14,.035),vec3(2.24,1.19,.42),glow*glow*.87+.13*stripe);
 float arc=abs(abs(coord.y-.5)-.32+.035*cos(87.9646*coord.x));
 silk*=1.-.32*(1.-smoothstep(.002,.007,arc));
 gl_FragColor=vec4(silk*(.974+.026*cos(967.*coord.y)*exp(-340.*fwidth(coord.y))),1.);}`,
})
export function lantern(p: T.Group, x: number, y: number, z: number, cord = 1.46) {
  const g = group(p, x, y, z)
  g.name = 'pendant'
  lampGlow(g, 0, 2.08)
  const crown = 0.444
  if (cord < crown + 0.04) throw Error('Lantern too close to its support')
  const drop = cord - crown - 0.029
  cyl(g, dark, 0, crown + drop / 2, 0, 0.007, drop, 0.007, 12)
  cyl(g, brass, 0, cord - 0.023, 0, 0.043, 0.012, 0.027, 32)
  cyl(g, '@#543a2b', 0, cord - 0.0085, 0, 0.065, 0.017, 0.051, 32)
  ring(g, brass, 0, cord - 0.031, 0, 0.026, 0.003)
  const profile = Array.from(
    { length: 21 },
    (_, j) => new T.Vector2(0.106 + 0.109 * sin((j * Math.PI) / 20) ** 0.64, (j - 10) * 0.031),
  )
  obj(
    g,
    cached('lantern', () => new T.LatheGeometry(profile, 56)),
    shade,
  )
  const iron = '@#674937'
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7
    tube(
      g,
      iron,
      profile.map((pt) => [(pt.x + 0.002) * sin(a), pt.y, (pt.x + 0.002) * cos(a)]),
      0.005,
    )
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const a = (TAU * (i + 0.5)) / 14
      const stamp = orb(g, brass, 0.133 * cos(a), sign * 0.322, 0.133 * sin(a), 0.006, 0.011, 0.006)
      stamp.rotation.z = 0.14 * sign
    }
    ring(g, brass, 0, sign * 0.309, 0, 0.122, 0.004)
    ring(g, brass, 0, 0.296 * sign, 0, 0.139, 0.008)
    cyl(g, iron, 0, 0.323 * sign, 0, 0.132, 0.047, 0.12, 32)
    ring(g, brass, 0, 0.346 * sign, 0, 0.117, 0.006)
    cyl(g, iron, 0, 0.37 * sign, 0, 0.06, 0.045, 0.05)
    orb(g, brass, 0, 0.413 * sign, 0, 0.031)
  }
  cyl(g, brass, 0, -0.499, 0, 0.005, 0.16)
  orb(g, '~#3c7872', 0, -0.559, 0, 0.025, 0.053, 0.025)
  return g
}
