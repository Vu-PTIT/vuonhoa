import * as T from 'three'
import { PI, TAU, group, obj, box, cyl, orb, ring, tube, brass, dark } from './shapes'
import { ivy } from './craft'
import { rotunda } from './plan'

export interface SpatialPortal {
  group: T.Group
  update: (t: number, dt: number) => void
  setRealm: (realmIndex: number) => void
  pulse: (strength?: number) => void
}

interface RealmPalette {
  core: T.Color
  mid: T.Color
  rim: T.Color
  accent: T.Color
}

// 4 ethereal worlds:
// 0: Thảo nguyên sao đêm (deep indigo / cyan starlight)
// 1: Thung lũng thu vàng (warm crimson / amber twilight)
// 2: Thành cổ sương sớm (emerald / celadon mist)
// 3: Bờ biển nắng mai (azure / peach sunlit shimmer)
const REALMS: RealmPalette[] = [
  {
    core: new T.Color('#142048'),
    mid: new T.Color('#2d72a6'),
    rim: new T.Color('#74ebfa'),
    accent: new T.Color('#ffe8ad'),
  },
  {
    core: new T.Color('#471828'),
    mid: new T.Color('#c25a34'),
    rim: new T.Color('#f7b552'),
    accent: new T.Color('#fff0bd'),
  },
  {
    core: new T.Color('#13352f'),
    mid: new T.Color('#398773'),
    rim: new T.Color('#8ee8cb'),
    accent: new T.Color('#e8ffef'),
  },
  {
    core: new T.Color('#194e7a'),
    mid: new T.Color('#5ca6cf'),
    rim: new T.Color('#ffc499'),
    accent: new T.Color('#fff6db'),
  },
]

const stonePale = 's#ccc3b0'
const stoneMid = 's#a69e8d'
const stoneDark = 's#7e7769'
const mossMat = '#566c45'
const rootWood = 'w#543d2b'

const VORTEX_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const VORTEX_FRAG = `
  uniform float uTime;
  uniform float uPulse;
  uniform vec3 uCore;
  uniform vec3 uMid;
  uniform vec3 uRim;
  uniform vec3 uAccent;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = m * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  // Signed distance inside a rounded-top gothic arch (vUv in [0,1]x[0,1])
  float archSdf(vec2 uv) {
    // Aspect: width 1.76m, height 2.76m -> arch springline around y = 0.64
    vec2 p = vec2((uv.x - 0.5) * 2.0, uv.y);
    float spring = 0.635;
    if (p.y <= spring) {
      float dx = abs(p.x) - 1.0;
      float dy = -p.y;
      return max(dx, dy);
    } else {
      // Gently pointed gothic arch above springline
      float ty = (p.y - spring) / (1.0 - spring);
      float xOff = 0.14;
      vec2 q = vec2(abs(p.x) + xOff, ty);
      return length(q) - (1.0 + xOff);
    }
  }

  void main() {
    float d = archSdf(vUv);
    if (d > 0.0) discard;

    // Normalized center for polar vortex
    vec2 c = vec2((vUv.x - 0.5) * 1.45, (vUv.y - 0.52) * 2.15);
    float r = length(c);
    float ang = atan(c.y, c.x);

    // Multi-layer parallax swirling watercolor nebula
    float swirl1 = ang + 2.6 * exp(-r * 1.15) - uTime * 0.42;
    vec2 uv1 = vec2(cos(swirl1), sin(swirl1)) * r * 2.1 + vec2(uTime * 0.08, -uTime * 0.06);
    float n1 = fbm(uv1);

    float swirl2 = ang - 1.9 * exp(-r * 0.85) + uTime * 0.28;
    vec2 uv2 = vec2(cos(swirl2), sin(swirl2)) * (r * 3.2 + 0.4) + vec2(-uTime * 0.11, uTime * 0.09);
    float n2 = fbm(uv2 + n1 * 0.9);

    // Watercolor wash color blend
    vec3 col = mix(uCore, uMid, smoothstep(0.18, 0.78, n1 * 0.65 + n2 * 0.55));
    float spiralRibbon = smoothstep(0.42, 0.86, sin(ang * 3.0 + r * 5.2 - uTime * 1.15) * 0.5 + 0.5) * n2;
    col = mix(col, uRim, spiralRibbon * 0.62);

    // Soft bright ethereal core glow
    float centerGlow = exp(-r * r * 2.4) * (0.45 + 0.25 * n1);
    col += uAccent * centerGlow * 0.55;

    // Animated twinkling star motes (2 parallax layers)
    vec2 sGrid1 = floor((vUv * vec2(18.0, 28.0)) + vec2(0.0, uTime * 0.35));
    vec2 sLocal1 = fract((vUv * vec2(18.0, 28.0)) + vec2(0.0, uTime * 0.35)) - 0.5;
    float sRnd1 = hash(sGrid1);
    float star1 = step(0.87, sRnd1) * smoothstep(0.24, 0.02, length(sLocal1)) *
      (0.55 + 0.45 * sin(uTime * 3.4 + sRnd1 * 62.8));

    vec2 sGrid2 = floor((vUv * vec2(28.0, 42.0)) + vec2(uTime * 0.16, -uTime * 0.22));
    vec2 sLocal2 = fract((vUv * vec2(28.0, 42.0)) + vec2(uTime * 0.16, -uTime * 0.22)) - 0.5;
    float sRnd2 = hash(sGrid2 + 19.3);
    float star2 = step(0.91, sRnd2) * smoothstep(0.22, 0.01, length(sLocal2)) *
      (0.5 + 0.5 * cos(uTime * 4.2 + sRnd2 * 41.0));

    col += uAccent * (star1 * 1.15 + star2 * 0.85);

    // Luminous inner arch edge rim aura
    float edgeDist = -d;
    float rimGlow = exp(-edgeDist * 11.0);
    float innerRim = exp(-edgeDist * 3.8) * 0.32;
    col += mix(uRim, uAccent, rimGlow) * (rimGlow * 1.15 + innerRim);

    // Expanding radial light ripple when pulse() is triggered
    if (uPulse > 0.001) {
      float waveRadius = (1.0 - uPulse) * 1.55;
      float ringWave = exp(-pow((r - waveRadius) * 7.5, 2.0)) * uPulse;
      col += mix(uRim, uAccent, 0.65) * (ringWave * 1.65 + uPulse * 0.42 * exp(-r * 1.4));
    }

    // Soft feather right at the stone bevel
    float alpha = smoothstep(0.0, 0.045, edgeDist) * (0.9 + 0.1 * rimGlow);
    gl_FragColor = vec4(col, alpha);
  }
`

function buildAstrolabeRing(
  parent: T.Group,
  radius: number,
  tubeR: number,
  spokes: number,
  accentMat: T.Material,
) {
  const g = group(parent)
  const mainTorus = new T.TorusGeometry(radius, tubeR, 10, 48)
  const m = obj(g, mainTorus, brass)
  m.castShadow = false

  // Thin inner filigree ring
  const innerTorus = new T.TorusGeometry(radius * 0.89, tubeR * 0.45, 8, 44)
  const m2 = obj(g, innerTorus, brass)
  m2.castShadow = false

  // Celestial tick markers & luminous star beads around the brass ring
  for (let i = 0; i < spokes; i++) {
    const a = (i * TAU) / spokes
    const cx = Math.cos(a) * radius
    const cy = Math.sin(a) * radius
    const tick = box(g, brass, cx * 0.945, cy * 0.945, 0, radius * 0.11, tubeR * 0.9, tubeR * 1.1)
    tick.rotation.z = a
    tick.castShadow = false
    if (i % 2 === 0) {
      const bead = obj(
        g,
        new T.OctahedronGeometry(tubeR * 1.65, 0),
        accentMat,
        Math.cos(a) * (radius + tubeR * 1.2),
        Math.sin(a) * (radius + tubeR * 1.2),
        0,
      )
      bead.castShadow = false
    }
  }
  return g
}

export function createSpatialPortal(scene: T.Scene): SpatialPortal {
  // Positioned at (0, 0, rotunda.portalZ) = (0, 0, 8.25)
  // Local -Z faces INSIDE the rotunda (toward counter & player); local +Z faces OUTSIDE.
  const root = group(scene, rotunda.cx, 0, rotunda.portalZ)
  root.name = 'spatial-portal'

  const currentCore = REALMS[0].core.clone()
  const currentMid = REALMS[0].mid.clone()
  const currentRim = REALMS[0].rim.clone()
  const currentAccent = REALMS[0].accent.clone()
  let targetRealm = 0
  let pulseEnergy = 0

  // Shared emissive rune/glyph material that shifts with the active realm
  const runeMat = new T.MeshStandardMaterial({
    color: 0xffe8ad,
    emissive: REALMS[0].rim.clone(),
    emissiveIntensity: 1.55,
    roughness: 0.28,
    metalness: 0.35,
  })

  // 1. Stepped carved pale-stone threshold plinth & inlaid brass compass medallion
  box(root, stoneMid, 0, 0.03, 0, 2.52, 0.07, 0.78, true)
  box(root, stonePale, 0, 0.075, -0.02, 2.18, 0.045, 0.62, true)
  // Brass threshold medallion (inside apron)
  cyl(root, brass, 0, 0.018, -0.58, 0.44, 0.018, 0.46, 32)
  ring(root, brass, 0, 0.028, -0.58, 0.56, 0.012)
  ring(root, dark, 0, 0.029, -0.58, 0.36, 0.008)
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8
    const ray = box(root, brass, Math.cos(a) * 0.24, 0.03, -0.58 + Math.sin(a) * 0.24, 0.22, 0.008, 0.024)
    ray.rotation.y = -a
  }

  // 2. Sculpted Frieren-style fluted stone pilasters (left & right jambs)
  const innerHalfW = 0.88
  const springY = 1.82
  const archR = 0.94

  for (const s of [-1, 1]) {
    const px = s * (innerHalfW + 0.22)
    // Stepped plinth base & sculpted capital
    box(root, stoneDark, px, 0.19, 0, 0.52, 0.36, 0.58, true)
    box(root, stonePale, px, 0.42, 0, 0.46, 0.12, 0.52, true)
    box(root, stoneMid, px, 1.12, 0, 0.38, 1.32, 0.44, true)
    // Fluted pale-stone front/back trim ribs
    for (const fz of [-0.21, 0.21]) {
      box(root, stonePale, px - s * 0.08, 1.12, fz, 0.11, 1.28, 0.06, true)
      box(root, stonePale, px + s * 0.09, 1.12, fz, 0.1, 1.28, 0.06, true)
    }
    // Moulded stone capital at springline
    box(root, stonePale, px, springY - 0.04, 0, 0.48, 0.14, 0.54, true)
    box(root, stoneDark, px, springY + 0.06, 0, 0.42, 0.08, 0.48, true)

    // Glowing vertical runic pips inset along inner pilaster face
    for (let r = 0; r < 4; r++) {
      const pip = obj(
        root,
        new T.BoxGeometry(0.032, 0.085, 0.04),
        runeMat,
        s * (innerHalfW + 0.03),
        0.68 + r * 0.32,
        -0.18,
      )
      pip.castShadow = false
    }
  }

  // 3. Carved Gothic/Round Stone Arch Voussoirs (13 sculpted wedge stones + runic keystone)
  const archSegments = 13
  for (let i = 0; i < archSegments; i++) {
    const t = (i + 0.5) / archSegments // 0..1 across semicircle
    const a = PI * (1 - t) // PI (left) -> 0 (right)
    const isKeystone = i === Math.floor(archSegments / 2)
    // Gentle gothic peak lift near apex
    const lift = Math.sin(t * PI) * 0.16
    const ax = Math.cos(a) * (archR + 0.15)
    const ay = springY + Math.sin(a) * (archR + 0.15) + lift
    const blockW = isKeystone ? 0.34 : 0.27
    const blockH = isKeystone ? 0.46 : 0.36
    const col = isKeystone ? stonePale : i % 3 === 0 ? stoneDark : i % 2 === 0 ? stonePale : stoneMid
    const stone = box(root, col, ax, ay, 0, blockW, blockH, isKeystone ? 0.54 : 0.46, true)
    stone.rotation.z = a - PI / 2

    // Glowing runic glyph etched onto front & back faces of every alternate voussoir & keystone
    if (isKeystone || i % 2 === 1) {
      for (const faceZ of [-0.24, 0.24]) {
        const glyph = obj(
          root,
          new T.OctahedronGeometry(isKeystone ? 0.068 : 0.038, 0),
          runeMat,
          ax * 0.96,
          ay,
          faceZ * (isKeystone ? 1.15 : 1.0),
        )
        glyph.scale.set(0.75, 1.35, 0.45)
        glyph.rotation.z = a - PI / 2
        glyph.castShadow = false
      }
    }
  }

  // 4. Intertwined Living Mossy Roots & Ivy creeping over the pale-stone archway
  for (const s of [-1, 1]) {
    tube(
      root,
      rootWood,
      [
        [s * 1.32, 0.04, -0.26],
        [s * 1.24, 0.52, -0.28],
        [s * 1.12, 1.08, -0.25],
        [s * 1.22, 1.62, -0.22],
        [s * 0.98, 2.24, -0.26],
        [s * 0.54, 2.74, -0.24],
        [s * 0.16, 2.98, -0.22],
      ],
      0.042,
    )
    tube(
      root,
      rootWood,
      [
        [s * 1.36, 0.02, 0.22],
        [s * 1.28, 0.66, 0.27],
        [s * 1.18, 1.35, 0.24],
        [s * 1.02, 2.08, 0.26],
        [s * 0.62, 2.68, 0.24],
      ],
      0.036,
    )
    // Mossy stone cushions on shoulders & base
    orb(root, mossMat, s * 1.22, 0.34, -0.26, 0.14, 0.08, 0.12, true)
    orb(root, mossMat, s * 1.18, 1.88, -0.24, 0.16, 0.09, 0.13, true)
    orb(root, mossMat, s * 0.82, 2.62, 0.22, 0.17, 0.09, 0.13, true)
    // Delicate hanging ivy strands from the arch shoulders (exterior & interior)
    ivy(root, s * 1.16, 2.06, -0.27, 0.72, 3, PI, 0.12)
    ivy(root, s * 1.12, 2.18, 0.27, 0.88, 4, 0, 0.14)
  }

  // 5. Two Counter-Rotating Brass Astrolabe Rings crowning the top of the arch
  const astrolabeCenterY = 2.98
  const astrolabePivot = group(root, 0, astrolabeCenterY, -0.24)
  const outerAstrolabe = buildAstrolabeRing(astrolabePivot, 0.56, 0.022, 12, runeMat)
  const innerAstrolabe = buildAstrolabeRing(astrolabePivot, 0.39, 0.017, 8, runeMat)
  // Central celestial jewel at the astrolabe hub
  const hubGem = obj(astrolabePivot, new T.OctahedronGeometry(0.082, 1), runeMat, 0, 0, 0.02)
  hubGem.castShadow = false

  // 6. Sculpted Mossy Runic Stone Arch Backplate on the +Z EXTERIOR side
  // Makes walking 360° around the outside front of the rotunda look enchanted & solid!
  const backplate = group(root, 0, 0, 0.24)
  const backShape = new T.Shape()
  backShape.moveTo(-0.92, 0.04)
  backShape.lineTo(0.92, 0.04)
  backShape.lineTo(0.92, 1.82)
  backShape.absarc(0, 1.82, 0.92, 0, PI, false)
  backShape.closePath()
  const backGeo = new T.ExtrudeGeometry(backShape, { depth: 0.09, bevelEnabled: false })
  const backMesh = obj(backplate, backGeo, stoneDark, 0, 0, 0)
  backMesh.receiveShadow = true

  // Carved concentric runic circle & brass seal on the +Z exterior backplate
  const extSealY = 1.56
  const extRing1 = new T.TorusGeometry(0.56, 0.026, 8, 40)
  obj(backplate, extRing1, brass, 0, extSealY, 0.1)
  const extRing2 = new T.TorusGeometry(0.36, 0.018, 8, 32)
  obj(backplate, extRing2, runeMat, 0, extSealY, 0.105)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6
    const runeBar = obj(
      backplate,
      new T.BoxGeometry(0.026, 0.34, 0.02),
      brass,
      Math.cos(a) * 0.46,
      extSealY + Math.sin(a) * 0.46,
      0.105,
    )
    runeBar.rotation.z = a + PI / 2
  }
  orb(backplate, mossMat, -0.58, 0.16, 0.12, 0.22, 0.11, 0.14, true)
  orb(backplate, mossMat, 0.52, 0.14, 0.11, 0.19, 0.1, 0.13, true)

  // 7. Custom GLSL Dimensional Vortex Shader Mesh inside the arch opening (1.76m x 2.76m)
  const vortexUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uCore: { value: currentCore.clone() },
    uMid: { value: currentMid.clone() },
    uRim: { value: currentRim.clone() },
    uAccent: { value: currentAccent.clone() },
  }
  const vortexMat = new T.ShaderMaterial({
    vertexShader: VORTEX_VERT,
    fragmentShader: VORTEX_FRAG,
    uniforms: vortexUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const vortexMesh = new T.Mesh(new T.PlaneGeometry(1.76, 2.76, 1, 1), vortexMat)
  vortexMesh.position.set(0, 1.44, -0.02)
  vortexMesh.renderOrder = 2
  root.add(vortexMesh)

  // 8. Soft Floating 3D Starlight Motes drifting gently near the portal opening
  const moteCount = 18
  const moteGeo = new T.OctahedronGeometry(0.024, 0)
  const motes: Array<{ mesh: T.Mesh; phase: number; radius: number; baseY: number; speed: number }> = []
  for (let i = 0; i < moteCount; i++) {
    const m = new T.Mesh(moteGeo, runeMat)
    m.castShadow = false
    const phase = (i / moteCount) * TAU
    const radius = 0.22 + (i % 5) * 0.15
    const baseY = 0.45 + ((i * 0.37) % 1) * 2.15
    const speed = 0.45 + (i % 4) * 0.18
    m.position.set(Math.cos(phase) * radius, baseY, -0.18 - (i % 3) * 0.14)
    root.add(m)
    motes.push({ mesh: m, phase, radius, baseY, speed })
  }

  // Soft magical point light casting subtle realm tint onto the circular foyer floor
  const portalLight = new T.PointLight(REALMS[0].rim.getHex(), 0.72, 6.2, 1.8)
  portalLight.position.set(0, 1.62, -0.65)
  root.add(portalLight)

  function setRealm(realmIndex: number) {
    targetRealm = ((realmIndex % REALMS.length) + REALMS.length) % REALMS.length
  }

  function pulse(strength = 1.0) {
    pulseEnergy = Math.min(1.35, Math.max(pulseEnergy, strength))
  }

  function update(t: number, dt: number) {
    const step = Math.min(0.1, Math.max(0.001, dt))
    const target = REALMS[targetRealm]
    const blend = 1 - Math.exp(-step * 2.2)

    currentCore.lerp(target.core, blend)
    currentMid.lerp(target.mid, blend)
    currentRim.lerp(target.rim, blend)
    currentAccent.lerp(target.accent, blend)

    vortexUniforms.uTime.value = t
    if (pulseEnergy > 0) {
      pulseEnergy = Math.max(0, pulseEnergy - step * 0.78)
    }
    vortexUniforms.uPulse.value = pulseEnergy
    vortexUniforms.uCore.value.copy(currentCore)
    vortexUniforms.uMid.value.copy(currentMid)
    vortexUniforms.uRim.value.copy(currentRim)
    vortexUniforms.uAccent.value.copy(currentAccent)

    // Smoothly counter-rotate the two brass Astrolabe rings
    const boost = 1 + pulseEnergy * 2.4
    outerAstrolabe.rotation.z += step * 0.24 * boost
    innerAstrolabe.rotation.z -= step * 0.38 * boost
    hubGem.rotation.y = t * 0.75
    hubGem.scale.setScalar(1 + 0.1 * Math.sin(t * 2.6) + pulseEnergy * 0.28)

    // Sync emissive runes & foyer portal glow light
    runeMat.emissive.copy(currentRim)
    runeMat.emissiveIntensity = 1.35 + 0.25 * Math.sin(t * 2.1) + pulseEnergy * 1.4
    portalLight.color.copy(currentRim)
    portalLight.intensity = 0.68 + 0.12 * Math.sin(t * 1.9) + pulseEnergy * 1.1

    // Drift floating starlight motes gently in front of the vortex
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i]
      const a = t * m.speed + m.phase
      m.mesh.position.x = Math.cos(a * 0.7) * m.radius
      m.mesh.position.y = m.baseY + Math.sin(a * 1.15) * 0.14
      m.mesh.position.z = -0.18 - 0.18 * (0.5 + 0.5 * Math.sin(a * 0.6))
      const sc = (0.72 + 0.35 * Math.sin(a * 2.3)) * (1 + pulseEnergy * 0.45)
      m.mesh.scale.setScalar(sc)
      m.mesh.rotation.y = a
    }
  }

  return {
    group: root,
    update,
    setRealm,
    pulse,
  }
}
