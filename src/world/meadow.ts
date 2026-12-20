import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { R, TAU } from './shapes'
import { ground, stones, plots, solidAt, rockAt, stoneDiscs, outdoorBench, rotunda, wellX, wellZ } from './plan'
import { air, pigment, horizon } from './horizon'
import { trees, createMossyStoneMaterial } from './trees'
import { studySpecies } from '../flowers/study'
import { clover, grassMaterial, panicle, tussock, type Patch } from './grasses'

const { sin, cos, sqrt, abs, pow, min, max, hypot, sign } = Math
function blade(g: Patch, x: number, z: number, a: number, r: number, h: number, w: number) {
  const { pos, indices, attribute } = g,
    i = pos.length / 3
  const u = cos(a),
    v = sin(a)
  for (const [t, s] of [
    [0, -1],
    [0, 1],
    [0.62, -0.7],
    [0.62, 0.7],
    [1, 0],
  ]) {
    pos.push(x + u * r * t * t - v * s * w, h * t, z + v * r * t * t + u * s * w)
    attribute.push(t, R(-0.12, 0.12))
  }
  indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4)
}
// Distant meadow flowers use a single folded ribbon per leaf.
function anemone() {
  const g: Patch = { pos: [], indices: [], attribute: [] }
  blade(g, 0, 0, 0, 0.082, 0.405, 0.006)
  blade(g, 0.009, 0, -2, 0.112, 0.26, 0.024)
  blade(g, 0.01, 0, 1, 0.084, 0.215, 0.022)
  // Fold each lobe along the midrib and let light run towards the outer rim.
  for (let j = 0; j < 6; j++) {
    const a = (j * TAU) / 6,
      u = cos(a),
      v = sin(a),
      i = g.pos.length / 3
    const h = 0.02 + 0.017 * sin(j * 3.7)
    for (const [r, w, y, f] of [
      [0, 0, 0, 0],
      [0.048, -0.028, h, 0.61],
      [0.048, 0.026, h, 0.64],
      [0.083, -0.014, h + 0.01, 1],
      [0.079, 0.017, h + 0.01, 1],
      [0.057, 0, h - 0.011, 0.84],
    ]) {
      g.pos.push(0.082 + r * u - w * v, 0.405 + y - r * u * 0.39, r * v + w * u)
      g.attribute.push(f, 1)
    }
    g.indices.push(
      i,
      i + 1,
      i + 5,
      i,
      i + 5,
      i + 2,
      i + 1,
      i + 3,
      i + 5,
      i + 5,
      i + 3,
      i + 4,
      i + 4,
      i + 2,
      i + 5,
    )
  }
  const q = g.pos.length / 3
  g.pos.push(0.082, 0.429, 0)
  g.attribute.push(1, 2)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6
    g.pos.push(0.082 + 0.018 * cos(a), 0.413 - 0.006 * cos(a), 0.018 * sin(a))
    g.attribute.push(0, 2)
    g.indices.push(q, q + i + 1, q + 1 + ((i + 1) % 6))
  }
  return g
}
// Arching grass seed heads among the taller blades. Sample existing tufts
// so their roots respect the same paths, rocks and planting clearances.
function seedHead() {
  const g: Patch = { pos: [], indices: [], attribute: [] }
  const edge = (t: number) => 0.116 * t * t
  for (let i = 0; i <= 7; i++) {
    const t = i / 7
    g.pos.push(edge(t), t * 0.59, -0.003, edge(t), t * 0.59, 0.003)
    g.attribute.push(t, 0, t, 0)
    if (i) {
      const k = i * 2
      g.indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
    }
  }
  for (let i = 0; i < 14; i++) {
    const t = 0.71 + 0.021 * i,
      a = i * 2.4,
      x = edge(t),
      y = t * 0.59
    const k = g.pos.length / 3
    const u = cos(a),
      v = sin(a)
    g.pos.push(
      x,
      y,
      0,
      x + 0.017 * u,
      y + 0.018,
      0.017 * v,
      x + 0.022 * u - 0.008 * v,
      y + 0.032,
      0.022 * v + 0.008 * u,
      x + 0.039 * u,
      y + 0.062,
      0.039 * v,
    )
    g.attribute.push(0.14, 3, 0.56, 3, 0.72, 3, 1, 3)
    g.indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
  }
  return g
}
// High-resolution white meadow flowers carry a folded bowl, lobed rim, and pollen crown.
function wildBloom() {
  const g = anemone()
  g.pos.length = g.attribute.length = g.indices.length = 0
  for (let j = 0; j <= 7; j++) {
    const t = j / 7,
      k = j * 2
    for (const side of [-1, 1]) {
      g.pos.push(0.082 * t * t, 0.405 * t, side * (0.0048 - 0.0021 * t))
      g.attribute.push(t, 0.018)
    }
    if (j) g.indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
  }
  for (let l = 0; l < 4; l++) {
    const a = l * 2.4 + 0.86,
      u = cos(a),
      v = sin(a),
      t = (l + 1) / 7
    for (let j = 0; j <= 5; j++) {
      const s = j / 5,
        r = s * (0.146 - 0.017 * l)
      const w = 0.022 * (0.02 + sin(Math.PI * s))
      const k = g.pos.length / 3
      for (const side of [-1, 1]) {
        g.pos.push(
          0.082 * t * t + u * r - v * w * side,
          0.405 * t + 0.086 * s + 0.04 * sin(Math.PI * s) + 0.32 * w * side,
          r * v + u * w * side,
        )
        g.attribute.push(s, 0.085 * side)
      }
      if (j) g.indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
    }
  }
  for (let j = 0; j < 6; j++) {
    const first = g.pos.length / 3,
      angle = (TAU * j) / 6
    for (let k = 0; k <= 6; k++) {
      const t = k / 6
      for (let l = -2; l <= 2; l++) {
        const u = l / 2
        const width = 0.029 * pow(max(0.001, sin(Math.PI * t ** 1.23)), 0.53)
        const r = 0.004 + t * (0.078 + 0.008 * sin(11 * j)) - 0.003 * t ** 4 * (1 - u * u)
        const x = r * cos(angle) - u * width * sin(angle),
          z = r * sin(angle) + u * width * cos(angle)
        const lift =
          t * (0.018 + 0.012 * sin(j * 3.7)) +
          0.009 * t * t +
          0.31 * width * u * u +
          0.003 * sin(7 * t + j)
        g.pos.push(0.082 + x, 0.405 + lift - 0.39 * x, z)
        g.attribute.push(0.18 + 0.82 * t, 1.0 + u * 0.19)
        if (k > 0 && l > -2) {
          const i = g.pos.length / 3 - 1
          g.indices.push(i - 6, i - 5, i - 1, i - 1, i - 5, i)
        }
      }
    }
  }
  for (let j = 0; j < 20; j++) {
    const r = 0.017 * sqrt(j / 20),
      x = r * cos(2.4 * j),
      z = r * sin(2.4 * j),
      i = g.pos.length / 3
    const y = 0.416 - 0.39 * x
    g.pos.push(0.082 + x, y + 0.014 - r * 0.35, z)
    g.attribute.push(0.95, 2)
    for (let k = 0; k < 5; k++) {
      const a = (TAU * k) / 5
      g.pos.push(0.082 + x + 0.006 * cos(a), y - 0.005, z + 0.006 * sin(a))
      g.attribute.push(0.12, 2)
      g.indices.push(i, i + k + 1, i + 1 + ((k + 1) % 5))
    }
  }
  return g
}
const closeFlower = wildBloom()
// Keep the path narrow, with a soft transition into the full-height meadow.
const gardenPath = `
float track(vec2 p){
 float trail=abs(p.x-.27*sin(p.y*.57)-.12*sin(p.y*.94));
 float mainPath=(1.-smoothstep(.32,1.21,trail))*smoothstep(-29.,-22.,p.y)*(1.-smoothstep(-8.,-6.4,p.y));
 float approach=distance(p,vec2(0.,clamp(p.y,${wellZ},-.9)));
 float spur=distance(p,vec2(clamp(p.x,${wellX},0.),${wellZ}));
 return max(mainPath,1.-smoothstep(.26,.78,min(approach,spur)));
}
`
const fieldMaterial = new T.ShaderMaterial({
  side: T.DoubleSide,
  uniforms: air,
  vertexShader:
    pigment +
    gardenPath +
    `
 attribute vec4 root;attribute vec2 dye;
 varying vec3 color; varying vec2 petal;
 void main(){
 petal=dye;float a=root.w*831.;
 mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
 vec3 offset=position*abs(root.w);
 // Shorter growth along the central footpath keeps paws and small birds visible.
 float path=track(root.xz);
 offset.y*=mix(.32,1.,max(smoothstep(1.,2.35,abs(root.x)),smoothstep(-6.,-4.,root.z)))*(1.-.95*path);
 offset.xz=rot*offset.xz;
 float wave=breezeAt(root.xz,time);
 float bend=offset.y*offset.y*(wave+.104*sin(time*3.58+a));
 offset.xz+=vec2(.45,.18)*bend;
 offset.y-=.062*abs(bend);
 vec3 p=root.xyz+offset;
 float variation=.5*n(root.xz*.59)+.31*n(root.xz*3.)+.19*fract(a);
 float t=dye.x;
 vec3 leaf=mix(vec3(.026,.062,.034),vec3(.161,.245,.074),clamp(variation*.98+t*.48+dye.y-.33,0.,1.));
 float gold=smoothstep(.52,.83,variation);
 color=leaf*(.28+.98*t)+vec3(.146,.101,.029)*t*t*(.22+gold);
 color*=.86+.23*abs(cos(a))+.08*wave;
 if(dye.y>.5){
 vec3 milk=mix(vec3(.381,.435,.66),vec3(.9,.89,.773),smoothstep(.28,.62,variation+.07));
 color=dye.y>1.5?mix(vec3(.42,.125,.012),vec3(1.24,.61,.075),t):mix(vec3(.23,.19,.085),milk,sqrt(t));
 color*=(.64+.37*fract(a*4.))*(dye.y>1.5?1.:1.+.69*(dye.y-1.));
 if(dye.y>2.5)color=mix(vec3(.143,.159,.039),vec3(.79,.56,.21),t)*(.87+.22*variation+.73*(dye.y-3.));
 if(dye.y>3.5){
   color=mix(vec3(.019,.079,.053),vec3(.129,.257,.063),variation*.66+t*.47);
   color*=.78+.65*t+.82*(dye.y-4.);
 }
 }
 float gap=distance(cameraPosition,p);
 if(dye.y>.5 && dye.y<3.5)color*=mix(.81,.50,smoothstep(2.,13.,gap));
 color=tint(color);
 color=mix(color,tint(vec3(.39,.547,.6)),smoothstep(9.,48.,gap)*.59);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
  fragmentShader: `varying vec3 color; varying vec2 petal;
 void main(){
   float vein=sin((petal.y-1.)*128.+petal.x*2.);
   float mask=(1.-smoothstep(.01,.04,fwidth(petal.y)))*step(.6,petal.y)*step(petal.y,1.4);
   float s=(petal.y-4.)*4.;
   float fw=fwidth(s);
   float mark=1.-smoothstep(.027,.089+fw,abs(petal.x-.58-.15*abs(s)));
   float rib=1.-smoothstep(.019,.07+fw,abs(s));
   float clover=step(3.5,petal.y)*(1.-smoothstep(.11,.58,fw));
   float brush=sin((petal.y-1.)*52.+.84*sin(petal.x*5.));
   vec3 c=color*(1.+mask*(.087*vein+.103*brush-.32*(1.-petal.x)));
   c+=clover*color*(mark*vec3(.51,.4,.47)+.38*rib);
   gl_FragColor=vec4(c,1.);
 }`,
})
const greens = grassMaterial(gardenPath)
export const densitySetting = { value: 1 }
// Each tile has its own roots, but shares the same blade buffers at a given detail level.
const templates = new WeakMap<Patch, T.BufferGeometry>()
function template(shape: Patch) {
  let model = templates.get(shape)
  if (!model) {
    model = new T.BufferGeometry()
    model.setAttribute('position', new T.Float32BufferAttribute(shape.pos, 3))
    model.setAttribute('dye', new T.Float32BufferAttribute(shape.attribute, 2))
    if (shape.profile) model.setAttribute('profile', new T.Float32BufferAttribute(shape.profile, 4))
    model.setIndex(shape.indices)
    templates.set(shape, model)
  }
  return model
}

function scatter(parent: T.Group, g: Patch, roots: number[], flower = false) {
  if (!roots.length) return
  const band = new T.LOD()
  const sites = new T.InstancedBufferAttribute(new Float32Array(roots), 4)
  const bounds = new T.Box3()
  for (let i = 0; i < roots.length; i += 4)
    bounds.expandByPoint(new T.Vector3(roots[i], roots[i + 1], roots[i + 2]))
  const sphere = bounds.expandByScalar(1.13).getBoundingSphere(new T.Sphere())
  const center = sphere.center
  band.position.copy(center)
  const levels: [Patch, number][] =
    g.near && g.middle
      ? [
          [g.near, 0],
          [g.middle, 7.8],
          [g, 14.5],
        ]
      : flower
        ? [
            [closeFlower, 0],
            [g, 7.8],
          ]
        : g.near
          ? [
              [g.near, 0],
              [g, 8],
            ]
          : [[g, 0]]
  for (const [shape, cutoff] of levels) {
    const geo = new T.InstancedBufferGeometry()
    const model = template(shape)
    for (const [name, buffer] of Object.entries(model.attributes)) geo.setAttribute(name, buffer)
    geo.setAttribute('root', sites)
    geo.setIndex(model.index)
    geo.instanceCount = sites.count
    geo.boundingSphere = sphere
    const mesh = new T.Mesh(geo, shape.profile ? greens : fieldMaterial)
    mesh.onBeforeRender = (_renderer, _scene, cam) => {
      const far = T.MathUtils.smoothstep(cam.position.distanceTo(center), 9, 36)
      geo.instanceCount = Math.round(
        sites.count * (1 - far * (flower ? 0.52 : 0.84)) * densitySetting.value,
      )
    }
    mesh.position.copy(center).negate()
    band.addLevel(mesh, cutoff, 0.12)
  }
  if (g === cloverPatch) band.addLevel(new T.Group(), 10, 0.14)
  parent.add(band)
}

/**
 * Sculpts an angular stratified granite/limestone boulder with sharp geological fracture planes,
 * stepped horizontal strata shelves, undercut base, and beveled crags.
 */
function sculptStratifiedRock(seed: number, detail: number, flatTop = 0.25): T.BufferGeometry {
  const raw = new T.IcosahedronGeometry(1, [0, 3, 8, 17][detail])
  raw.deleteAttribute('normal')
  raw.deleteAttribute('uv')
  const geo = mergeVertices(raw, 0.00001)
  raw.dispose()
  const p = geo.attributes.position

  // Deterministic set of 7 cleavage/fracture planes for crisp angular facets
  const planes: Array<[number, number, number, number]> = []
  let s = (seed * 2654435761) >>> 0
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
  for (let k = 0; k < 7; k++) {
    const theta = next() * TAU
    const phi = (next() - 0.35) * 1.45
    const nx = cos(theta) * cos(phi)
    const ny = sin(phi)
    const nz = sin(theta) * cos(phi)
    const cut = 0.72 + next() * 0.26
    planes.push([nx, ny, nz, cut])
  }

  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i)
    let y = p.getY(i)
    let z = p.getZ(i)

    // 1. Broad anisotropic geological massing
    const n1 = sin(x * 3.1 + z * 2.4 + seed * 1.7) * 0.14 + cos(y * 2.7 - x * 2.2 + seed) * 0.11
    const n2 = sin(x * 7.8 - y * 6.1 + z * 5.4 + seed * 3.1) * 0.055
    const n3 = cos(x * 15.2 + y * 13.7 - z * 12.9) * 0.022
    const disp = 1 + n1 + n2 + n3
    x *= disp
    y *= disp
    z *= disp

    // 2. Stepped horizontal sedimentary strata shelves
    const strataFreq = 4.6 + (seed % 3) * 0.8
    const strataPhase = y * strataFreq + 0.45 * sin(x * 2.3 + z * 2.1 + seed)
    const step = sin(strataPhase) * 0.065 + sin(strataPhase * 2.0) * 0.025
    const radialScale = 1 + step
    x *= radialScale
    z *= radialScale

    // 3. Undercut lower base + broader mossy shoulder above
    if (y < -0.18) {
      const pinch = 1 - min(0.28, (-y - 0.18) * 0.34)
      x *= pinch
      z *= pinch
    } else if (y > 0.38) {
      // Gently bevelled flat mossy top ledge
      y = 0.38 + (y - 0.38) * (1 - flatTop)
    }

    // 4. Crisp beveled geological fracture planes (cleavage facets)
    for (let k = 0; k < planes.length; k++) {
      const [nx, ny, nz, cut] = planes[k]
      const d = x * nx + y * ny + z * nz
      if (d > cut) {
        const excess = d - cut
        const shaved = excess * 0.68
        x -= nx * shaved
        y -= ny * shaved
        z -= nz * shaved
      }
    }

    // 5. Subtle superquadric crag beveling
    const bevel = (val: number) => sign(val) * pow(abs(val), 0.92)
    p.setXYZ(i, bevel(x), bevel(y), bevel(z))
  }

  geo.computeVertexNormals()
  return geo
}

function boulders(root: T.Group, stoneMat: T.Material, grassPatch: Patch) {
  stoneDiscs.length = stones.length
  function fit(mesh: T.Mesh, radius: number) {
    const xyz = mesh.geometry.attributes.position
    mesh.updateMatrix()
    const point = new T.Vector3()
    let outer = 0
    for (let i = 0; i < xyz.count; i++) {
      point.fromBufferAttribute(xyz, i).applyMatrix4(mesh.matrix).sub(mesh.position)
      outer = Math.max(outer, point.x ** 2 + point.z ** 2)
    }
    mesh.scale.multiplyScalar(radius / Math.sqrt(outer))
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
  }
  function place(mesh: T.Mesh, r: number) {
    const { x, z } = mesh.position
    if (
      solidAt(x, z, r + 0.022) ||
      plots.some(
        (p) => (p.x - x) ** 2 + Math.min((p.z - z) ** 2, (p.z + 1.42 - z) ** 2) < (r + 0.364) ** 2,
      )
    )
      return
    fit(mesh, r)
    stoneDiscs.push({ x, z, r })
  }
  // Pre-build a small pool of varied high-detail sculpted rock archetypes
  const heroGeos = [
    sculptStratifiedRock(11, 3, 0.32),
    sculptStratifiedRock(29, 3, 0.24),
    sculptStratifiedRock(47, 3, 0.36),
    sculptStratifiedRock(73, 3, 0.28),
  ]
  const slabGeos = [
    sculptStratifiedRock(101, 2, 0.42),
    sculptStratifiedRock(137, 2, 0.35),
    sculptStratifiedRock(179, 2, 0.46),
  ]
  const cobbleGeo = sculptStratifiedRock(211, 1, 0.22)

  for (let sIdx = 0; sIdx < stones.length; sIdx++) {
    const [x, z, size] = stones[sIdx]
    const gy = ground(x, z)

    // 1. Main hero angular stratified granite boulder
    const hero = new T.Mesh(heroGeos[sIdx % heroGeos.length], stoneMat)
    hero.position.set(x, gy + size * 0.26, z)
    hero.rotation.set(R(-0.14, 0.14), R(0, TAU), R(-0.14, 0.14))
    hero.scale.set(size * R(0.92, 1.12), size * R(0.68, 0.94), size * R(0.82, 1.04))
    fit(hero, stoneDiscs[sIdx].r)

    // 2. 3–5 companion angular rock slabs leaning against the hero boulder
    const slabCount = 3 + (sIdx % 3)
    for (let j = 0; j < slabCount; j++) {
      const a = (j * TAU) / slabCount + R(-0.35, 0.35)
      const dist = size * R(1.52, 1.69)
      const sx = x + cos(a) * dist
      const sz = z + sin(a) * dist
      const slab = new T.Mesh(slabGeos[(sIdx + j) % slabGeos.length], stoneMat)
      const sc = size * R(0.276, 0.441)
      slab.position.set(sx, ground(sx, sz) + sc * 0.2, sz)
      slab.rotation.set(R(-0.28, 0.28), a + R(-0.6, 0.6), R(-0.28, 0.28))
      slab.scale.set(sc * R(0.85, 1.25), sc * R(0.48, 0.85), sc * R(0.75, 1.15))
      place(slab, sc)
    }

    // 3. 4–6 mossy talus cobbles scattered in the immediate apron
    const cobbleCount = 4 + (sIdx % 3)
    for (let c = 0; c < cobbleCount; c++) {
      const a = R(0, TAU)
      const dist = size * R(1.34, 1.92)
      const cx = x + cos(a) * dist
      const cz = z + sin(a) * dist
      const cobble = new T.Mesh(cobbleGeo, stoneMat)
      const sc = size * R(0.14, 0.26)
      cobble.position.set(cx, ground(cx, cz) + sc * 0.14, cz)
      cobble.rotation.set(R(0, TAU), R(0, TAU), R(0, TAU))
      cobble.scale.set(sc * R(0.85, 1.3), sc * R(0.55, 0.85), sc * R(0.8, 1.2))
      place(cobble, sc)
    }

    // 4. Lush grass/fern tufts hugging the mossy rock crevices
    const creviceTufts: number[] = []
    for (let t = 0; t < 12; t++) {
      const a = (t * TAU) / 12 + R(-0.25, 0.25)
      const dist = size * R(0.76, 1.32)
      const tx = x + cos(a) * dist
      const tz = z + sin(a) * dist
      if (rockAt(tx, tz, 0.022)) continue
      creviceTufts.push(tx, ground(tx, tz) - 0.04, tz, R(1.12, 1.65))
    }
    scatter(root, grassPatch, creviceTufts)
  }
}

function breeze(root: T.Group) {
  const shape = new T.PlaneGeometry(0.094, 0.041, 5, 3)
  const v = shape.attributes.position
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i) / 0.047
    v.setXYZ(i, v.getX(i), v.getY(i) * (1 - x * x * 0.83), 0.016 * x * x + v.getY(i) * 0.22 * x)
  }
  const dust = new T.InstancedMesh(
    shape,
    new T.ShaderMaterial({
      uniforms: air,
      side: T.DoubleSide,
      vertexShader:
        pigment +
        `
 varying vec3 c;
 void main(){
 vec3 s=instanceMatrix[3].xyz;
 float a=time*(1.32+fract(s.x))+s.z;
 vec3 p=position;
 p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;
 p.xy=mat2(cos(a*.44),sin(a*.44),-sin(a*.44),cos(a*.44))*p.xy;
 s.x=mod(s.x+time*(.74+.46*fract(s.y)),68.)-34.;
 s.y=mod(s.y-time*.23,11.)+.34*sin(a*.84);
 s.z+=.59*cos(a*.41);
 c=tint(vec3(1.6,1.74,1.85))*(.87+.22*sin(a));
 if(phase>1.5){
  float firefly=pow(.5+.5*sin(a*.71),2.);
  c=vec3(4.,3.73,1.4)*firefly;
  s.y=.42+mod(s.y,4.2)+.23*sin(a);
  p*=vec3(.39,.76,.56)*(.61+.78*firefly);
 }
 // Let the particle fade out at the eaves, before it can cross the cottage.
 vec3 edge=abs(s-vec3(0.,3.,4.))-vec3(5.12,3.61,5.22);
 p*=smoothstep(0.,.48,max(max(edge.x,edge.y),edge.z));
 p*=smoothstep(1.84,2.2,length(s.xz-vec2(${wellX},${wellZ})));
 gl_Position=projectionMatrix*viewMatrix*vec4(s+p,1.);
 }`,
      fragmentShader: `varying vec3 c; void main(){gl_FragColor=vec4(c,1.);}`,
    }),
    420,
  )
  for (let i = 0; i < dust.count; i++)
    dust.setMatrixAt(i, new T.Matrix4().makeTranslation(R(0, 68), R(0, 11), R(-44, 26)))
  dust.frustumCulled = false
  root.add(dust)
}

const cloverPatch = clover()
export function meadow(root: T.Group) {
  const studyBeds = plots.filter((p) => studySpecies(p.id))
  horizon(root)

  // 1. Expanded 360° rolling hills terrain mesh (120 x 120, 240 x 240 segments)
  const land = new T.PlaneGeometry(120, 120, 240, 240).rotateX(-Math.PI * 0.5).translate(0, 0, -8)
  const v = land.attributes.position
  for (let i = 0; i < v.count; i++) v.setY(i, ground(v.getX(i), v.getZ(i)) - 0.024)
  root.add(
    new T.Mesh(
      land,
      new T.ShaderMaterial({
        uniforms: air,
        vertexShader: `
 varying vec3 world;
 void main(){world=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
 `,
        fragmentShader:
          pigment +
          gardenPath +
          `
 varying vec3 world;
 void main(){
 vec2 p=world.xz;
 float base=wash(p*.62);
 float speck=wash(p*14.);
 float d=distance(cameraPosition,world);
 vec3 c=mix(vec3(.019,.042,.021),vec3(.142,.192,.051),smoothstep(.22,.72,base*.63+.37*speck));
 // Broken strokes in the moss beneath the grass, fading before the path blend.
 if(d<7.){
   vec2 q=mat2(.85,.53,-.53,.85)*p;
   float leaf=n(q*vec2(108.,23.)+2.*speck);
   float moss=n((q.yx+.12*q)*vec2(81.,39.));
   float nearField=1.-smoothstep(2.,7.,d);
   c*=1.+nearField*(.52*(moss-.5)+.43*(leaf-.5)-.13);
   c+=vec3(.057,.064,.016)*nearField*smoothstep(.72,.91,leaf)*moss;
 }
 // Subtle warm earthen stone-path tint at front & back cottage entries + well apron
 float frontPath=(1.-smoothstep(.65,1.45,abs(p.x)))*(1.-smoothstep(8.2,12.5,p.y))*smoothstep(6.8,7.9,p.y);
 float wellApron=1.-smoothstep(1.1,1.94,length(p-vec2(${wellX},${wellZ})));
 float worn=smoothstep(.12,.96,track(p)+frontPath+wellApron+.57*(speck-.5)+.39*(base-.5));
 float grit=n(p*112.);
 float pebble=smoothstep(.71,.86,n(p*25.)+.09*grit);
 vec3 earth=mix(vec3(.093,.064,.035),vec3(.361,.283,.16),speck*.65+.42*base);
 earth*=.69+.59*grit+.35*pebble;
 c=mix(c,earth,worn);
 c+=smoothstep(12.,30.,d)*(.4+base)*vec3(.061,.083,.036);
 c=mix(c,vec3(.42,.59,.69),smoothstep(9.,52.,d)*.67);
 gl_FragColor=vec4(tint(c),1.);
 }`,
      }),
    ),
  )

  // 2. Full 360° lush grass & wildflower scatter tiles out to radius ~44m
  const grass = tussock(),
    white = anemone(),
    ears = seedHead()
  ears.near = panicle()
  const stoneMat = createMossyStoneMaterial()
  boulders(root, stoneMat, grass)
  for (let ix = -8; ix < 8; ix++) {
    for (let iz = -9; iz < 6; iz++) {
      const tileCx = (ix + 0.5) * 6
      const tileCz = (iz + 0.5) * 6
      const tileDist = hypot(tileCx, tileCz + 10)
      if (tileDist > 48) continue

      const tufts: number[] = [],
        flowers: number[] = []
      // Reduce the sampling budget on the outer rings of the garden.
      const samples = tileDist < 22 ? 1280 : tileDist < 34 ? 760 : 420
      const grassCutoff = Math.round(samples * 0.48)

      for (let i = 0; i < samples; i++) {
        const x = (ix + R()) * 6,
          z = (iz + R()) * 6
        const dist = hypot(x, z + 10)
        if (dist > 44.5) continue

        // Keep circular rotunda interior & exterior wall perimeter strictly clean
        const rotDist = hypot(x - rotunda.cx, z - rotunda.cz)
        if (rotDist < rotunda.outerR + 0.55) continue
        // Keep outdoor florist workbench patio & chair clearing completely free of grass and flowers
        if (hypot((x - outdoorBench.x) / 2.25, (z - outdoorBench.z) / 1.75) < 1.0) continue
        // Keep front & back entry stone pathways and well apron clean
        if (abs(x) < 1.1 && z >= 7.7 && z < 11.4) continue
        if (x > 0.78 && x < 2.32 && z > -2.4 && z <= 0.05) continue
        if (hypot(x - wellX, z - wellZ) < 1.52 || solidAt(x, z, i < grassCutoff ? 0.044 : 0.118)) continue

        let density = min(1, max(0, (44.5 - dist) / 14))
        // Gently feather grass right next to circular rotunda eaves
        if (rotDist < rotunda.outerR + 1.15) density *= 0.35
        if (R() > density) continue

        const y = ground(x, z) - 0.055
        const patch =
          0.51 +
          0.17 * sin(x * 1.21 + sin(z * 1.87)) +
          0.17 * cos(z * 1.89 + 0.42 * x) +
          0.12 * cos(x * 3.7 + z * 0.88)
        const b = R(0.77, 1.37) + patch * 0.23
        if (i < grassCutoff) tufts.push(x, y, z, b)
        else if (R() < 0.09 + patch * 0.66) {
          const size = R(0.61, 1.02) + patch * 0.23
          const mass = T.MathUtils.smoothstep(patch, 0.37, 0.77)
          if (patch > 0.42 || i % 5 === 0) flowers.push(x, y, z, size * (0.55 + 0.45 * mass))
        }
      }
      // Shorten surrounding growth gradually without consuming random numbers
      // or shifting any meadow plants between the two versions.
      for (const bed of studyBeds) {
        if (abs(bed.x - tileCx) > 5 || abs(bed.z - tileCz) > 5) continue
        for (const roots of [tufts, flowers]) {
          for (let j = 0; j < roots.length; j += 4) {
            const d = hypot(roots[j] - bed.x, roots[j + 2] - bed.z)
            const fade = T.MathUtils.smoothstep(d, 0.52, 1.75)
            roots[j + 3] *= T.MathUtils.lerp(roots === tufts ? 0.79 : 0.48, 1, fade)
          }
        }
      }
      scatter(root, grass, tufts)
      if (tileDist < 30) {
        const heads: number[] = []
        const leaves: number[] = []
        for (let i = 0; i < tufts.length; i += 4 * 11) {
          const x = tufts[i],
            z = tufts[i + 2]
          if (Math.sin(x * 0.82 + z * 0.55) + Math.cos(z * 0.94) > 0.25)
            heads.push(x, tufts[i + 1], z, tufts[i + 3] * 0.8)
        }
        // Clover likes pockets in the shorter grass. Pick a subset of the
        // same valid sites so it never invades the shop, bench or well.
        for (let i = 0; i < tufts.length; i += 4 * 3) {
          const x = tufts[i],
            z = tufts[i + 2]
          if (sin(x * 1.54 + z * 0.92) + cos(z * 2.09) > 0.02)
            leaves.push(x, tufts[i + 1], z, 0.73 + 0.41 * tufts[i + 3])
        }
        scatter(root, cloverPatch, leaves)
        scatter(root, ears, heads)
      }
      scatter(root, white, flowers, true)
    }
  }

  // 3. Ultra-detailed stratified mossy boulders, majestic Banyan/Flamboyant trees, Frieren ruins & breeze
  trees(root, stoneMat)
  breeze(root)
}
