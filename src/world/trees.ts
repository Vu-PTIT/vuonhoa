import { banyanSpray, featherSpray, flameSpray } from './canopy'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import { R, TAU, PI, V } from './shapes'
import { canopyLight, bakeCanopyLight } from './canopyLight'
import { ground, stones, treeSpots, ruins, rockAt } from './plan'
import { air, pigment } from './horizon'

const { sin, cos, abs, pow, min, max, hypot } = Math

// ─── Geometry Helpers ────────────────────────────────────────────────────────

type RawGeo = {
  pos: number[]
  norm: number[]
  uv: number[]
  extra?: number[]
  idx: number[]
}

function toBufferGeometry(g: RawGeo, extraName?: string, extraSize = 2): T.BufferGeometry {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(g.pos, 3))
  if (g.norm.length) geo.setAttribute('normal', new T.Float32BufferAttribute(g.norm, 3))
  if (g.uv.length) geo.setAttribute('uv', new T.Float32BufferAttribute(g.uv, 2))
  if (extraName && g.extra && g.extra.length)
    geo.setAttribute(extraName, new T.Float32BufferAttribute(g.extra, extraSize))
  geo.setIndex(g.idx)
  if (!g.norm.length) geo.computeVertexNormals()
  return geo
}

function appendRaw(target: RawGeo, src: RawGeo) {
  const base = target.pos.length / 3
  for (let i = 0; i < src.pos.length; i++) target.pos.push(src.pos[i])
  for (let i = 0; i < src.norm.length; i++) target.norm.push(src.norm[i])
  for (let i = 0; i < src.uv.length; i++) target.uv.push(src.uv[i])
  if (target.extra && src.extra) {
    for (let i = 0; i < src.extra.length; i++) target.extra.push(src.extra[i])
  }
  for (let i = 0; i < src.idx.length; i++) target.idx.push(src.idx[i] + base)
}

/**
 * Builds a tapered, optionally buttress-fluted sculpted branch/trunk tube along a CatmullRomCurve3.
 * UV.x = circumferential angle [0..1], UV.y = length parameter t [0..1].
 * extra = [arc length for bark or sway weight for hanging roots, starting radius]
 */
function loftTube(
  pts: T.Vector3[],
  segs: number,
  radSegs: number,
  r0: number,
  r1: number,
  opts: {
    flare?: number
    ribFreq?: number
    ribAmp?: number
    seed?: number
    sway?: (t: number) => number
  } = {},
): RawGeo {
  const curve = new T.CatmullRomCurve3(pts)
  const flare = opts.flare ?? 0
  const ribFreq = opts.ribFreq ?? 0
  const ribAmp = opts.ribAmp ?? 0
  const seed = opts.seed ?? 0
  let length = 0
  const previous = pts[0].clone()

  const pos: number[] = []
  const norm: number[] = []
  const uv: number[] = []
  const extra: number[] = []
  const idx: number[] = []

  const tangent = curve.getTangent(0).normalize()
  let normal = new T.Vector3(0, 1, 0)
  if (abs(tangent.dot(normal)) > 0.92) normal.set(1, 0, 0)
  const binormal = new T.Vector3().crossVectors(tangent, normal).normalize()
  normal.crossVectors(binormal, tangent).normalize()

  const prevTan = tangent.clone()
  const rotQ = new T.Quaternion()

  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    const c = curve.getPoint(t)
    length += c.distanceTo(previous)
    previous.copy(c)
    const curTan = curve.getTangent(t).normalize()
    if (i > 0) {
      rotQ.setFromUnitVectors(prevTan, curTan)
      normal.applyQuaternion(rotQ).normalize()
      binormal.crossVectors(curTan, normal).normalize()
      prevTan.copy(curTan)
    }

    const baseR = r0 + (r1 - r0) * pow(t, 0.85) + flare * pow(1 - t, 3.1)
    const swayW = opts.sway ? opts.sway(t) : 0

    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs
      const a = u * TAU
      const ca = cos(a)
      const sa = sin(a)

      let r = baseR
      let slope = 0
      if (ribFreq > 0) {
        const buttress = pow(1 - t, 1.8)
        const gnarl =
          sin(a * ribFreq + t * 2.6 + seed) * 0.65 +
          cos(a * (ribFreq - 2) - t * 4.1 + seed * 1.7) * 0.35
        r *= 1 + ribAmp * (0.28 + 0.72 * buttress) * gnarl
        slope =
          ribAmp *
          (0.28 + 0.72 * buttress) *
          (cos(a * ribFreq + t * 2.6 + seed) * 0.65 * ribFreq -
            sin(a * (ribFreq - 2) - t * 4.1 + seed * 1.7) * 0.35 * (ribFreq - 2))
      }

      const nx = normal.x * ca + binormal.x * sa
      const ny = normal.y * ca + binormal.y * sa
      const nz = normal.z * ca + binormal.z * sa

      pos.push(c.x + nx * r, c.y + ny * r, c.z + nz * r)
      // Rotate the shading normal across the ridges of the buttress.
      norm.push(
        nx + slope * (normal.x * sa - binormal.x * ca),
        ny + slope * (normal.y * sa - binormal.y * ca),
        nz + slope * (normal.z * sa - binormal.z * ca),
      )
      uv.push(u, t)
      extra.push(opts.sway ? swayW : length, r0)
    }
  }

  const stride = radSegs + 1
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j
      const b = a + 1
      const c = a + stride
      const d = c + 1
      idx.push(a, b, c, b, d, c)
    }
  }

  // Close cut ends even where a fork rises above its parent limb.
  for (let j = 1; j < radSegs - 1; j++) {
    const end = segs * stride
    idx.push(0, j + 1, j, end, end + j, end + j + 1)
  }
  return { pos, norm, uv, extra, idx }
}

// ─── Shared Mossy Granite / Limestone Shader (used by boulders & ruins) ──────

export function createMossyStoneMaterial(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: air,
    vertexShader: `
      varying vec3 vWorld;
      varying vec3 vNorm;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNorm = normalize(vec3(vec4(normalMatrix*normal,0.)*viewMatrix));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader:
      pigment +
      `
      varying vec3 vWorld;
      varying vec3 vNorm;
      void main() {
        vec3 N = normalize(vNorm);
        // Tri-planar-inspired rock coordinates for seamless strata & grain
        vec2 strataUV = vec2(vWorld.x * 0.55 + vWorld.z * 0.45, vWorld.y * 2.15);
        vec2 detailUV = vWorld.xz * 0.85 + vec2(vWorld.y * 0.63, -vWorld.y * 0.47);

        float strata = wash(strataUV * vec2(1.4, 3.8));
        float macro = wash(detailUV * 2.4);
        float micro = wash(detailUV * 17.5);
        vec3 weights=pow(abs(N),vec3(4.));weights/=dot(weights,vec3(1.));
        vec3 grainP=vWorld*78.;
        float grit=dot(weights,vec3(n(grainP.yz),n(grainP.xz),n(grainP.xy)));
        float fine = dot(weights,vec3(wash(grainP.yz*.43),wash(grainP.xz*.43),wash(grainP.xy*.43)));
        float line=wash(vec2(vWorld.x+vWorld.z*.64, vWorld.y*3.4)+macro*.51);
        float seam=1.-smoothstep(.014,.036,abs(line-.49));
        float chips=smoothstep(.59,.78,fine+.13*(grit-.5));

        // Sharp ridged crack pattern
        float crackWave = abs(wash(detailUV * 5.2 + vec2(strata * 0.6, macro * 0.5)) - 0.5);
        float crack = (1.0 - smoothstep(0.0, 0.026, crackWave))*smoothstep(.45,.69,macro);

        // Screen-space micro-bump normal perturbation via dFdx/dFdy
        float h = strata * 0.42 + micro * 0.36 + fine * 0.22 - crack * 0.38;
        vec3 dPdx = dFdx(vWorld);
        vec3 dPdy = dFdy(vWorld);
        float dHdx = dFdx(h);
        float dHdy = dFdy(h);
        vec3 r1 = cross(dPdy, N);
        vec3 r2 = cross(N, dPdx);
        float det = dot(dPdx, r1);
        vec3 bumpGrad = (abs(det) > 1e-6) ? ((r1 * dHdx + r2 * dHdy) / det) : vec3(0.0);
        vec3 bumpedN = normalize(N - bumpGrad * .0042 / (1.+.008*length(bumpGrad)));

        vec3 sunDir = sunAxis;
        float ndl = dot(bumpedN, sunDir);
        float diff = smoothstep(-0.25, 0.92, ndl + (strata - 0.5) * 0.22);

        // Weathered stratified granite / limestone palette
        vec3 darkStone = vec3(0.085, 0.098, 0.115);
        vec3 midStone  = vec3(0.245, 0.242, 0.224);
        vec3 warmStone = vec3(0.445, 0.428, 0.382);
        vec3 rock = mix(darkStone, midStone, smoothstep(0.08, 0.58, diff + strata * 0.18));
        rock = mix(rock, warmStone, smoothstep(0.55, 0.98, diff + micro * 0.16));

        // Horizontal sedimentary mineral bands
        float band = smoothstep(0.32, 0.72, sin(vWorld.y * 7.5 + strata * 4.5) * 0.5 + 0.5);
        rock *= mix(0.84, 1.12, band);

        // Deep dark crevice cracks & weathered cavities
        rock = mix(rock, vec3(0.032, 0.038, 0.044), crack * 0.78);

        // Pale grey-gold / sage-cream lichen patches on sloped faces
        float lichenNoise = wash(detailUV * 6.4 + 11.3);
        float lichenMask = smoothstep(0.61, 0.74, lichenNoise + micro * 0.16)
          * smoothstep(0.15, 0.55, bumpedN.y + 0.25)
          * (1.0 - crack);
        vec3 lichenCol = mix(vec3(0.42, 0.45, 0.36), vec3(0.64, 0.62, 0.46), fine);
        rock = mix(rock, lichenCol * (0.45 + 0.65 * diff), lichenMask * 0.62);

        // Thick lush velvet moss carpeting upward-facing ledges
        float mossHeight = mix(N.y,bumpedN.y,.18)*.82 + macro*.53 + fine*.48 + grit*.06 - .34 - crack*.32;
        float mossMask = smoothstep(0.76, 0.96, mossHeight);
        vec3 deepMoss = vec3(0.042, 0.094, 0.037);
        vec3 brightMoss = vec3(0.196, 0.292, 0.081);
        vec3 mossCol = mix(deepMoss, brightMoss, smoothstep(0.2, 0.85, diff + micro * 0.28));

        // Velvet rim sheen on moss & sunlit stone edge
        vec3 V = normalize(cameraPosition - vWorld);
        float fresnel = pow(1.0 - max(0.0, dot(bumpedN, V)), 3.0);
        mossCol += vec3(0.12, 0.19, 0.04) * fresnel * (0.35 + 0.65 * max(0.0, ndl));

        vec3 col = mix(rock, mossCol, mossMask);

        // Phase-reactive warm sunlit rim highlight
        vec3 rimTint = phase < 0.5
          ? vec3(0.32, 0.34, 0.26)
          : (phase < 1.5 ? vec3(0.62, 0.31, 0.12) : vec3(0.14, 0.22, 0.38));
        col += rimTint * fresnel * max(0.0, ndl + 0.25) * 0.42;

        // Subtle grain modulation & day/dusk/night tint
        col*=.65+.63*fine+.26*(grit-.5);
        col*=1.-.22*seam*(1.-mossMask)-.27*chips;
        col+=vec3(.073,.081,.059)*smoothstep(.65,.91,grit)*smoothstep(.44,.66,fine);
        float wet=smoothstep(.46,.78,macro+.25*(1.-N.y))*(1.-mossMask);
        float glaze=pow(max(0.,dot(reflect(-sunDir,bumpedN),V)),22.);
        col*=mix(.88,.72,mossMask)*(1.-.29*wet);
        col+=vec3(.32,.35,.34)*wet*(.41*glaze+.1*fresnel);
        col*=1.-.21*crack-.13*seam;
        col = tint(col);

        // Atmospheric distance haze matching meadow
        float d = distance(cameraPosition, vWorld);
        col = mix(col, tint(vec3(0.39, 0.547, 0.62)), smoothstep(10.0, 52.0, d) * 0.58);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

// ─── Bark & Aerial Root Shaders ──────────────────────────────────────────────

type TreeLight = ReturnType<typeof bakeCanopyLight>

function createBarkMaterial(kind: TreeSpot['kind'], light: TreeLight) {
  return new T.ShaderMaterial({
    uniforms: { ...air, ...light },
    vertexShader: `
      attribute vec2 aWood;
      varying vec3 vWorld, vNorm, vBark;
      void main() {
        vec4 wp = modelMatrix * vec4(position,1.);
        vWorld = wp.xyz;
        vNorm = normalize(mat3(modelMatrix) * normal);
        // Circular coordinates keep furrows continuous around bends and across the seam.
        float a = uv.x*6.2831853;
        vBark = vec3(vec2(cos(a),sin(a))*aWood.y, aWood.x);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader:
      pigment +
      canopyLight +
      `
      varying vec3 vWorld, vNorm, vBark;
      void main() {
        vec3 N = normalize(vNorm);
        vec3 sun = sunAxis;
        vec2 q = vWorld.xz + vWorld.y*vec2(.34,.75);
        float patchiness = wash(q*2.8);
        vec2 uvB = vBark.xy*12. + vBark.z*vec2(1.97,2.54);
        uvB += (wash(uvB*.48)-.5)*1.18 + .54*patchiness;
        float ridges = wash(uvB*1.62);
        float cracks = 1.-smoothstep(.014,.09,abs(ridges+.14*(patchiness-.5)-.385));
        float fibre = wash(uvB*4.9 + vBark.z*3.);
        float fleck = n(q*94.);
        float near = 1.-smoothstep(3.,16.,length(cameraPosition-vWorld));
        float relief = ridges*.42 + fibre*.27 - cracks*.14 + fleck*.075;
        vec3 dx=dFdx(vWorld), dy=dFdy(vWorld);
        vec3 u=cross(dy,N), v=cross(N,dx);
        float det=dot(dx,u);
        vec3 grad=(u*dFdx(relief)+v*dFdy(relief))*sign(det)/max(1e-8,abs(det));
        N=normalize(N-grad*(.009+.011*near)/(1.+.018*length(grad)));
        float diff=smoothstep(-.25,.96,dot(N,sun));
        const bool banyan = ${kind === 'banyan'};
        vec3 wood = banyan ? vec3(.192,.164,.127) : vec3(.293,.257,.211);
        wood *= .66+.61*ridges+.62*(fibre-.46)+.42*(fleck-.5)*near+.42*(patchiness-.5);
        wood *= 1.-(banyan?.42:.22)*cracks;
        float lichen = smoothstep(.57,.71,patchiness+.32*(fleck-.5)+.24*(fibre-.5));
        wood = mix(wood,vec3(.285,.308,.205),lichen*.57);
        float moss = smoothstep(.6,.86,patchiness+N.y*.38+.28*(1.-smoothstep(.25,1.65,vWorld.y))+.12*(fleck-.5));
        wood=mix(wood,vec3(.084,.123,.033)*(.4+1.1*fibre),moss*.87);
        float cover = sunlight(vWorld,sun);
        float gaps = smoothstep(.38,.66,wash((vWorld.xz-vWorld.y*sun.xz/sun.y)*2.1));
        float direct = diff*(.18+.82*cover)*(.32+1.25*gaps);
        vec3 col=wood*(vec3(.303,.316,.291)*(.96+.26*N.y)+direct*vec3(1.19,1.02,.74));
        float d=distance(cameraPosition,vWorld);
        gl_FragColor=vec4(tint(mix(col,vec3(.39,.547,.62),smoothstep(12.,55.,d)*.54)),1.);
      }
    `,
  })
}

function createAerialRootMaterial(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: air,
    vertexShader:
      pigment +
      `
      attribute vec2 aRoot;
      varying vec3 vWorld;
      varying vec3 vNorm;
      varying float vT;
      void main() {
        vT = uv.y;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Gentle pendulum sway for hanging tips; anchored at branch & when rooted in earth
        float sway = aRoot.x;
        float w1 = sin(time * 1.35 + wp.x * 0.73 + wp.z * 0.61);
        float w2 = cos(time * 2.15 + wp.x * 1.17 - wp.z * 0.89);
        wp.x += (w1 * 0.11 + w2 * 0.04) * sway;
        wp.z += (w2 * 0.08 - w1 * 0.03) * sway;
        vWorld = wp.xyz;
        vNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader:
      pigment +
      `
      varying vec3 vWorld;
      varying vec3 vNorm;
      varying float vT;
      void main() {
        vec3 N = normalize(vNorm);
        float diff = smoothstep(-0.3, 0.9, dot(N, normalize(vec3(0.49, 0.58, -0.68))));
        float grain = wash(vec2(vWorld.x + vWorld.z, vWorld.y * 4.5));
        vec3 baseCol = mix(vec3(0.06, 0.041, 0.022), vec3(0.155, 0.104, 0.067), diff * 0.72 + grain * 0.28);
        // Hint of fresh olive-tan near hanging tips
        baseCol = mix(baseCol, vec3(0.104, 0.116, 0.046), smoothstep(0.65, 1.0, vT) * 0.35);
        vec3 col = tint(baseCol);
        float d = distance(cameraPosition, vWorld);
        col = mix(col, tint(vec3(0.39, 0.547, 0.62)), smoothstep(10.0, 52.0, d) * 0.58);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

// ─── Sculpted 3D Foliage & Blossom Geometries ────────────────────────────────

/**
 * 3D Blue Moon Weed (Sougetsu-sou / Hoa Nguyệt Lam) cluster:
 * Slender curving emerald stem, 2 basal leaves, and a 6-petal star-cupped luminous sky-blue bloom.
 * uv.y: 0 = stem/leaf, 1 = glowing blue petal, 2 = bright cyan-white core.
 */
function buildBlueMoonWeedGeo(): T.BufferGeometry {
  const g: RawGeo = { pos: [], norm: [], uv: [], idx: [] }

  // Helper to add a curved blade/stem
  const addRibbon = (
    x0: number,
    z0: number,
    yaw: number,
    reach: number,
    h: number,
    w: number,
    tag: number,
  ) => {
    const base = g.pos.length / 3
    const u = cos(yaw),
      v = sin(yaw)
    const steps: [number, number][] = [
      [0, -1],
      [0, 1],
      [0.55, -0.75],
      [0.55, 0.75],
      [1, 0],
    ]
    for (const [t, s] of steps) {
      g.pos.push(x0 + u * reach * t * t - v * s * w, h * t, z0 + v * reach * t * t + u * s * w)
      g.uv.push(t, tag)
    }
    g.idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4)
  }

  // Stem + 2 slender basal leaves
  const stemReach = 0.085
  const stemH = 0.44
  addRibbon(0, 0, 0.2, stemReach, stemH, 0.008, 0)
  addRibbon(0.01, 0, -1.7, 0.14, 0.24, 0.018, 0)
  addRibbon(-0.01, 0.01, 1.5, 0.12, 0.21, 0.016, 0)

  const hx = cos(0.2) * stemReach
  const hz = sin(0.2) * stemReach
  const hy = stemH

  // 6 delicate star-cupped sky-blue petals
  for (let p = 0; p < 6; p++) {
    const a = (p * TAU) / 6
    const ca = cos(a),
      sa = sin(a)
    const base = g.pos.length / 3
    const pts: [number, number, number, number][] = [
      [0, 0, 0, 0.0],
      [0.052, 0.022, -0.026, 0.55],
      [0.052, 0.022, 0.026, 0.55],
      [0.088, 0.036, -0.012, 0.88],
      [0.088, 0.036, 0.012, 0.88],
      [0.112, 0.044, 0, 1.0],
    ]
    for (const [lx, ly, lz, u] of pts) {
      g.pos.push(hx + lx * ca - lz * sa, hy + ly, hz + lx * sa + lz * ca)
      g.uv.push(u, 1)
    }
    g.idx.push(
      base,
      base + 1,
      base + 2,
      base + 1,
      base + 3,
      base + 2,
      base + 2,
      base + 3,
      base + 4,
      base + 3,
      base + 5,
      base + 4,
    )
  }

  // Glowing cyan-white star core
  const cBase = g.pos.length / 3
  g.pos.push(hx, hy + 0.032, hz)
  g.uv.push(1, 2)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6
    g.pos.push(hx + 0.021 * cos(a), hy + 0.014, hz + 0.021 * sin(a))
    g.uv.push(0.2, 2)
    g.idx.push(cBase, cBase + i + 1, cBase + 1 + ((i + 1) % 6))
  }

  return toBufferGeometry(g)
}

// ─── Instanced Foliage & Blossom Shaders ─────────────────────────────────────

function createCanopyMaterial(
  kind: 'banyan' | 'flamboyantLeaf' | 'flameBlossom',
  light: TreeLight,
) {
  return new T.ShaderMaterial({
    uniforms: { ...air, ...light },
    side: T.DoubleSide,
    vertexShader:
      pigment +
      `
      varying vec3 vWorld, vNorm, vTint;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vTint = instanceColor;
        vec4 p = modelMatrix * instanceMatrix * vec4(position,1.);
        vec3 anchor = (modelMatrix * instanceMatrix[3]).xyz;
        float wave = breezeAt(anchor.xz,time);
        float flutter = sin(time*3.75 + p.x*2.12-p.z*2.38+p.y);
        // Linear bending keeps the attachment points on their parent stalks.
        float flex = ${kind === 'flameBlossom' ? 'position.y' : 'position.x'};
        p.xyz += vec3(.068,.025,-.033)*wave*flex
               + vec3(.014,.022,.012)*flutter*uv.x;
        vWorld = p.xyz;
        vNorm = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader:
      pigment +
      canopyLight +
      `
      varying vec3 vWorld, vNorm, vTint;
      varying vec2 vUv;
      void main(){
        vec3 N=normalize(gl_FrontFacing?vNorm:-vNorm);
        vec3 V=normalize(cameraPosition-vWorld);
        vec3 sun=sunAxis;
        float lambert=dot(N,sun);
        float through=max(0.,-lambert);
        float back=pow(max(0.,dot(-sun,V)),3.);
        float grain=n(vWorld.xz*3.7+vWorld.y*2.3);
        float openSky=sunlight(vWorld,sun);
        float direct=(.14+.86*openSky)*(.8+.38*grain);
        float diffuse=.2+.8*max(0.,lambert);
        float rim=pow(1.-max(0.,dot(N,V)),3.);
        float mid=abs(vUv.y-.5);
        float pixel=max(.001,fwidth(vUv.y));
        float veins=1.-smoothstep(.006,.019+pixel,mid);
        veins+=.46*smoothstep(.89,1.,cos(47.*vUv.x-12.*mid-7.*mid*mid));
        float edge=smoothstep(.427,.5,mid);
        const bool floral = ${kind === 'flameBlossom'};
        vec3 albedo = ${kind === 'banyan' ? 'vec3(.116,.196,.063)' : 'vec3(.155,.225,.061)'} * vTint;
        albedo *= .78+.21*vUv.x+.16*grain;
        if(floral){
          albedo=mix(vec3(.94,.414,.06),vec3(.58,.076,.037),smoothstep(.03,.55,vUv.x))*vTint;
        }
        albedo*=1.+(.29*veins+.17*edge)*(1.-smoothstep(.02,.18,pixel));
        // Paint in clusters: the exposed edges of a spray turn to yellow
        // ochre while the undersides stay a cool malachite green.
        float cluster=n(vWorld.xz*.56+vWorld.y*.25);
        float glint=smoothstep(.43,.86,cluster+.16*grain)*(.32+.68*openSky);
        if(!floral) albedo*=mix(vec3(.76,.91,1.04),vec3(1.77,1.24,.78),glint);
        vec3 ambient=vec3(.246,.305,.364)*(.77+.34*openSky+.18*N.y);
        vec3 transmission=vec3(1.33,1.05,.57)*through*(.64+.95*back);
        vec3 col=albedo*(ambient+direct*(vec3(1.07,.98,.76)*diffuse+transmission));
        col+=vec3(1.,.88,.53)*direct*(.034*rim+.052*back*through+.04*edge*through);
        col+=vec3(1.,.76,.32)*glint*(.055+.38*back)*(.23+through+.39*edge);
        if(vUv.y<0.) col=vec3(.088,.06,.031)*(.37+direct*diffuse);
        float d=distance(cameraPosition,vWorld);
        gl_FragColor=vec4(tint(mix(col,vec3(.39,.547,.62),smoothstep(12.,55.,d)*.54)),1.);
      }
    `,
  })
}

function createBlueMoonWeedMaterial(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: air,
    side: T.DoubleSide,
    vertexShader:
      pigment +
      `
      varying vec3 vWorld;
      varying vec2 vUv;
      varying float vPhaseSeed;
      void main() {
        vUv = uv;
        vec4 baseW = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vPhaseSeed = fract(sin(dot(baseW.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float sway = sin(time * 1.9 + baseW.x * 1.3 + baseW.z * 0.9) * 0.065 * position.y;
        wp.x += sway;
        wp.z += sway * 0.55;
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader:
      pigment +
      `
      varying vec3 vWorld;
      varying vec2 vUv;
      varying float vPhaseSeed;
      void main() {
        vec3 col;
        if (vUv.y < 0.5) {
          // Slender emerald stem & basal leaves
          col = tint(mix(vec3(0.05, 0.18, 0.10), vec3(0.22, 0.44, 0.24), vUv.x));
        } else {
          // Ethereal luminous Sougetsu-sou (Blue Moon Weed) petals & core
          float pulse = 0.88 + 0.16 * sin(time * 2.1 + vPhaseSeed * 6.283);
          vec3 skyBlue  = vec3(0.26, 0.72, 1.18);
          vec3 paleCyan = vec3(0.68, 0.94, 1.35);
          vec3 moonCore = vec3(1.15, 1.48, 1.75);
          vec3 petal = vUv.y > 1.5
            ? mix(paleCyan, moonCore, vUv.x)
            : mix(skyBlue, paleCyan, smoothstep(0.1, 0.92, vUv.x));
          // Stays softly luminous even in dusk & night!
          float nightBoost = phase > 1.5 ? 1.35 : (phase > 0.5 ? 1.12 : 0.96);
          col = mix(tint(petal), petal * nightBoost * pulse, phase > 1.5 ? 0.85 : 0.62);
        }
        float d = distance(cameraPosition, vWorld);
        col = mix(col, tint(vec3(0.39, 0.547, 0.62)), smoothstep(12.0, 52.0, d) * 0.45);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

// ─── Procedural Tree Builders ────────────────────────────────────────────────

type InstanceSpec = { m: T.Matrix4; c: T.Color }
type TreeSpot = (typeof treeSpots)[number]
const emptyWood = (): RawGeo => ({ pos: [], norm: [], uv: [], extra: [], idx: [] })

function growTree(
  spot: TreeSpot,
  seed: number,
  bark: RawGeo,
  roots: RawGeo,
  leaves: InstanceSpec[],
  blossoms: InstanceSpec[],
  petals: T.Vector3[],
  weeds: T.Matrix4[],
) {
  const banyan = spot.kind === 'banyan'
  const s = spot.scale
  const base = V(spot.x, ground(spot.x, spot.z) - 0.12, spot.z)
  const rng = (a = 0, b = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return a + (b - a) * (seed / 4294967296)
  }
  const offset = (p: T.Vector3, a: number, reach: number, rise: number) =>
    p.clone().add(V(cos(a) * reach, rise, sin(a) * reach).multiplyScalar(s))
  const dummy = new T.Object3D()
  const bearing = rng(0, TAU)
  const lean = rng(0.34, 0.77)
  const h = rng(2.5, 3.22)
  const trunk = [
    offset(base, bearing, 0, -0.27),
    offset(base, bearing + 0.45, -0.12, 1.08),
    offset(base, bearing, lean * 0.36, h - 0.62),
    offset(base, bearing - 0.3, lean, h),
    offset(base, bearing + 0.25, lean * 1.45, h + 0.85),
    offset(base, bearing + 0.64, lean * 1.88, h + 1.56),
  ]
  appendRaw(
    bark,
    loftTube(
      trunk,
      26,
      banyan ? 40 : 28,
      (banyan ? 0.68 : 0.41) * s,
      (banyan ? 0.245 : 0.155) * s,
      {
        flare: (banyan ? 0.5 : 0.27) * s,
        ribFreq: banyan ? 8 : 6,
        ribAmp: banyan ? 0.19 : 0.11,
        seed: bearing,
      },
    ),
  )

  // Fluted roots climb the trunk and spiral into the ground.
  const feet = banyan ? 9 : 5
  for (let i = 0; i < feet; i++) {
    const a = bearing + (i * TAU) / feet + rng(-0.22, 0.22)
    const end = offset(base, a, banyan ? rng(1.55, 2.32) : rng(0.96, 1.42), 0)
    end.y = ground(end.x, end.z) - 0.16
    const knee = base.clone().lerp(end, 0.56)
    knee.y = ground(knee.x, knee.z) + (banyan ? rng(0.18, 0.45) : 0.13) * s
    const start = banyan
      ? offset(trunk[2], a - 0.53, 0.105, rng(-0.22, 0.17))
      : offset(trunk[1], a, 0.14, -0.31)
    const heel = offset(trunk[1], a - 0.19, banyan ? 0.55 : 0.28, banyan ? rng(-0.33, 0.28) : -0.58)
    appendRaw(
      bark,
      loftTube([start, heel, knee, end], 13, 12, (banyan ? 0.198 : 0.133) * s, 0.044 * s, {
        ribFreq: 4,
        ribAmp: 0.14,
        seed: a,
      }),
    )
    if (banyan && i % 3 === 0) {
      for (let j = 0; j < 4; j++) {
        const p = offset(base, a + rng(0.18, 0.69), rng(0.95, 1.85), 0)
        p.y = ground(p.x, p.z) - 0.03
        dummy.position.copy(p)
        dummy.rotation.set(rng(-0.08, 0.08), rng(0, TAU), rng(-0.08, 0.08))
        dummy.scale.setScalar(rng(0.85, 1.32))
        dummy.updateMatrix()
        weeds.push(dummy.matrix.clone())
      }
    }
  }

  // A cluster of fine roots shares an attachment point, then splits into
  // individual strands. Only the tips of the hanging roots swing freely.
  function rootCluster(anchor: T.Vector3, rooted: boolean) {
    const span = anchor.y - ground(anchor.x, anchor.z)
    const length = rooted ? span + 0.16 : min(span - 2.05, rng(0.55, 2.15) * s)
    if (length < 0.32) return
    const a = rng(0, TAU)
    const drift = rng(0.07, 0.29)
    const strands = rooted ? 5 : 3
    for (let i = 0; i < strands; i++) {
      const full = rooted && i < 3
      const drop = full ? length : length * rng(0.46, 1)
      const pts = [anchor]
      for (let j = 1; j <= 6; j++) {
        const t = j / 6
        const core = offset(anchor, a, drift * t + 0.065 * sin(6 * t), 0)
        if (full) core.lerp(base, 0.74 * t * t * (3 - 2 * t))
        const p = offset(core, a + i * 2.4 + t * 5, (full ? 0.082 : 0.066) * sin(t * 2.1), 0)
        p.y = anchor.y - t * drop
        if (j === 6 && full) p.y = ground(p.x, p.z) - 0.13
        pts.push(p)
      }
      appendRaw(
        full ? bark : roots,
        full
          ? loftTube(pts, 16, 9, 0.063 * s, 0.083 * s, {
              flare: 0.048 * s,
              ribFreq: 4,
              ribAmp: 0.14,
              seed: a,
            })
          : loftTube(pts, 12, 5, 0.014 * s, 0.0018 * s, { sway: (t) => t * t }),
      )
    }
  }

  function shoot(at: T.Vector3, yaw: number, pitch: number, scale: number, tone: number) {
    dummy.position.copy(at)
    dummy.rotation.set(rng(-0.44, 0.44), -yaw, pitch, 'YZX')
    dummy.scale.setScalar(scale * s)
    dummy.updateMatrix()
    const warmth = min(1, max(0, tone + rng(-0.2, 0.2)))
    leaves.push({
      m: dummy.matrix.clone(),
      c: new T.Color(0.64 + warmth * 0.92, 0.84 + warmth * 0.24, 1.04 - warmth * 0.5),
    })
    if (!banyan && rng() < 0.32 + 0.18 * warmth) {
      // The flower stalk grows from the same node as the leaf fan.
      dummy.rotation.set(rng(-0.54, 0.54), -yaw, rng(-0.46, 0.46))
      dummy.scale.setScalar(rng(0.62, 1.13) * s)
      dummy.updateMatrix()
      blossoms.push({ m: dummy.matrix.clone(), c: new T.Color(1, rng(0.54, 1.25), rng(0.7, 1.1)) })
      if (blossoms.length % 4 === 0) petals.push(at)
    }
  }

  // Stagger the scaffold limbs vertically. The high leader closes the centre
  // of the crown, while the low limbs arch out over the player.
  // Two longer boughs reach over the approach to the shop, framing the
  // clearing. Keep the low aerial roots on the original scaffold only.
  const arch = banyan && spot.z > -4 && spot.z < 3
  for (let b = 0; b < (arch ? 7 : 6); b++) {
    const overhang = b === 6
    const leader = b === 5
    const a = overhang ? (spot.x < 0 ? -0.79 : -2.89) : bearing + b * 2.39996 + rng(-0.34, 0.34)
    const start = trunk[overhang ? 3 : b === 0 ? 2 : 2 + Math.ceil(b / 2)]
    const reach = overhang ? 8.75 : leader ? 1.36 : rng(3.45, 5.05) + (banyan ? 0 : 0.42)
    const rise = overhang
      ? (5.25 - start.y) / s
      : leader
        ? banyan
          ? 2.6
          : 1.23
        : rng(4.25, banyan ? 5.95 : 5.08) - (start.y - base.y) / s
    const bend = overhang ? -0.12 : rng(-0.56, 0.56)
    const path = [
      start,
      offset(start, a + bend, 0.19 * reach, rise * 0.42 + 0.16),
      offset(start, a + bend * 0.7, 0.41 * reach, rise * 0.63 + rng(-0.28, 0.42)),
      offset(
        start,
        a - bend * 0.17,
        0.64 * reach,
        rise * 0.84 + (overhang ? 0.33 : rng(-0.26, 0.33)),
      ),
      offset(start, a - bend * 0.22, 0.83 * reach, rise + (overhang ? 0.32 : rng(-0.18, 0.29))),
      offset(start, a, reach, rise),
    ]
    const radius = (banyan ? 0.294 : 0.179) * s * (1 - 0.058 * b)
    appendRaw(
      bark,
      loftTube(path, 20, 16, radius, 0.038 * s, {
        ribFreq: 5,
        ribAmp: 0.12,
        seed: a,
        flare: 0.047 * s,
      }),
    )
    const limb = new T.CatmullRomCurve3(path)
    if (overhang) {
      // Open, trailing twigs break the outline of the heavier sprays. Use
      // the same bark batch and instanced leaf mesh as the crown.
      for (let j = 0; j < 9; j++) {
        const side = j % 2 ? -1 : 1
        const fork = limb.getPoint(0.25 + 0.088 * j)
        const angle = a + side * rng(0.48, 1.34)
        const span = rng(1.1, 2.24)
        const elbow = offset(fork, angle + 0.23 * side, span * 0.46, rng(-0.18, 0.26))
        const tip = offset(fork, angle, span, rng(-0.94, -0.14))
        const spray = [fork, elbow, tip]
        appendRaw(bark, loftTube(spray, 10, 6, 0.048 * s, 0.009 * s))
        const bow = new T.CatmullRomCurve3(spray)
        for (let k = 0; k < 5; k++) {
          const joint = bow.getPoint(0.24 + 0.19 * k)
          const yaw = angle + (k === 4 ? 0.09 : (k % 2 ? -1 : 1) * rng(0.56, 1.32))
          const end = offset(joint, yaw, rng(0.46, 1.04), rng(-0.44, 0.29))
          const twig = [joint, offset(joint, yaw + 0.14, 0.28, 0.045), end]
          appendRaw(bark, loftTube(twig, 6, 4, 0.014 * s, 0.002 * s))
          const stem = new T.CatmullRomCurve3(twig)
          const tone = rng(0.18, 0.91)
          for (let f = 0; f < 3; f++) {
            shoot(
              stem.getPoint(0.36 + 0.32 * f),
              yaw + (f === 2 ? 0 : f === 1 ? 0.98 : -0.87),
              rng(-0.83, 0.05),
              rng(0.45, 0.73),
              tone,
            )
          }
        }
      }
    }
    if (banyan && !leader && !overhang) {
      rootCluster(limb.getPoint(rng(0.25, 0.42)), b % 3 === 0)
      rootCluster(limb.getPoint(rng(0.53, 0.85)), false)
    }

    for (let j = 0; j < 5; j++) {
      const side = j % 2 === 0 ? 1 : -1
      const t = j === 4 ? 1 : 0.24 + 0.18 * j + rng(-0.055, 0.055)
      const fork = limb.getPoint(t)
      const angle = leader ? a + j * 2.4 : a + side * (j === 4 ? rng(0.05, 0.44) : rng(0.64, 1.42))
      const len = rng(1.52, 2.62)
      const up = (banyan ? rng(0.32, 1.83) : rng(0.16, 0.89)) + (j === 0 ? 0.53 : 0)
      const mid = offset(
        fork,
        angle + side * rng(0.08, 0.39),
        len * 0.49,
        up * 0.73 + rng(-0.2, 0.32),
      )
      const tip = offset(fork, angle, len, up)
      const branch = [fork, mid, tip]
      appendRaw(
        bark,
        loftTube(branch, 9, 8, (0.116 - 0.069 * t) * s, 0.017 * s, {
          ribFreq: 3,
          ribAmp: 0.09,
          seed: angle,
        }),
      )
      const axis = new T.CatmullRomCurve3(branch)
      const tone = overhang ? rng(0.4, 1) : rng(0.04, 0.88)
      for (let k = 0; k < 4; k++) {
        const node = axis.getPoint(k === 3 ? 1 : 0.27 + k * 0.23 + rng(-0.07, 0.07))
        const dir = angle + (k % 2 ? 1 : -1) * (k === 3 ? 0.32 : rng(0.68, 1.52))
        const span = rng(0.81, 1.58)
        const lift = banyan ? rng(-0.55, 0.93) : rng(-0.42, 0.51)
        const elbow = offset(node, dir + rng(-0.38, 0.38), span * 0.54, lift * 0.56 + 0.19)
        const end = offset(node, dir, span, lift)
        const twig = [node, elbow, end]
        appendRaw(bark, loftTube(twig, 6, 5, rng(0.022, 0.039) * s, 0.006 * s))
        const sprout = new T.CatmullRomCurve3(twig)
        for (let f = 0; f < 5; f++) {
          const at = sprout.getPoint(f === 4 ? 1 : 0.17 + 0.19 * f + rng(-0.05, 0.05))
          const yaw = dir + (f === 4 ? 0 : (f % 2 ? 1 : -1) * rng(0.65, 1.47))
          const pitch = lift * 0.46 + rng(-0.32, 0.45)
          shoot(at, yaw, pitch, rng(0.81, 1.18), tone)
        }
      }
    }
  }
}

// ─── Drifting Scarlet Flame Petals ───────────────────────────────────────────

function addDriftingFlamePetals(root: T.Group, origins: T.Vector3[]) {
  if (!origins.length) return
  const shape = new T.PlaneGeometry(0.11, 0.062, 4, 2)
  const v = shape.attributes.position
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i) / 0.055
    const y = v.getY(i)
    v.setXYZ(i, v.getX(i), y * (1 - x * x * 0.72), 0.022 * x * x + y * 0.25 * x)
  }

  const count = min(220, max(90, origins.length * 2))
  const mesh = new T.InstancedMesh(
    shape,
    new T.ShaderMaterial({
      uniforms: air,
      side: T.DoubleSide,
      vertexShader:
        pigment +
        `
        varying vec3 vCol;
        void main() {
          vec3 base = instanceMatrix[3].xyz;
          float seed = fract(sin(dot(base.xz, vec2(19.19, 47.73))) * 43758.5453);
          float fallSpan = max(3.5, base.y + 0.3);
          float fallT = fract(time * (0.085 + 0.055 * seed) + seed * 7.13);
          float a = time * (1.8 + seed * 1.4) + seed * 12.0;

          vec3 p = position * (0.85 + 0.55 * seed);
          p.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.yz;
          p.xy = mat2(cos(a * 0.6), sin(a * 0.6), -sin(a * 0.6), cos(a * 0.6)) * p.xy;

          vec3 world = base;
          world.y = base.y - fallT * fallSpan;
          world.x += sin(a * 0.55 + base.z) * 0.85 + fallT * 2.1;
          world.z += cos(a * 0.48 + base.x) * 0.68 + fallT * 0.65;

          vec3 edge=abs(world-vec3(0.,3.,4.))-vec3(5.12,3.61,5.22);
          p*=smoothstep(0.,.48,max(max(edge.x,edge.y),edge.z));
          vec3 scarlet = mix(vec3(0.92, 0.16, 0.06), vec3(1.12, 0.48, 0.12), seed);
          vCol = tint(scarlet) * (0.85 + 0.22 * sin(a));
          gl_Position = projectionMatrix * viewMatrix * vec4(world + p, 1.0);
        }
      `,
      fragmentShader: `varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 1.0); }`,
    }),
    count,
  )

  const m = new T.Matrix4()
  for (let i = 0; i < count; i++) {
    const o = origins[i % origins.length]
    m.makeTranslation(o.x + R(-1.4, 1.4), o.y + R(-0.6, 0.5), o.z + R(-1.4, 1.4))
    mesh.setMatrixAt(i, m)
  }
  mesh.frustumCulled = false
  root.add(mesh)
}

// ─── Frieren Pastoral Stone Ruin Arches & Waystones ──────────────────────────

function addWeatheredStoneBlock(
  parent: T.Group,
  mat: T.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  seed = 1,
) {
  const geo = new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * 0.105)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i),
      vy = p.getY(i),
      vz = p.getZ(i)
    const chip =
      0.045 * sin(vx * 5.3 + vy * 3.7 + seed) +
      0.032 * cos(vz * 6.1 - vy * 4.4 + seed * 1.9) +
      0.018 * sin(vx * 11.2 + vz * 9.8)
    // Slightly soften edges & weather corners
    p.setXYZ(i, vx + chip * 0.7, vy + chip * 0.55, vz + chip * 0.7)
  }
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  mesh.rotation.set(rx, ry, rz)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
}

function addFrierenRuins(root: T.Group, stoneMat: T.Material, moonWeeds: T.Matrix4[]) {
  // 3 scenic weathered mossy stone ruins on the outer rolling hills
  const candidates = ruins
  const dummy = new T.Object3D()

  for (let idx = 0; idx < candidates.length; idx++) {
    const c = candidates[idx]
    // Ensure ruin doesn't overlap any tree trunk or stone boulder
    const tooClose =
      treeSpots.some((t) => hypot(t.x - c.x, t.z - c.z) < t.r + 3.2) ||
      stones.some(([sx, sz, sr]) => hypot(sx - c.x, sz - c.z) < sr + 2.8)
    if (tooClose) continue

    const gy = ground(c.x, c.z)
    const g = new T.Group()
    g.position.set(c.x, gy - 0.12, c.z)
    g.rotation.y = c.rot
    root.add(g)

    if (c.kind === 'arch' || c.kind === 'brokenArch') {
      // Twin weathered stone pillars
      const leftH = 2.75
      const rightH = c.kind === 'arch' ? 2.75 : 1.72
      addWeatheredStoneBlock(g, stoneMat, 0.78, 0.34, 0.82, -1.32, 0.17, 0, 0, 0, 0, idx * 13 + 1)
      addWeatheredStoneBlock(
        g,
        stoneMat,
        0.58,
        leftH,
        0.62,
        -1.32,
        leftH * 0.5 + 0.25,
        0,
        0.02,
        0.04,
        -0.02,
        idx * 13 + 2,
      )
      addWeatheredStoneBlock(g, stoneMat, 0.78, 0.34, 0.82, 1.32, 0.17, 0, 0, 0, 0, idx * 13 + 3)
      addWeatheredStoneBlock(
        g,
        stoneMat,
        0.58,
        rightH,
        0.62,
        1.32,
        rightH * 0.5 + 0.25,
        0,
        -0.02,
        -0.05,
        0.03,
        idx * 13 + 4,
      )

      if (c.kind === 'arch') {
        // Curved voussoir stone arch with central keystone
        const segs = 13
        for (let i = 0; i < segs; i++) {
          const key = i === 6,
            start = (PI * i) / segs + 0.011,
            end = (PI * (i + 1)) / segs - 0.011
          const outer = 1.61 + (key ? 0.096 : 0.023 * sin(i * 31))
          const inner = key ? 0.982 : 1.045
          const block = new T.Shape()
          block.absarc(0, 0, outer, start, end, false)
          block.absarc(0, 0, inner, end, start, true)
          block.closePath()
          const depth = key ? 0.753 : 0.627
          const geom = new T.ExtrudeGeometry(block, {
            depth,
            curveSegments: 4,
            bevelThickness: 0.017,
            bevelSize: 0.012,
            bevelSegments: 3,
          })
          const stone = new T.Mesh(geom, stoneMat)
          stone.position.set(0, 2.972, -depth / 2)
          stone.castShadow = true
          g.add(stone)
        }
        for (const sign of [-1, 1])
          addWeatheredStoneBlock(g, stoneMat, 0.727, 0.147, 0.783, 1.32 * sign, 2.951, 0)
      } else {
        // Broken cantilevered lintel + fallen mossy arch block on the grass
        addWeatheredStoneBlock(
          g,
          stoneMat,
          1.35,
          0.48,
          0.64,
          -0.88,
          3.12,
          0,
          0,
          0.02,
          -0.08,
          idx * 29 + 7,
        )
        addWeatheredStoneBlock(
          g,
          stoneMat,
          1.18,
          0.46,
          0.62,
          1.68,
          0.24,
          0.78,
          0.14,
          0.58,
          0.12,
          idx * 29 + 8,
        )
      }
    } else {
      // Ancient mossy trailhead waystone monolith + leaning companion stone
      addWeatheredStoneBlock(g, stoneMat, 0.92, 0.36, 0.72, 0, 0.18, 0, 0, 0.05, 0, 51)
      addWeatheredStoneBlock(g, stoneMat, 0.64, 2.15, 0.42, 0, 1.32, 0, 0.04, 0.08, -0.05, 52)
      addWeatheredStoneBlock(
        g,
        stoneMat,
        0.48,
        0.78,
        0.38,
        0.84,
        0.36,
        0.26,
        -0.08,
        -0.42,
        0.18,
        53,
      )
    }

    // Ethereal Blue Moon Weed glowing at the base of each Frieren ruin
    for (let m = 0; m < 10; m++) {
      const a = (m * TAU) / 10 + R(-0.25, 0.25)
      const dist = R(0.95, 2.35)
      const mx = c.x + cos(a) * dist
      const mz = c.z + sin(a) * dist
      dummy.position.set(mx, ground(mx, mz) - 0.03, mz)
      dummy.rotation.set(R(-0.08, 0.08), R(0, TAU), R(-0.08, 0.08))
      dummy.scale.setScalar(R(0.92, 1.48))
      dummy.updateMatrix()
      moonWeeds.push(dummy.matrix.clone())
    }
  }
}

// ─── Main Export: Populate All Trees, Landmarks & Blue Moon Weed ─────────────

export function trees(root: T.Group, stoneMat?: T.Material) {
  const wood = { banyan: emptyWood(), flamboyant: emptyWood() }
  const aerialGeo = emptyWood()

  const banyanLeaves: InstanceSpec[] = []
  const fernLeaves: InstanceSpec[] = []
  const flameBlossoms: InstanceSpec[] = []
  const petalOrigins: T.Vector3[] = []
  const moonWeeds: T.Matrix4[] = []

  // 1. Place every tree from plan.ts treeSpots at exact (spot.x, ground(spot.x, spot.z), spot.z)
  for (let i = 0; i < treeSpots.length; i++) {
    const spot = treeSpots[i]
    const seed = ((i + 1) * 97151 + Math.round(spot.x * 131) + Math.round(spot.z * 257)) >>> 0
    growTree(
      spot,
      seed,
      wood[spot.kind],
      aerialGeo,
      spot.kind === 'banyan' ? banyanLeaves : fernLeaves,
      flameBlossoms,
      petalOrigins,
      moonWeeds,
    )
  }
  const light = bakeCanopyLight([...banyanLeaves, ...fernLeaves])

  // 2. Also scatter delicate Blue Moon Weed tufts hugging mossy boulder crevices
  const dummy = new T.Object3D()
  for (let i = 0; i < stones.length; i++) {
    const [sx, sz, size] = stones[i]
    const count = 4 + (i % 4)
    for (let j = 0; j < count; j++) {
      const a = (j * TAU) / count + R(-0.35, 0.35)
      const dist = size * R(0.86, 1.38)
      const mx = sx + cos(a) * dist
      const mz = sz + sin(a) * dist
      if (rockAt(mx, mz, 0.074)) continue
      dummy.position.set(mx, ground(mx, mz) - 0.03, mz)
      dummy.rotation.set(R(-0.08, 0.08), R(0, TAU), R(-0.08, 0.08))
      dummy.scale.setScalar(R(0.82, 1.32))
      dummy.updateMatrix()
      moonWeeds.push(dummy.matrix.clone())
    }
  }

  // 3. Add weathered mossy Frieren stone ruin arches & trailhead waystones
  addFrierenRuins(root, stoneMat ?? createMossyStoneMaterial(), moonWeeds)

  // 4. Add batched trunk/branch/aerial-root meshes
  for (const kind of ['banyan', 'flamboyant'] as const) {
    const m = new T.Mesh(toBufferGeometry(wood[kind], 'aWood'), createBarkMaterial(kind, light))
    m.castShadow = true
    root.add(m)
  }

  if (aerialGeo.pos.length) {
    const m = new T.Mesh(toBufferGeometry(aerialGeo, 'aRoot', 2), createAerialRootMaterial())
    m.castShadow = true
    root.add(m)
  }

  // 5. Add instanced 3D canopies & blossoms
  const emitInstanced = (
    build: (distant: boolean) => T.BufferGeometry,
    mat: T.Material,
    list: InstanceSpec[],
    castShadow: boolean,
  ) => {
    if (!list.length) return
    const tiles = new Map<string, InstanceSpec[]>()
    for (const item of list) {
      const p = item.m.elements
      const key = Math.floor(p[12] / 9) + ',' + Math.floor(p[14] / 9)
      if (!tiles.has(key)) tiles.set(key, [])
      tiles.get(key)!.push(item)
    }
    const near = build(false),
      far = build(true)
    for (const list of tiles.values()) {
      const lod = new T.LOD()
      const center = lod.position
      for (const { m } of list) center.add(V().setFromMatrixPosition(m))
      center.divideScalar(list.length)
      const local = new T.Matrix4().makeTranslation(-center.x, -center.y, -center.z)
      for (const geo of [near, far]) {
        const inst = new T.InstancedMesh(geo, mat, list.length)
        for (let i = 0; i < list.length; i++) {
          inst.setMatrixAt(i, new T.Matrix4().multiplyMatrices(local, list[i].m))
          inst.setColorAt(i, list[i].c)
        }
        inst.castShadow = castShadow
        inst.computeBoundingSphere()
        inst.boundingSphere!.radius += 0.15
        lod.addLevel(inst, geo === near ? 0 : 16, 0.1)
      }
      root.add(lod)
    }
  }

  emitInstanced(banyanSpray, createCanopyMaterial('banyan', light), banyanLeaves, true)
  emitInstanced(featherSpray, createCanopyMaterial('flamboyantLeaf', light), fernLeaves, true)
  emitInstanced(flameSpray, createCanopyMaterial('flameBlossom', light), flameBlossoms, false)

  // 6. Add instanced luminous Blue Moon Weed (Sougetsu-sou)
  if (moonWeeds.length) {
    const mwMesh = new T.InstancedMesh(
      buildBlueMoonWeedGeo(),
      createBlueMoonWeedMaterial(),
      moonWeeds.length,
    )
    for (let i = 0; i < moonWeeds.length; i++) mwMesh.setMatrixAt(i, moonWeeds[i])
    mwMesh.instanceMatrix.needsUpdate = true
    root.add(mwMesh)
  }

  // 7. Drifting scarlet flame petals from flamboyant canopies
  addDriftingFlamePetals(root, petalOrigins)
}
