import { toolsOrigin, troughPose, wellX, wellZ, plots, ground, outdoorBench, initialWildSpots } from './plan'
import { ivy, lampGlow } from './craft'
import { steam } from './windowsill'
import * as T from 'three'
import { air, pigment } from './horizon'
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
  TAU,
  PI,
  obj,
  lathe,
  tube,
  cached,
} from './shapes'
import { bush } from '../flowers/plant'
import { prepareBush, sprout, type BushEntry } from '../flowers/sway'
export type { BushEntry } from '../flowers/sway'
import { meadow } from './meadow'

const { sin, cos } = Math

// Beveled trapezoidal ashlar stone block (wider outer face, narrower inner face)
function ashlarGeo(wOut: number, wIn: number, h: number, d: number) {
  const k = `ashlar:${wOut}:${wIn}:${h}:${d}`
  return cached(k, () => {
    const s = new T.Shape()
    s.moveTo(-wIn * 0.5, -d * 0.5)
    s.lineTo(wIn * 0.5, -d * 0.5)
    s.lineTo(wOut * 0.5, d * 0.5)
    s.lineTo(-wOut * 0.5, d * 0.5)
    s.closePath()
    const g = new T.ExtrudeGeometry(s, {
      depth: h,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.014,
      bevelSegments: 2,
    })
    g.rotateX(PI / 2)
    g.center()
    return g
  })
}

// Beveled flagstone / cobblestone slab
function slabGeo(rx: number, rz: number, h: number) {
  const k = `slab:${rx}:${rz}:${h}`
  return cached(k, () => {
    const s = new T.Shape()
    const pts = 7
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * TAU
      const x = cos(a) * rx
      const y = sin(a) * rz
      if (i === 0) s.moveTo(x, y)
      else s.lineTo(x, y)
    }
    s.closePath()
    const g = new T.ExtrudeGeometry(s, {
      depth: h,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.012,
      bevelSegments: 2,
    })
    g.rotateX(PI / 2)
    g.center()
    return g
  })
}

// Softly glowing Blue Moon Weed (Sougetsu-sou) shader material for petals & core
let moonPetalMat: T.ShaderMaterial | null = null
let moonCoreMat: T.ShaderMaterial | null = null
function getMoonMats() {
  if (!moonPetalMat) {
    moonPetalMat = new T.ShaderMaterial({
      uniforms: air,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNorm;
        void main() {
          vUv = uv;
          vNorm = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time, phase;
        varying vec2 vUv;
        varying vec3 vNorm;
        void main() {
          float pulse = 0.88 + 0.12 * sin(time * 2.1 + vUv.y * 3.0);
          float nightBoost = phase > 1.5 ? 1.55 : phase > 0.5 ? 1.2 : 1.05;
          vec3 baseBlue = vec3(0.36, 0.66, 0.98);
          vec3 tipGlow = vec3(0.82, 0.95, 1.08);
          vec3 coreTint = vec3(0.54, 0.88, 1.15);
          float tip = smoothstep(0.15, 0.92, vUv.y);
          float rim = pow(1.0 - abs(vNorm.z), 1.8) * 0.32;
          vec3 col = mix(baseBlue, tipGlow, tip) + coreTint * rim;
          col *= pulse * nightBoost;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  }
  if (!moonCoreMat) {
    moonCoreMat = new T.ShaderMaterial({
      uniforms: air,
      vertexShader: `
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time, phase;
        void main() {
          float pulse = 0.85 + 0.15 * sin(time * 2.8);
          float boost = phase > 1.5 ? 2.2 : 1.45;
          gl_FragColor = vec4(vec3(0.76, 0.96, 1.25) * pulse * boost, 1.0);
        }
      `,
    })
  }
  return { petal: moonPetalMat, core: moonCoreMat }
}

// Sculpted 3D Blue Moon Weed (Sougetsu-sou) petal geometry
function moonPetalGeo() {
  return cached('moon-petal', () => {
    const s = new T.Shape()
    s.moveTo(0, 0)
    s.bezierCurveTo(-0.017, 0.014, -0.02, 0.044, 0, 0.064)
    s.bezierCurveTo(0.02, 0.044, 0.017, 0.014, 0, 0)
    const g = new T.ShapeGeometry(s, 6)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const t = y / 0.064
      // Gentle outward arch + slight concave cup
      const z = sin(t * PI) * 0.014 - x * x * 14
      pos.setZ(i, z)
      uv.setXY(i, x / 0.04 + 0.5, t)
    }
    g.computeVertexNormals()
    return g
  })
}

// A cluster of delicate Frieren Blue Moon Weed (Sougetsu-sou) blossoms
function blueMoonCluster(parent: T.Object3D, x: number, y: number, z: number, count = 4, scale = 1) {
  const g = group(parent, x, y, z)
  const { petal, core } = getMoonMats()
  const pGeo = moonPetalGeo()
  const leafColors = ['#3d6e4c', '#4b7e58', '#335d42']

  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + R(-0.35, 0.35)
    const rad = R(0.02, 0.11) * scale
    const bx = cos(a) * rad
    const bz = sin(a) * rad
    const h = R(0.15, 0.27) * scale
    const leanX = cos(a) * R(0.025, 0.075) * scale
    const leanZ = sin(a) * R(0.025, 0.075) * scale

    // Slender curving stem
    tube(
      g,
      '#467752',
      [
        [bx, 0, bz],
        [bx + leanX * 0.4, h * 0.52, bz + leanZ * 0.4],
        [bx + leanX, h, bz + leanZ],
      ],
      0.0042 * scale,
    )

    // 2 slender basal leaves per stem
    for (let l = 0; l < 2; l++) {
      const la = a + (l === 0 ? 0.9 : -1.1) + R(-0.2, 0.2)
      const leaf = orb(
        g,
        pick(leafColors),
        bx + cos(la) * 0.032 * scale,
        0.035 * scale,
        bz + sin(la) * 0.032 * scale,
        0.011 * scale,
        0.055 * scale,
        0.005 * scale,
      )
      leaf.rotation.set(0.55, -la, 0.25)
    }

    // 6-petal star-bell Blue Moon Weed blossom
    const head = group(g, bx + leanX, h, bz + leanZ)
    head.rotation.set(R(-0.28, 0.28), R(0, TAU), R(-0.28, 0.28))
    const blossomScale = R(0.85, 1.2) * scale
    for (let p = 0; p < 6; p++) {
      const pm = new T.Mesh(pGeo, petal)
      pm.rotation.y = (p * TAU) / 6
      pm.rotation.x = 0.78
      pm.scale.setScalar(blossomScale)
      pm.castShadow = false
      head.add(pm)
    }
    // Luminous pale-cyan stamen core
    const cMesh = new T.Mesh(
      cached('moon-core', () => new T.SphereGeometry(0.012, 8, 6)),
      core,
    )
    cMesh.position.y = 0.008 * blossomScale
    cMesh.scale.setScalar(blossomScale)
    head.add(cMesh)
  }
}

// Carved stone botanical / runic relief medallion for the well masonry
function reliefMedallion(parent: T.Object3D, z: number, facing: number) {
  const m = group(parent, 0, 0.58, z)
  m.rotation.y = facing < 0 ? PI : 0

  // Outer carved stone bezel ring & recessed medallion plate
  const frame = ring(m, '#b7ae99', 0, 0, 0.018, 0.215, 0.028)
  frame.rotation.x = 0
  const plate = cyl(m, '#858073', 0, 0, 0.008, 0.2, 0.026, 0.2, 24)
  plate.rotation.x = PI / 2

  // Inner concentric carved ring
  const inner = ring(m, '#c4bba5', 0, 0, 0.024, 0.142, 0.012)
  inner.rotation.x = 0

  // 4-point Frieren-inspired celestial/botanical star relief
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2
    const petal = box(m, '#cbc2ac', sin(a) * 0.072, cos(a) * 0.072, 0.028, 0.036, 0.115, 0.016, true)
    petal.rotation.z = -a
    // Diagonal smaller diamond rays
    const da = a + PI / 4
    const ray = box(m, '#bfb69f', sin(da) * 0.062, cos(da) * 0.062, 0.025, 0.022, 0.078, 0.013, true)
    ray.rotation.z = -da
  }
  // Central carved boss
  orb(m, '#d0c7b2', 0, 0, 0.034, 0.032, 0.032, 0.016)
}

// Warm hanging wrought-iron wellhouse lantern
let wellLanternMat: T.ShaderMaterial | null = null
function wellLantern(parent: T.Object3D, x: number, y: number, z: number) {
  if (!wellLanternMat) {
    wellLanternMat = new T.ShaderMaterial({
      uniforms: air,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time, phase;
        varying vec2 vUv;
        void main() {
          float flicker = 0.94 + 0.06 * sin(time * 5.3) * cos(time * 3.1);
          float core = sin(vUv.y * 3.14159);
          float evening = phase > 1.5 ? 1.65 : phase > 0.5 ? 1.3 : 1.05;
          vec3 glass = mix(vec3(0.88, 0.46, 0.15), vec3(2.45, 1.72, 0.72), core * core);
          gl_FragColor = vec4(glass * flicker * evening, 1.0);
        }
      `,
    })
  }

  const g = group(parent, x, y, z)
  const iron = '@#3b3431'

  // Scrolled wrought-iron bracket arm attaching back to the beam
  tube(
    g,
    iron,
    [
      [0, 0.25, -0.18],
      [0, 0.24, -0.06],
      [0, 0.21, 0],
    ],
    0.011,
  )
  tube(
    g,
    iron,
    [
      [0, 0.14, -0.18],
      [0, 0.16, -0.09],
      [0, 0.22, -0.03],
    ],
    0.008,
  )

  // Hanging chain & suspension ring
  ring(g, iron, 0, 0.19, 0, 0.022, 0.006).rotation.x = 0
  cyl(g, iron, 0, 0.135, 0, 0.006, 0.085, 0.006, 8)

  // Stepped wrought-iron lantern hood & finial
  orb(g, brass, 0, 0.098, 0, 0.017)
  cyl(g, iron, 0, 0.062, 0, 0.045, 0.052, 0.112, 8)
  cyl(g, iron, 0, 0.032, 0, 0.118, 0.016, 0.124, 8)

  // Warm glowing glass cylinder
  const glass = new T.Mesh(
    cached('well-lantern-glass', () => new T.CylinderGeometry(0.068, 0.058, 0.17, 16)),
    wellLanternMat,
  )
  glass.position.y = -0.058
  g.add(glass)
  lampGlow(g, -0.058, 1.04)

  // 4 forged-iron cage ribs
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4
    bar(
      g,
      iron,
      V(cos(a) * 0.076, 0.028, sin(a) * 0.076),
      V(cos(a) * 0.066, -0.146, sin(a) * 0.066),
      0.007,
    )
  }

  // Iron base pan & bottom finial
  cyl(g, iron, 0, -0.155, 0, 0.088, 0.024, 0.068, 8)
  orb(g, brass, 0, -0.182, 0, 0.016)
}

// Reflect the sky, wellhouse and bucket analytically in disturbed water.
// The small vessels share the wave field without an extra scene render.
function wellWaterMaterial(radius = 0.722, trough = false) {
  return new T.ShaderMaterial({
    uniforms: { ...air, radius: { value: radius }, rectangular: { value: trough } },
    vertexShader: `
      varying vec3 point;
      varying vec2 local;
      void main(){
        vec4 wp=modelMatrix*vec4(position,1.);
        point=wp.xyz;
        local=position.xy;
        gl_Position=projectionMatrix*viewMatrix*wp;
      }
    `,
    fragmentShader:
      pigment +
      `
      varying vec3 point;
      varying vec2 local;
      uniform float radius;
      uniform bool rectangular;
      void main(){
        vec3 view=normalize(cameraPosition-point);
        vec2 uv=local/radius;
        float r=rectangular?max(abs(uv.x),abs(uv.y)*.29/.14):length(uv);
        float crest=cos(length(local)*69.-time*3.45)*exp(-2.6*length(local));
        vec2 wave=vec2(wash(local*6.+vec2(time*.29,-time*.1)),wash(local*8.-time*.23))-.5;
        wave+=.103*crest*uv+.07*sin(13.*local.yx+time*1.85);
        vec3 N=normalize(vec3(wave.x*.38,1.,wave.y*.38));
        vec3 ray=reflect(-view,N);
        float fresnel=.075+.85*pow(1.-clamp(dot(N,view),0.,1.),3.);
        vec2 bed=local*7.+wave-view.xz*.46/max(.29,view.y);
        float veins=abs(wash(bed+time*.16)-wash(bed*1.53-time*.23));
        float caustic=1.-smoothstep(.002,.053,veins);
        vec3 pool=mix(vec3(.015,.075,.071),vec3(.05,.234,.207),.33+.49*wash(bed*.29)+.19*r);
        pool+=vec3(.058,.082,.049)*caustic*(1.-r*.45);
        vec3 sky=mix(vec3(.29,.44,.46),vec3(.86,.82,.61),smoothstep(.27,.79,wash(ray.xz*6.)));
        if(radius>.5){
          vec2 slope=ray.xz/max(.05,ray.y);
          vec2 roof=vec2(local.x,-local.y)+slope*1.87;
          float eave=max(abs(roof.x)/1.45,abs(roof.y)/1.16);
          float planks=.5+.5*cos(roof.y*21.);
          sky=mix(vec3(.059,.034,.019)*(.71+.48*planks),sky,smoothstep(.95,1.06,eave));
          vec2 rim=vec2(local.x,-local.y)+slope*.35;
          float post=length(vec2(abs(rim.x)-.87,rim.y));
          sky=mix(vec3(.054,.026,.013),sky,smoothstep(.08,.18,post));
          float bucket=length(vec2(local.x,-local.y)+slope*.26);
          sky=mix(vec3(.087,.045,.022),sky,smoothstep(.16,.24,bucket));
          pool*=.52+.48*smoothstep(.08,.4,length(local));
        }
        vec3 c=mix(pool,sky,fresnel);
        c*=1.-.59*smoothstep(.74,1.,r);
        c+=vec3(.11,.139,.104)*(1.-smoothstep(.002,.021,abs(r-.979)));
        c+=vec3(1.,.84,.54)*pow(max(0.,dot(ray,sunAxis)),124.)*1.23;
        c+=vec3(.085,.098,.084)*pow(max(0.,crest),6.);
        gl_FragColor=vec4(tint(c),1.);
      }`,
  })
}

function well(root: T.Object3D) {
  const p = group(root, wellX, 0, wellZ)
  p.name = 'garden-well'
  // Static architectural sub-group so repeated stones/shingles/moss batch cleanly
  // while dynamic bucket, rope, ripples, and shaders stay untouched!
  const sWell = group(p)

  const limestone = ['s#a79f8d', 's#969183', 's#8b9085', 's#b8b09c', 's#c6ba9e', 's#82867a', 's#9e9683']
  const mossGreens = ['s#52662f', 's#668243', 's#526038', 's#65774c']
  const slateShingles = ['s#3b4d55', 's#465860', 's#34454d', 's#4f5e59', 's#40514e']
  const iron = '@#3b3431'

  // =========================================================================
  // 1. COBBLED APRON, FLAGSTONE RIM & STONE WATER-CATCHMENT TROUGH
  // =========================================================================
  // Subtle damp earth bedding beneath apron so stones sit naturally
  const bed = cyl(sWell, '#4a473b', 0, 0.008, 0, 1.52, 0.018, 1.56, 32)
  bed.castShadow = false

  // Align the first stones with the main entrance and branch towards the well.
  const stepGeo = slabGeo(0.349, 0.238, 0.058)
  for (let j = 0; j < 20; j++) {
    const branch = j > 10
    const z = branch ? wellZ + 0.08 * sin(j * 4.2) : -1.78 + (wellZ + 1.78) * j / 10
    const x = branch ? (j - 10) * (wellX + 1.92) / 9 : 0.09 * sin(j * 3.5)
    const stone = obj(
      sWell,
      stepGeo,
      limestone[(j * 3 + 2) % limestone.length],
      x - wellX,
      ground(x, z) - 0.022,
      z - wellZ,
    )
    stone.rotation.y = (branch ? PI / 2 : 0) + 0.24 * sin(j * 7.9)
    stone.rotation.x = (ground(x, z - 0.13) - ground(x, z + 0.13)) / 0.26
    stone.rotation.z = (ground(x + 0.16, z) - ground(x - 0.16, z)) / 0.32
  }
  // Inner ring of 14 beveled flagstones (r ~ 1.17m)
  const flagGeo = slabGeo(0.24, 0.21, 0.052)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + R(-0.04, 0.04)
    const rad = 1.17 + R(-0.03, 0.03)
    const slab = obj(
      sWell,
      flagGeo,
      pick(limestone),
      sin(a) * rad,
      0.026 + R(-0.006, 0.008),
      cos(a) * rad,
    )
    slab.rotation.set(R(-0.02, 0.02), a + R(-0.18, 0.18), R(-0.02, 0.02))
    slab.scale.set(R(0.88, 1.15), R(0.85, 1.18), R(0.9, 1.12))
  }

  // Outer ring of 22 rustic cobblestones (radius ~1.45m)
  const cobbleGeo = slabGeo(0.165, 0.145, 0.044)
  for (let i = 0; i < 22; i++) {
    const a = ((i + 0.35) / 22) * TAU + R(-0.045, 0.045)
    const rad = 1.43 + R(-0.04, 0.05)
    const cob = obj(
      sWell,
      cobbleGeo,
      pick(limestone),
      sin(a) * rad,
      0.022 + R(-0.005, 0.007),
      cos(a) * rad,
    )
    cob.rotation.set(R(-0.03, 0.03), a + R(-0.35, 0.35), R(-0.03, 0.03))
    cob.scale.set(R(0.82, 1.18), R(0.82, 1.15), R(0.82, 1.16))
  }

  // Grass & moss tufts tucked between apron flagstone cracks
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + R(-0.09, 0.09)
    const rad = R(1.04, 1.49)
    orb(
      sWell,
      pick(mossGreens),
      sin(a) * rad,
      0.032,
      cos(a) * rad,
      R(0.055, 0.11),
      R(0.018, 0.032),
      R(0.05, 0.095),
      true,
    )
    if (i % 2 === 0) {
      for (let b = 0; b < 3; b++) {
        const blade = box(
          sWell,
          pick(['#4d783d', '#638c49', '#3f6834']),
          sin(a) * rad + R(-0.04, 0.04),
          0.065,
          cos(a) * rad + R(-0.04, 0.04),
          0.012,
          R(0.08, 0.13),
          0.005,
        )
        blade.rotation.set(R(-0.25, 0.25), R(0, TAU), R(-0.28, 0.28))
      }
    }
  }

  // Weathered stone water-catchment trough on the right-front side
  const trough = group(p, troughPose.x - wellX, 0, troughPose.z - wellZ)
  trough.rotation.y = troughPose.yaw
  // Heavy carved limestone trough base & 4 beveled walls
  box(trough, '#9b9585', 0, 0.075, 0, 0.72, 0.15, 0.42, true)
  box(trough, '#a9a28f', 0, 0.24, 0.175, 0.74, 0.24, 0.078, true)
  box(trough, '#a29b89', 0, 0.24, -0.175, 0.74, 0.24, 0.078, true)
  box(trough, '#959080', -0.325, 0.24, 0, 0.085, 0.24, 0.39, true)
  box(trough, '#9e9786', 0.325, 0.24, 0, 0.085, 0.24, 0.39, true)
  // Carved stone spout lip bridging toward the well rim
  box(trough, '#8f8b7d', -0.42, 0.31, -0.02, 0.22, 0.055, 0.14, true).rotation.z = 0.14
  // Shallow water inside the trough
  const troughWater = obj(
    trough,
    new T.PlaneGeometry(0.58, 0.28),
    wellWaterMaterial(0.29, true),
    0,
    0.295,
    0,
  )
  troughWater.rotation.x = -PI / 2
  troughWater.castShadow = false
  // Damp moss hugging the trough corner
  orb(trough, '#5b7835', -0.26, 0.36, 0.16, 0.095, 0.032, 0.06, true)
  orb(trough, '#4b662e', 0.24, 0.09, 0.22, 0.11, 0.04, 0.065, true)

  // =========================================================================
  // 2. SCULPTED MULTI-COURSE ASHLAR MASONRY & MONOLITHIC CAPSTONE COPING
  // =========================================================================
  // Recessed open-ended dark mortar core cylinder so joints between blocks read with real depth
  // without capping the open well shaft above the water!
  const mortarCore = obj(
    sWell,
    cached('well-mortar-open', () => new T.CylinderGeometry(0.778, 0.805, 1.06, 36, 1, true)),
    '#333633',
    0,
    0.56,
    0,
  )
  mortarCore.castShadow = false
  // Open-ended inner mossy stone liner visible above the water surface (BackSide only)
  const innerLiner = obj(
    p,
    cached('well-liner-open', () => new T.CylinderGeometry(0.724, 0.724, 0.44, 36, 1, true)),
    new T.MeshStandardMaterial({ color: 0x5c665f, roughness: 0.88, side: T.BackSide }),
    0,
    0.94,
    0,
  )
  innerLiner.castShadow = false
  // Luminous spring-blue stone shaft floor below the water surface
  cyl(sWell, '#1472c4', 0, 0.52, 0, 0.72, 0.08, 0.72, 32)

  // 5 staggered courses of individually beveled trapezoidal ashlar blocks
  const courses = 5
  const perCourse = 16
  const courseH = 0.205
  const blockGeo = ashlarGeo(0.365, 0.285, 0.188, 0.265)
  for (let j = 0; j < courses; j++) {
    const y = 0.12 + j * courseH
    const radius = 0.865 - j * 0.005 // very subtle classic masonry batter
    for (let i = 0; i < perCourse; i++) {
      const a = ((i + j * 0.5) * TAU) / perCourse
      const rJitter = radius + R(-0.011, 0.011)
      const stone = obj(
        sWell,
        blockGeo,
        pick(limestone),
        sin(a) * rJitter,
        y + R(-0.004, 0.004),
        cos(a) * rJitter,
      )
      stone.rotation.y = a
      stone.rotateZ(R(-0.022, 0.022))
      stone.rotateX(R(-0.015, 0.015))
    }
  }

  // Thick chamfered monolithic capstone coping ring (outer radius ~1.03m, inner ~0.72m)
  const copingProfile = [
    [0.72, 1.06],
    [1.01, 1.06],
    [1.04, 1.085],
    [1.04, 1.155],
    [1.005, 1.185],
    [0.755, 1.185],
    [0.72, 1.155],
    [0.72, 1.06],
  ]
  const cap = cached('well-coping', () => {
    const g = new T.LatheGeometry(
      copingProfile.map(([x, y]) => new T.Vector2(x, y)),
      12,
      0,
      TAU / 12 - 0.008,
    )
    const uv = g.attributes.uv
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 1.6)
    return g
  })
  lathe(
    sWell,
    's#625e50',
    copingProfile.map(([r, y]) => [0.88 + (r - 0.88) * 0.96, y - 0.008]),
  )
  for (let i = 0; i < 12; i++) {
    const stone = obj(sWell, cap, limestone[(i * 3) % limestone.length], 0, 0.003 * Math.sin(9 * i), 0)
    stone.rotation.y = (i * TAU) / 12 + PI / 12
  }

  // =========================================================================
  // 3. FRIEREN ATMOSPHERE ACCENTS: MOSS, RELIEF MEDALLIONS, BLUE MOON WEED
  // =========================================================================
  // Carved stone botanical/runic relief medallions on front (+Z) and back (-Z) masonry faces
  reliefMedallion(sWell, 1.005, 1)
  reliefMedallion(sWell, -1.005, -1)

  // Clumps hug joints along the outer edge, leaving the coping clear.
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12 + PI / 12
    for (let j = 0; j < 14; j++) {
      const t = a + 0.085 * Math.sin(i * 47 + j * 2.4)
      const r = 0.988 + 0.037 * Math.cos(j * 31 + i)
      const y = 1.174 - 0.55 * Math.max(0, r - 1.002)
      const m = orb(
        sWell,
        mossGreens[(j + i) % 4],
        sin(t) * r,
        y,
        cos(t) * r,
        0.022 + 0.018 * Math.abs(sin(j)),
        0.016 + 0.009 * cos(t + j),
        0.028,
        true,
      )
      m.rotation.y = t
    }
  }
  // Damp moss tucked into lower masonry courses
  for (let i = 0; i < 18; i++) {
    const a = R(0, TAU)
    const row = Math.floor(R(0, 4))
    orb(
      sWell,
      pick(mossGreens),
      sin(a) * 0.995,
      0.18 + row * courseH + R(-0.02, 0.03),
      cos(a) * 0.995,
      R(0.065, 0.13),
      R(0.022, 0.044),
      R(0.05, 0.085),
      true,
    )
  }

  // Delicate clusters of softly glowing Blue Moon Weed (Sougetsu-sou) around the mossy well base
  blueMoonCluster(p, -1.08, 0.04, 0.78, 5, 1.05)
  blueMoonCluster(p, 0.88, 0.04, 1.04, 4, 0.95)
  blueMoonCluster(p, -1.24, 0.04, -0.58, 4, 1.0)
  blueMoonCluster(p, 1.06, 0.04, -0.84, 5, 1.08)
  blueMoonCluster(p, 1.58, 0.03, 0.34, 3, 0.9)

  // =========================================================================
  // 4. CRYSTALLINE ANIMATED SPRING-BLUE WELL WATER & RIPPLES
  // =========================================================================
  const water = obj(p, new T.CircleGeometry(0.722, 56), wellWaterMaterial(), 0, 0.84, 0)
  water.rotation.x = -PI / 2
  water.castShadow = false

  // Exact ripples contract consumed by src/game.ts (bright crystal sky-blue/white)
  const ripples = Array.from({ length: 3 }, () => {
    const ripple = new T.Mesh(
      new T.TorusGeometry(1, 0.013, 5, 42),
      new T.MeshBasicMaterial({ color: 0xa8ecff, transparent: true, opacity: 0.14, depthWrite: false }),
    )
    ripple.position.y = 0.858
    ripple.rotation.x = PI / 2
    p.add(ripple)
    return ripple
  })

  // =========================================================================
  // 5. TIMBER WELLHOUSE & SHINGLED GABLE ROOF
  // =========================================================================
  for (const s of [-1, 1]) {
    // Stepped carved stone plinth seated on the coping ring
    box(sWell, '#b5ac98', s * 0.87, 1.21, 0, 0.29, 0.09, 0.29, true)
    box(sWell, '#a49c89', s * 0.87, 1.28, 0, 0.23, 0.075, 0.23, true)
    orb(sWell, pick(mossGreens), s * 0.96, 1.25, 0.11, 0.065, 0.025, 0.055, true)

    // Hand-hewn chamfered oak support post
    box(sWell, dark, s * 0.87, 1.84, 0, 0.165, 1.14, 0.175, true)
    // Carved shoulder collar & base iron strap bracket with rivets
    box(sWell, walnut, s * 0.87, 1.35, 0, 0.188, 0.065, 0.198, true)
    box(sWell, iron, s * 0.87, 1.32, 0, 0.195, 0.036, 0.205, true)
    box(sWell, iron, s * 0.87, 2.28, 0, 0.192, 0.038, 0.202, true)
    // Protruding oak mortise-and-tenon pegs
    for (const py of [1.46, 2.18, 2.34]) {
      const peg = cyl(sWell, oak, s * 0.87, py, 0, 0.015, 0.22, 0.015, 8)
      peg.rotation.x = PI / 2
    }

    // Curved wooden knee braces curving from post into main tie beam
    tube(
      sWell,
      walnut,
      [
        [s * 0.86, 1.92, 0],
        [s * 0.72, 2.16, 0],
        [s * 0.44, 2.34, 0],
      ],
      0.048,
    )
    // Small wrought-iron reinforcement strap on the knee brace joint
    box(sWell, iron, s * 0.84, 1.94, 0, 0.05, 0.08, 0.11)

    // Longitudinal eaves plate beam
    box(sWell, walnut, s * 0.87, 2.39, 0, 0.13, 0.11, 1.78, true)

    // Exposed rafters (7 pairs spanning front to back)
    for (let j = 0; j < 7; j++) {
      const rz = -0.78 + (j / 6) * 1.56
      bar(sWell, '#4a352a', V(0, 3.09, rz), V(s * 1.24, 2.27, rz), 0.044)
    }

    // Overlapping shingle tiers (5 staggered courses of hand-split weathered shingles)
    const slopeAngle = 0.585 // steep pastoral gable pitch
    const tiers = 5
    const cols = 10
    for (let t = 0; t < tiers; t++) {
      const u = (t + 0.5) / tiers // 0 near eaves -> 1 near ridge
      const distAlong = 0.16 + u * 1.24
      const sx = s * (1.28 - distAlong * cos(slopeAngle))
      const sy = 2.31 + distAlong * sin(slopeAngle)
      for (let c = 0; c < cols; c++) {
        const stagger = (t % 2) * 0.085
        const sz = -0.78 + ((c + 0.5) / cols) * 1.56 + (c < cols - 1 ? stagger : 0) * 0.35
        const shingle = box(
          sWell,
          pick(slateShingles),
          sx,
          sy + R(-0.004, 0.005),
          sz,
          0.31,
          0.036,
          0.162,
          true,
        )
        shingle.rotation.z = -s * (slopeAngle - 0.045) + R(-0.015, 0.015)
        shingle.rotation.x = R(-0.012, 0.012)
      }
    }

    // Subtle roof moss cushions nestled near the eaves shingles
    orb(sWell, pick(mossGreens), s * 0.94, 2.53, 0.42, 0.11, 0.032, 0.085, true)
    orb(sWell, pick(mossGreens), s * 0.68, 2.71, -0.36, 0.095, 0.028, 0.075, true)

    // Carved timber bargeboards framing both front (+Z) and back (-Z) gable slopes
    for (const fz of [-0.855, 0.855]) {
      const barge = box(sWell, dark, s * 0.64, 2.7, fz, 1.48, 0.125, 0.068, true)
      barge.rotation.z = -s * slopeAngle
      // Decorative chamfered scalloped trim strip under bargeboard
      const trim = box(sWell, oak, s * 0.63, 2.63, fz + Math.sign(fz) * 0.018, 1.42, 0.038, 0.035, true)
      trim.rotation.z = -s * slopeAngle
    }
  }

  // Main horizontal chamfered tie beam & gable king-post truss
  box(sWell, oak, 0, 2.36, 0, 2.26, 0.135, 0.17, true)
  for (const fz of [-0.82, 0.82]) {
    // Gable cross collar beam & central king post
    box(sWell, walnut, 0, 2.48, fz, 1.62, 0.09, 0.085, true)
    box(sWell, dark, 0, 2.78, fz, 0.095, 0.62, 0.085, true)
    // Small decorative diagonal gable struts
    bar(sWell, oak, V(0, 2.54, fz), V(-0.34, 2.78, fz), 0.032)
    bar(sWell, oak, V(0, 2.54, fz), V(0.34, 2.78, fz), 0.032)
  }

  // Heavy ridge beam, ridge cap & turned oak/brass finials on front & back peaks
  bar(sWell, walnut, V(0, 3.11, -0.94), V(0, 3.11, 0.94), 0.072)
  box(sWell, dark, 0, 3.165, 0, 0.145, 0.065, 1.84, true)
  const finialProfile = [
    [0, 0],
    [0.042, 0],
    [0.036, 0.05],
    [0.052, 0.1],
    [0.024, 0.16],
    [0.036, 0.21],
    [0.012, 0.28],
    [0, 0.31],
  ]
  for (const fz of [-0.88, 0.88]) {
    const fin = lathe(sWell, dark, finialProfile)
    fin.position.set(0, 3.16, fz)
    orb(sWell, brass, 0, 3.475, fz, 0.024)
  }

  // Warm hanging wrought-iron lantern under the front left eaves (clear of bucket/rope)
  wellLantern(p, -0.58, 2.09, 0.64)

  // Trailing ivy vines spilling over the eaves and climbing up the oak posts
  for (const sign of [-1, 1]) {
    ivy(p, sign * 1.09, 2.42, 0.82, sign < 0 ? 0.86 : 1.18, 4, 0, 0.096)
    ivy(p, sign * 1.09, 2.4, -0.82, 0.78, 4, Math.PI, 0.096)
    // Climbing ivy clinging to the oak posts
    if (sign < 0) ivy(p, -1.032, 2.15, 0.08, 0.82, 3, -PI / 2, 0.08)
  }

  // =========================================================================
  // 6. WINDLASS, ROPE & COOPERED BUCKET (EXACT ANIMATION CONTRACT)
  // =========================================================================
  // Turned oak windlass drum at y = 1.89
  const axle = cyl(sWell, iron, 0, 1.89, 0, 0.028, 2.16, 0.028, 12)
  axle.rotation.z = PI / 2
  const drum = cyl(sWell, oak, 0, 1.89, 0, 0.082, 1.48, 0.082, 18)
  drum.rotation.z = PI / 2
  // Wrought-iron end bands & bearing plates on the windlass
  for (const sx of [-0.69, 0.69]) {
    const band = ring(sWell, iron, sx, 1.89, 0, 0.084, 0.015)
    band.rotation.z = PI / 2
    band.rotation.x = 0
  }
  for (const sx of [-0.87, 0.87]) {
    box(sWell, iron, sx, 1.89, 0, 0.19, 0.095, 0.085, true)
  }

  // Coiled hemp rope windings around the windlass drum
  for (let i = -7; i <= 7; i++) {
    const coil = ring(sWell, i % 2 ? '#c99b5b' : '#bd8e4f', i * 0.036, 1.89, 0, 0.094, 0.019)
    coil.rotation.z = PI / 2
    coil.rotation.x = 0
  }

  // Forged-iron ratchet gear wheel & pawl near the right post
  const gearWheel = cyl(sWell, iron, 0.75, 1.89, 0, 0.125, 0.024, 0.125, 16)
  gearWheel.rotation.z = PI / 2
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    const tooth = box(sWell, iron, 0.75, 1.89 + sin(a) * 0.132, cos(a) * 0.132, 0.022, 0.026, 0.026)
    tooth.rotation.x = a
  }
  bar(sWell, brass, V(0.82, 2.07, 0.04), V(0.75, 2.02, 0.02), 0.012)

  // Curved forged-iron crank handle with turned wooden grip
  tube(
    sWell,
    iron,
    [
      [1.03, 1.89, 0],
      [1.08, 1.84, 0.03],
      [1.09, 1.67, 0.05],
      [1.12, 1.61, 0.02],
      [1.16, 1.61, 0],
    ],
    0.02,
  )
  const grip = cyl(sWell, oak, 1.28, 1.61, 0, 0.028, 0.22, 0.024, 12)
  grip.rotation.z = PI / 2
  orb(sWell, brass, 1.395, 1.61, 0, 0.024)

  // Rope — EXACT contract: starts at (0, 1.732, 0.064) with height 0.29
  const rope = cyl(p, '#c7924e', 0, 1.732, 0.064, 0.019, 0.29)

  // Coopered oak wooden bucket — EXACT contract: starts at (0, 1.01, 0.064)
  const bucket = group(p, 0, 1.01, 0.064)
  const staveColors = [oak, 'w#966c4c', 'w#ad825e', walnut]
  const staves = 16
  for (let i = 0; i < staves; i++) {
    const a = (i * TAU) / staves
    const rMid = 0.197
    const stave = box(
      bucket,
      staveColors[i % staveColors.length],
      sin(a) * rMid,
      0.17,
      cos(a) * rMid,
      0.074,
      0.34,
      0.024,
      true,
    )
    stave.rotation.y = a
    stave.rotateX(-0.125) // outward-flared coopered taper
  }
  // Wooden bucket floor & recessed dark interior wall
  cyl(bucket, dark, 0, 0.025, 0, 0.172, 0.028, 0.17, 20)
  // Ripple surface inside the bucket
  const bucketWater = obj(bucket, new T.CircleGeometry(0.194, 24), wellWaterMaterial(0.194), 0, 0.275, 0)
  bucketWater.rotation.x = -PI / 2
  bucketWater.castShadow = false

  // Hammered iron hoops with tiny rivets
  for (const [hy, hr] of [
    [0.068, 0.192],
    [0.278, 0.219],
  ]) {
    ring(bucket, iron, 0, hy, 0, hr, 0.016)
    for (let r = 0; r < 8; r++) {
      const a = (r * TAU) / 8
      orb(bucket, brass, sin(a) * (hr + 0.012), hy, cos(a) * (hr + 0.012), 0.008)
    }
  }
  // Forged-iron bail ears & arched handle with rope/wood handgrip
  for (const sx of [-1, 1]) {
    box(bucket, iron, sx * 0.218, 0.345, 0, 0.022, 0.075, 0.04, true)
    const ear = ring(bucket, iron, sx * 0.222, 0.382, 0, 0.022, 0.007)
    ear.rotation.x = 0
  }
  tube(
    bucket,
    iron,
    [
      [-0.22, 0.38, 0],
      [-0.17, 0.525, 0],
      [0, 0.58, 0],
      [0.17, 0.525, 0],
      [0.22, 0.38, 0],
    ],
    0.013,
  )
  // Rope knot collar at bail apex
  ring(bucket, '#c7924e', 0, 0.58, 0, 0.022, 0.012).rotation.z = PI / 2

  // Batch all static masonry, apron, timber, shingles & moss into instanced draws
  batch(sWell)

  return { well: p, bucket, rope, ripples }
}

function tools(p: T.Object3D) {
  const g = group(p, toolsOrigin.x, 0, toolsOrigin.z)
  const copper = '@#9b5b37'
  const copperDark = '@#7a4427'
  const iron = '@#3d3531'

  // =========================================================================
  // 1. RUSTIC WOODEN DUCKBOARD / PALLET
  // =========================================================================
  // 3 cross-bearers resting on the ground
  for (const bx of [-0.36, 0.14, 0.64]) {
    box(g, dark, bx, 0.022, 0.28, 0.085, 0.044, 0.68, true)
  }
  // 5 weathered oak slats with nail heads
  for (let i = 0; i < 5; i++) {
    const sz = -0.01 + i * 0.145
    const plank = box(g, i % 2 ? oak : walnut, 0.14, 0.056, sz, 1.18, 0.026, 0.122, true)
    plank.rotation.y = R(-0.008, 0.008)
    for (const nx of [-0.36, 0.14, 0.64]) {
      orb(g, iron, nx, 0.07, sz, 0.007)
    }
  }

  // =========================================================================
  // 2. TIED BURLAP ORGANIC FERTILIZER SACKS
  // =========================================================================
  const sackConfigs = [
    { x: 0.193, z: 0.122, rotZ: 0.045, rotY: 0.22, scale: 0.74, tone: '#d4ae76' },
    { x: 0.556, z: 0.178, rotZ: -0.04, rotY: -0.35, scale: 0.66, tone: '#c7a069' },
  ]
  for (const cfg of sackConfigs) {
    const s = group(g, cfg.x, 0.068, cfg.z)
    s.rotation.set(R(-0.027, 0.027), cfg.rotY, cfg.rotZ)
    s.scale.setScalar(cfg.scale)
    // Plump cinched burlap sack body with ruffled neck
    lathe(s, cfg.tone, [
      [0, 0],
      [0.175, 0],
      [0.215, 0.08],
      [0.228, 0.22],
      [0.182, 0.39],
      [0.092, 0.49],
      [0.078, 0.525],
      [0.142, 0.61],
      [0.122, 0.62],
      [0.06, 0.53],
    ])
    // Double hemp tie cord & knotted tails around the cinched neck
    ring(s, '#765432', 0, 0.508, 0, 0.088, 0.015)
    ring(s, '#654528', 0, 0.528, 0, 0.084, 0.013)
    tube(
      s,
      '#765432',
      [
        [0, 0.51, 0.086],
        [0.032, 0.46, 0.105],
        [0.055, 0.39, 0.12],
      ],
      0.008,
    )
    tube(
      s,
      '#765432',
      [
        [0, 0.51, 0.086],
        [-0.028, 0.45, 0.108],
        [-0.045, 0.38, 0.125],
      ],
      0.008,
    )
    // Botanical organic leaf emblem stamped on the front
    orb(s, '#527c3d', 0, 0.255, 0.215, 0.048, 0.094, 0.014).rotation.z = 0.55
    orb(s, '#6a964e', -0.028, 0.23, 0.216, 0.032, 0.062, 0.012).rotation.z = -0.58
  }

  // Small wooden garden hand-trowel resting on the duckboard corner
  const trowel = group(g, 0.42, 0.082, 0.49)
  trowel.rotation.y = 0.68
  const tHandle = cyl(trowel, walnut, -0.09, 0, 0, 0.016, 0.14, 0.014, 10)
  tHandle.rotation.z = PI / 2
  const tFerrule = cyl(trowel, brass, -0.015, 0, 0, 0.014, 0.025, 0.014, 10)
  tFerrule.rotation.z = PI / 2
  box(trowel, iron, 0.065, -0.004, 0, 0.14, 0.012, 0.062, true)

  // =========================================================================
  // 3. HAMMERED COPPER WATERING CAN (HERO PROP)
  // =========================================================================
  const can = group(g, -0.184, 0.069, 0.358)
  can.rotation.y = -0.279

  // Sculpted tapered hammered-copper vessel body
  lathe(can, copper, [
    [0, 0],
    [0.215, 0],
    [0.222, 0.025],
    [0.21, 0.2],
    [0.192, 0.38],
    [0.198, 0.405],
    [0.184, 0.415],
    [0.172, 0.39],
    [0.184, 0.163],
    [0, 0.163],
  ])
  cyl(can, '~#315b54', 0, 0.287, 0, 0.177, 0.008, 0.177, 48)
  // Rolled brass trim rings at base, mid-belly & top rim
  ring(can, brass, 0, 0.022, 0, 0.22, 0.014)
  ring(can, brass, 0, 0.215, 0, 0.208, 0.009)
  ring(can, brass, 0, 0.408, 0, 0.194, 0.015)

  // Half-covered splash guard hood on top with rolled brass edge
  const hood = obj(
    can,
    cached('can-hood', () => new T.CylinderGeometry(0.188, 0.188, 0.011, 48, 1, false, PI, PI)),
    copperDark,
    0,
    0.412,
    0,
  )
  hood.rotation.y = 0.014
  bar(can, brass, V(0.002, 0.413, -0.185), V(-0.002, 0.413, 0.185), 0.006)
  // Vertical riveted seam strip on the body
  box(can, copperDark, 0, 0.21, 0.206, 0.022, 0.37, 0.008)
  for (let r = 0; r < 5; r++) {
    orb(can, brass, 0, 0.065 + r * 0.072, 0.212, 0.007)
  }

  // Curved rear pouring handle & overarching top carry handle
  tube(
    can,
    copper,
    [
      [0.195, 0.09, 0],
      [0.345, 0.18, 0],
      [0.355, 0.35, 0],
      [0.19, 0.39, 0],
    ],
    0.02,
  )
  tube(
    can,
    brass,
    [
      [0.16, 0.405, 0],
      [0.08, 0.565, 0],
      [-0.08, 0.565, 0],
      [-0.16, 0.405, 0],
    ],
    0.015,
  )

  // Sculpted tapered long copper spout + brass strut brace
  bar(can, copper, V(-0.165, 0.095, 0), V(-0.555, 0.485, 0), 0.056, 0.026)
  // Brass collar where spout joins can body
  const collar = ring(can, brass, -0.195, 0.125, 0, 0.055, 0.01)
  collar.rotation.z = PI / 4
  // Delicate brass support strut between upper can rim & spout neck
  bar(can, brass, V(-0.18, 0.37, 0), V(-0.42, 0.35, 0), 0.009)

  // Perforated flared brass rose (sprinkler) head
  const rose = group(can, -0.56, 0.49, 0)
  rose.rotation.z = 0.78
  cyl(rose, brass, 0, 0.045, 0, 0.088, 0.085, 0.026, 20)
  ring(rose, copperDark, 0, 0.086, 0, 0.089, 0.009)
  // Domed perforated brass sprinkler face
  orb(rose, '@#b9914e', 0, 0.086, 0, 0.084, 0.026, 0.084)
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    orb(rose, iron, cos(a) * 0.052, 0.104, sin(a) * 0.052, 0.0055)
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5
    orb(rose, iron, cos(a) * 0.024, 0.11, sin(a) * 0.024, 0.0055)
  }

  batch(g)
  return g
}

function outdoorFloristSpot(parent: T.Group) {
  const { x, z, w, d, tableY, chairOffset } = outdoorBench
  // parent is inside `gear` (positioned at toolsOrigin), so offset by -toolsOrigin for exact world (x, 0, z)
  const spot = group(parent, x - toolsOrigin.x, 0, z - toolsOrigin.z)
  spot.name = 'outdoor-florist-bench'

  // =========================================================================
  // 1. CLEAN MOSSY FLAGSTONE PATIO (3.8m × 2.6m, zero grass/flowers poking through)
  // =========================================================================
  const patioW = 3.8
  const patioD = 2.6
  const patioZ = 0.08 // subtle shift toward chair side so table & chair sit cleanly centered on stone
  const stoneCols = ['s#b5ad9a', 's#a69f8d', 's#979080', 's#bfb6a3']

  // Solid mortar bedding slab under the flagstones
  const bed = box(spot, 's#7c7769', 0, 0.008, patioZ, patioW + 0.06, 0.018, patioD + 0.06, true)
  bed.castShadow = false

  // Interlocking rounded rectangular flagstone slabs (6 × 4 grid, top surface ~0.022m)
  const cols = 6
  const rows = 4
  const cellW = patioW / cols
  const cellD = patioD / rows
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const stagger = (r % 2 ? 0.035 : -0.035) * (c > 0 && c < cols - 1 ? 1 : 0)
      const sx = -patioW * 0.5 + (c + 0.5) * cellW + stagger
      const sz = patioZ - patioD * 0.5 + (r + 0.5) * cellD
      const slab = box(
        spot,
        stoneCols[(r * 3 + c) % stoneCols.length],
        sx,
        0.015 + R(-0.002, 0.002),
        sz,
        cellW - 0.032,
        0.022,
        cellD - 0.032,
        true,
      )
      slab.rotation.y = R(-0.012, 0.012)
      slab.castShadow = false
    }
  }
  // Low velvet moss cushions tucked strictly along the outer patio perimeter corners
  const edgeMoss: [number, number][] = [
    [-1.88, patioZ - 1.24],
    [1.88, patioZ - 1.22],
    [-1.86, patioZ + 1.24],
    [1.86, patioZ + 1.22],
    [-0.95, patioZ - 1.31],
    [1.05, patioZ - 1.3],
    [0.2, patioZ + 1.31],
  ]
  for (const [mx, mz] of edgeMoss) {
    orb(spot, '#5c7548', mx, 0.02, mz, R(0.11, 0.16), 0.026, R(0.08, 0.12), true)
  }

  // =========================================================================
  // 2. HANDCRAFTED RECTANGULAR RUSTIC OAK FLORIST WORKBENCH (2.6m × 1.05m)
  // =========================================================================
  const tableTopY = tableY - 0.08 // 0.96m tabletop surface, turntable top flush at tableY = 1.04m
  const plankCount = 4
  const plankD = (d - 0.03) / plankCount
  const plankTones = [oak, 'w#ad825e', 'w#9a704f', oak]

  // Thick beveled rustic oak tabletop planks (top flush at tableTopY = 0.96m)
  for (let i = 0; i < plankCount; i++) {
    const pz = -d * 0.5 + 0.015 + (i + 0.5) * plankD
    box(
      spot,
      plankTones[i % plankTones.length],
      0,
      tableTopY - 0.03,
      pz,
      w - 0.08,
      0.06,
      plankD - 0.006,
      true,
    )
  }
  // Breadboard end-grain oak trim strips & subtle brass corner plates
  for (const sx of [-1, 1]) {
    box(spot, walnut, sx * (w * 0.5 - 0.038), tableTopY - 0.03, 0, 0.076, 0.062, d, true)
    for (const sz of [-1, 1]) {
      box(
        spot,
        brass,
        sx * (w * 0.5 - 0.02),
        tableTopY - 0.03,
        sz * (d * 0.5 - 0.02),
        0.048,
        0.066,
        0.048,
        true,
      )
    }
  }

  // Warm walnut apron frame & two subtle front tool drawers with brass pulls
  const legX = w * 0.5 - 0.13 // ±1.17m
  const legZ = d * 0.5 - 0.11 // ±0.415m
  const apronY = tableTopY - 0.105
  for (const sz of [-1, 1]) {
    box(spot, walnut, 0, apronY, sz * legZ, legX * 2, 0.095, 0.045, true)
  }
  for (const sx of [-1, 1]) {
    box(spot, walnut, sx * legX, apronY, 0, 0.045, 0.095, legZ * 2, true)
  }
  // Two shallow drawers along the +Z front apron facing the florist
  for (const dx of [-0.66, 0.66]) {
    box(spot, oak, dx, apronY, legZ + 0.022, 0.62, 0.074, 0.024, true)
    box(spot, '@#714835', dx, apronY, legZ + 0.036, 0.11, 0.032, 0.01, true)
    orb(spot, brass, dx, apronY, legZ + 0.048, 0.014)
  }

  // 4 sturdy chamfered oak corner legs with brass foot ferrules & knee braces
  const legH = tableTopY - 0.058
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * legX
      const lz = sz * legZ
      box(spot, dark, lx, 0.02 + legH * 0.5, lz, 0.088, legH, 0.088, true)
      // Polished brass foot ferrule
      box(spot, brass, lx, 0.056, lz, 0.095, 0.074, 0.095, true)
      // Upper joinery knee brace along X
      bar(spot, walnut, V(lx, apronY - 0.14, lz), V(lx - sx * 0.16, apronY - 0.02, lz), 0.022)
    }
  }

  // Lower slatted oak storage shelf at y = 0.28m
  const shelfY = 0.28
  for (const sx of [-1, 1]) {
    box(spot, dark, sx * legX, shelfY - 0.018, 0, 0.052, 0.044, legZ * 2, true)
  }
  for (const sz of [-1, 1]) {
    box(spot, dark, 0, shelfY - 0.018, sz * legZ, legX * 2, 0.044, 0.052, true)
  }
  const slatCount = 5
  const slatSpanZ = legZ * 2 - 0.08
  for (let i = 0; i < slatCount; i++) {
    const sz = -slatSpanZ * 0.5 + ((i + 0.5) / slatCount) * slatSpanZ
    box(spot, i % 2 ? oak : 'w#9a704f', 0, shelfY, sz, legX * 2 - 0.04, 0.024, 0.115, true)
  }
  const shelfTopY = shelfY + 0.013

  // Woven basket on the lower storage shelf (left side)
  const basket = group(spot, -0.68, shelfTopY, 0.02)
  basket.scale.setScalar(0.86)
  lathe(basket, '#b88952', [
    [0, 0],
    [0.19, 0],
    [0.24, 0.12],
    [0.26, 0.28],
    [0.24, 0.3],
    [0.21, 0.28],
    [0.18, 0.04],
    [0, 0.04],
  ])
  for (const ry of [0.09, 0.18, 0.27]) ring(basket, '#8d6235', 0, ry, 0, 0.24 + ry * 0.07, 0.01)
  tube(
    basket,
    '#8d6235',
    [
      [-0.24, 0.28, 0],
      [-0.16, 0.46, 0],
      [0.16, 0.46, 0],
      [0.24, 0.28, 0],
    ],
    0.015,
  )

  // Two glazed ceramic spare vases on the lower storage shelf (right side)
  const spareVase1 = group(spot, 0.56, shelfTopY, -0.06)
  lathe(spareVase1, '~#4c7f78', [
    [0, 0],
    [0.105, 0],
    [0.145, 0.11],
    [0.135, 0.23],
    [0.082, 0.31],
    [0.095, 0.37],
    [0.08, 0.37],
    [0.075, 0.31],
  ])
  ring(spareVase1, brass, 0, 0.365, 0, 0.092, 0.007)
  ring(spareVase1, brass, 0, 0.025, 0, 0.112, 0.006)

  const spareVase2 = group(spot, 0.88, shelfTopY, 0.1)
  lathe(spareVase2, '~#efe2c8', [
    [0, 0],
    [0.09, 0],
    [0.12, 0.09],
    [0.112, 0.21],
    [0.072, 0.28],
    [0.084, 0.33],
    [0.07, 0.33],
  ])
  ring(spareVase2, '~#2d5498', 0, 0.18, 0, 0.116, 0.007)
  ring(spareVase2, brass, 0, 0.325, 0, 0.082, 0.006)

  // =========================================================================
  // 3. CENTERED WOODEN TURNTABLE (y = 0.96..1.04m, |x| <= 0.48m, clear center!)
  // =========================================================================
  cyl(spot, dark, 0, tableTopY + 0.022, 0, 0.42, 0.044, 0.44, 40)
  cyl(spot, oak, 0, tableY - 0.02, 0, 0.48, 0.04, 0.47, 44)
  ring(spot, brass, 0, tableY - 0.005, 0, 0.468, 0.008)

  // =========================================================================
  // 4. LEFT WING PROPS (x ≈ -0.82..-1.12, leaving |x| < 0.56 completely clear)
  // =========================================================================
  // Open botanical grimoire / sketchbook with crimson ribbon bookmark
  const grimoire = group(spot, -0.97, tableTopY + 0.014, -0.02)
  grimoire.rotation.y = 0.22
  box(grimoire, '#5b2a1e', 0, 0, 0, 0.46, 0.028, 0.32, true)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(grimoire, brass, sx * 0.215, 0.004, sz * 0.145, 0.042, 0.032, 0.04)
    }
    box(grimoire, '#f8edd4', sx * 0.106, 0.02, 0, 0.212, 0.016, 0.292, true).rotation.z = sx * -0.05
    for (let j = 0; j < 6; j++) {
      box(grimoire, '#bfa074', sx * 0.106, 0.032, j * 0.036 - 0.092, 0.14 + R(-0.03, 0.01), 0.002, 0.005)
    }
  }
  // Tiny pressed botanical bloom sketch on the right open page
  orb(grimoire, '#d8686a', 0.11, 0.033, -0.02, 0.024, 0.003, 0.024)
  orb(grimoire, '#5c8a52', 0.095, 0.032, 0.02, 0.012, 0.002, 0.032).rotation.y = 0.4
  // Crimson ribbon bookmark
  box(grimoire, '#b12e2e', 0.004, 0.035, 0.04, 0.016, 0.004, 0.31)

  // Brass florist shears resting in front-left wing
  const shears = group(spot, -0.84, tableTopY + 0.014, 0.3)
  shears.rotation.y = 0.62
  for (const s of [-1, 1]) {
    const handle = ring(shears, brass, s * 0.044, 0, 0.082, 0.038, 0.009)
    handle.scale.y *= 1.32
    bar(shears, '@#b2b2a4', V(s * 0.028, 0, 0.036), V(-s * 0.025, 0, -0.155), 0.012, 0.003)
  }
  orb(shears, brass, 0, 0.01, -0.024, 0.016)

  // 3 rolled spools of satin ribbon & hemp twine tucked along the back-left wing
  const uprightSpools: [number, number, string, number][] = [
    [-1.12, -0.32, '#d97c88', 0.115], // rose satin ribbon
    [-0.95, -0.36, '#7fa69b', 0.098], // sage silk ribbon
  ]
  for (const [sx, sz, col, h] of uprightSpools) {
    const sp = group(spot, sx, tableTopY, sz)
    cyl(sp, oak, 0, 0.009, 0, 0.056, 0.018, 0.056, 18)
    cyl(sp, col, 0, 0.018 + h * 0.5, 0, 0.047, h, 0.047, 20)
    cyl(sp, oak, 0, 0.027 + h, 0, 0.056, 0.018, 0.056, 18)
    cyl(sp, dark, 0, 0.027 + h + 0.008, 0, 0.016, 0.012, 0.016, 12)
  }
  // Natural hemp twine spool resting on its side beside the satin spools
  const twine = group(spot, -0.78, tableTopY + 0.048, -0.33)
  twine.rotation.set(0, 0.42, PI / 2)
  cyl(twine, walnut, 0, -0.052, 0, 0.048, 0.014, 0.048, 18)
  cyl(twine, '#c7a26c', 0, 0, 0, 0.043, 0.09, 0.043, 20)
  for (let k = -2; k <= 2; k++) ring(twine, '#b08a54', 0, k * 0.016, 0, 0.043, 0.004)
  cyl(twine, walnut, 0, 0.052, 0, 0.048, 0.014, 0.048, 18)

  // =========================================================================
  // 5. RIGHT WING PROPS (x ≈ +0.78..+1.12, leaving |x| < 0.56 completely clear)
  // =========================================================================
  // Steaming glazed ceramic teacup on a saucer
  const cup = group(spot, 0.86, tableTopY + 0.004, 0.16)
  cup.scale.setScalar(0.76)
  steam(cup)
  cyl(cup, '~#376462', 0, 0.016, 0, 0.205, 0.022, 0.174, 24)
  cyl(cup, '~#f8e3b9', 0, 0.118, 0, 0.128, 0.194, 0.081, 24)
  cyl(cup, '#914821', 0, 0.218, 0, 0.114, 0.006, 0.114, 20)
  ring(cup, brass, 0, 0.217, 0, 0.123, 0.007)
  ring(cup, '~#eedab1', 0.123, 0.132, 0, 0.069, 0.013).rotation.x = 0

  // Charming glass misting spray bottle (bình xịt sương) with brass nozzle
  const mister = group(spot, 1.1, tableTopY, -0.18)
  mister.rotation.y = -0.55
  const misterGlassMat = new T.MeshPhysicalMaterial({
    color: 0xdcf4ef,
    roughness: 0.12,
    metalness: 0.02,
    ior: 1.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.58,
  })
  const misterWaterMat = new T.MeshPhysicalMaterial({
    color: 0x7fd4e6,
    roughness: 0.1,
    transparent: true,
    opacity: 0.46,
  })
  const bottleGeo = cached('mister-bottle', () => {
    const pts = [
      [0, 0],
      [0.062, 0],
      [0.078, 0.032],
      [0.082, 0.095],
      [0.062, 0.155],
      [0.032, 0.192],
      [0.028, 0.218],
    ].map((a) => new T.Vector2(a[0], a[1]))
    return new T.LatheGeometry(pts, 28)
  })
  obj(mister, bottleGeo, misterGlassMat)
  const waterMesh = obj(
    mister,
    cached('mister-water', () => new T.CylinderGeometry(0.068, 0.064, 0.095, 20)),
    misterWaterMat,
    0,
    0.056,
    0,
  )
  waterMesh.castShadow = false
  // Brass pump collar, vertical plunger, arched finger trigger & fine mist nozzle
  cyl(mister, brass, 0, 0.228, 0, 0.034, 0.032, 0.032, 18)
  ring(mister, brass, 0, 0.244, 0, 0.034, 0.005)
  cyl(mister, brass, 0, 0.272, 0, 0.013, 0.062, 0.013, 14)
  cyl(mister, brass, 0, 0.306, 0, 0.024, 0.012, 0.022, 16)
  // Horizontal brass misting nozzle pointing toward the bouquet
  const nozzle = cyl(mister, brass, -0.044, 0.282, 0, 0.008, 0.072, 0.012, 12)
  nozzle.rotation.z = PI / 2
  // Delicate brass finger ring & squeeze lever
  ring(mister, brass, 0.048, 0.248, 0, 0.024, 0.006).rotation.x = 0
  tube(
    mister,
    brass,
    [
      [0, 0.304, 0],
      [0.048, 0.296, 0],
      [0.062, 0.268, 0],
    ],
    0.0055,
  )

  // Tiny porcelain bud vase with a single delicate blooming sprig
  const budVase = group(spot, 0.84, tableTopY, -0.29)
  lathe(budVase, '~#f2e9d6', [
    [0, 0],
    [0.038, 0],
    [0.052, 0.045],
    [0.046, 0.1],
    [0.022, 0.145],
    [0.028, 0.172],
    [0.021, 0.172],
  ])
  ring(budVase, brass, 0, 0.169, 0, 0.026, 0.0035)
  tube(
    budVase,
    '#4a7a48',
    [
      [0, 0.15, 0],
      [0.012, 0.21, 0.006],
      [0.028, 0.275, 0.014],
    ],
    0.004,
  )
  orb(budVase, '#588c54', 0.016, 0.215, 0.016, 0.009, 0.024, 0.004).rotation.set(0.4, 0.3, -0.5)
  orb(budVase, '#f4a6a3', 0.03, 0.285, 0.015, 0.022, 0.024, 0.022)
  orb(budVase, '#fde2e1', 0.03, 0.295, 0.015, 0.014, 0.016, 0.014)

  // Scattered colorful botanical petals on the right wing (clear of center turntable)
  const petalCoords: [number, number, string][] = [
    [0.64, 0.26, '#f67a7c'],
    [0.68, 0.35, '#ffe787'],
    [0.74, 0.02, '#e85a4f'],
    [0.98, 0.34, '#f4a6a3'],
    [1.06, 0.26, '#fff3bb'],
    [1.14, 0.12, '#9a7bb8'],
    [0.67, -0.18, '#f67a7c'],
    [0.96, -0.06, '#ffe787'],
    [1.02, 0.04, '#e85a4f'],
  ]
  for (const [px, pz, pcol] of petalCoords) {
    orb(spot, pcol, px, tableTopY + 0.005, pz, 0.028, 0.006, 0.015).rotation.y = R(-PI, PI)
  }

  // =========================================================================
  // 6. CARVED WOODEN GARDEN CHAIR (angled warmly toward the rectangular desk)
  // =========================================================================
  const chair = group(spot, chairOffset.x, 0, chairOffset.z)
  chair.rotation.y = Math.atan2(-chairOffset.x * 0.42, -chairOffset.z)
  const seatY = 0.47
  const seatW = 0.48
  const seatD = 0.46

  // 4 tapered oak legs + H-stretchers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * 0.195
      const lz = sz * 0.185
      bar(chair, dark, V(lx * 1.08, 0.02, lz * 1.08), V(lx, seatY - 0.02, lz), 0.025, 0.021)
    }
    bar(chair, walnut, V(sx * 0.205, 0.16, -0.19), V(sx * 0.205, 0.16, 0.19), 0.015)
  }
  bar(chair, walnut, V(-0.205, 0.18, 0), V(0.205, 0.18, 0), 0.016)

  // Beveled oak seat & soft cream-linen padded seat cushion
  box(chair, oak, 0, seatY, 0, seatW, 0.048, seatD, true)
  box(chair, '#f5ebd6', 0, seatY + 0.042, 0.01, seatW - 0.055, 0.046, seatD - 0.06, true)
  box(chair, '#d8c5a0', 0, seatY + 0.025, 0.01, seatW - 0.048, 0.012, seatD - 0.052, true)

  // Arched slatted wooden backrest on local -Z side (facing desk along +Z)
  for (const sx of [-1, 1]) {
    bar(chair, dark, V(sx * 0.195, seatY, -0.195), V(sx * 0.21, seatY + 0.54, -0.25), 0.024, 0.02)
    orb(chair, brass, sx * 0.21, seatY + 0.56, -0.252, 0.022)
  }
  box(chair, oak, 0, seatY + 0.48, -0.244, 0.44, 0.095, 0.032, true)
  box(chair, walnut, 0, seatY + 0.14, -0.21, 0.39, 0.042, 0.026, true)
  for (let s = -1; s <= 1; s++) {
    bar(chair, oak, V(s * 0.1, seatY + 0.15, -0.212), V(s * 0.105, seatY + 0.47, -0.242), 0.018, 0.016)
  }
}

const _zeroMat = new T.Matrix4().makeScale(0, 0, 0)

export interface WildPatch extends BushEntry {
  id: string
  x: number
  z: number
  left: number
  respawnAt: number
}

export function syncBush(entry: BushEntry) {
  let aliveCount = 0
  for (let k = 0; k < entry.alive.length; k++) {
    if (entry.alive[k]) {
      aliveCount++
      entry.flowers.setMatrixAt(k, entry.baseF[k])
      entry.foliage.setMatrixAt(k, entry.baseL[k])
      entry.stems.setMatrixAt(k, entry.baseS[k])
    } else {
      entry.flowers.setMatrixAt(k, _zeroMat)
      entry.foliage.setMatrixAt(k, _zeroMat)
      entry.stems.setMatrixAt(k, _zeroMat)
    }
  }
  entry.flowers.instanceMatrix.needsUpdate = true
  entry.foliage.instanceMatrix.needsUpdate = true
  entry.stems.instanceMatrix.needsUpdate = true
  const show = aliveCount > 0
  entry.flowers.visible = show
  entry.foliage.visible = show
  entry.stems.visible = show
}

export function respawnWild(w: WildPatch, newId: string, newX: number, newZ: number) {
  w.g.position.set(newX, ground(newX, newZ), newZ)
  // The new species has a different socket, curve, and leaf placement.
  // Recreate the three instance buffers while retaining shared geometries.
  for (const mesh of [w.flowers, w.foliage, w.stems]) {
    w.g.remove(mesh)
    mesh.dispose()
  }
  Object.assign(w, makeBushEntry(w.g, newId, w.alive.length, 0.92, w.h))
  w.id = newId
  w.x = newX
  w.z = newZ
  w.alive.fill(true)
  w.left = w.alive.length
  w.respawnAt = 0
  const seconds = performance.now() * 0.001
  for (const pose of w.poses) sprout(pose, seconds)
  syncBush(w)
  w.g.visible = true
}

function makeBushEntry(
  g: T.Group,
  id: string,
  count: number,
  radius: number,
  h: number,
  fixedPlot = false,
): BushEntry {
  const flowers = bush(g, id, count, radius, h, 2, true, fixedPlot)
  flowers.userData.lod = 2
  return prepareBush(g, flowers, id, h)
}

export function garden(scene: T.Scene) {
  const landscape = group(scene)
  meadow(landscape)
  const clusters = plots.map(({ id, x, z, h }) => {
    const g = group(scene, x, ground(x, z), z)
    return makeBushEntry(g, id, 6, 1.45, h, true)
  })
  const wilds: WildPatch[] = initialWildSpots.map((spot) => {
    const g = group(scene, spot.x, ground(spot.x, spot.z), spot.z)
    const entry = makeBushEntry(g, spot.id, 4, 0.92, spot.h)
    return {
      ...entry,
      id: spot.id,
      x: spot.x,
      z: spot.z,
      left: 4,
      respawnAt: 0,
    }
  })
  const w = well(scene),
    gear = tools(scene)
  const benchGroup = group(gear)
  outdoorFloristSpot(benchGroup)
  batch(benchGroup)
  return { ...w, gear, clusters, wilds, syncBush, respawnWild, landscape }
}
