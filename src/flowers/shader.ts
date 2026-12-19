import * as T from 'three'
import { flowerBend } from '../rendering/breeze'
import { brushStrip } from './brush'

let paint: T.CanvasTexture | undefined

export const wind = { value: 0 }
export const flowerLight = { value: 1 }

const MAX_NEIGHBORS = 16
const uNeighbors = {
  value: Array.from({ length: MAX_NEIGHBORS }, () => new T.Vector4()),
}
const uNeighborCount = { value: 0 }

const DIRECT_CALL =
  'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );'

const BOTANIC_PROPS: T.MeshPhysicalMaterialParameters = {
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.56,
  metalness: 0.0,
  ior: 1.38,
  clearcoat: 0.06,
  clearcoatRoughness: 0.44,
  sheen: 0.68,
  sheenRoughness: 0.54,
  sheenColor: new T.Color('#fff6e8'),
}

function configureBotanicMaterial(mat: T.MeshPhysicalMaterial, study = false, leaves = false) {
  mat.customProgramCacheKey = () =>
    leaves ? 'field-leaves' : study ? 'botanic-nursery-brush' : 'botanic-brush-v1'
  mat.onBeforeCompile = (s) => {
    s.uniforms.time = wind
    s.uniforms.paint = { value: (paint ??= brushStrip()) }
    s.uniforms.flowerLight = flowerLight
    s.uniforms.uNeighbors = uNeighbors
    s.uniforms.uNeighborCount = uNeighborCount

    s.vertexShader =
      `attribute vec2 aMeta;
attribute float aBrush;
varying float vBrush;
uniform float time;
${flowerBend}
varying vec2 vBotUv;
varying vec2 vMeta;
varying vec3 vBotPos;
varying vec3 vBotWorldPos;
` +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vBotUv = uv;
vMeta = aMeta;
vBrush = aBrush;
vBotPos = position;
vec3 safeObjN = length(objectNormal) > 0.001 ? normalize(objectNormal) : vec3(0.0, 1.0, 0.0);
float isPetal = step(aMeta.x, 0.5);
float tipFlex = smoothstep(0.12, 1.0, uv.y);
#ifdef USE_INSTANCING
  float wPhase = instanceMatrix[3].x * 1.37 + instanceMatrix[3].z * 1.13;
  #ifdef LEAF_AXIS
    transformed = curveAxis(transformed);
  #endif
  float flutter = isPetal * tipFlex * (
    sin(time * 4.2 + wPhase * 3.1 + position.x * 8.5 + position.z * 7.2) * 0.0062 +
    cos(time * 5.9 + wPhase * 1.7 + uv.x * 6.28318) * 0.0032
  );
  transformed += safeObjN * flutter;
  #ifdef LEAF_AXIS
    if (aMeta.x > .5 && aMeta.x < 1.5) {
      float phase = wPhase + vBrush*6.28 + position.z*4.;
      float ripple = sin(time*3.8+phase) + .37*sin(time*6.1+phase*1.7);
      transformed.y += .018 * ripple * tipFlex * tipFlex;
    }
  #endif
  vBotWorldPos = (modelMatrix * (instanceMatrix * vec4(transformed, 1.0))).xyz;
#else
  float bPhase = position.x * 11.3 + position.y * 7.7 + position.z * 9.1;
  float breath = isPetal * tipFlex * (
    sin(time * 1.85 + bPhase) * 0.0021 +
    sin(time * 3.35 + bPhase * 1.7 + uv.x * 5.2) * 0.0010
  );
  transformed += safeObjN * breath;
  vBotWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`,
      )

    const lightsLoop = T.ShaderChunk.lights_fragment_begin.replaceAll(
      DIRECT_CALL,
      `${DIRECT_CALL}
botanicDirect( directLight, geometryNormal, geometryViewDir, diffuseColor.rgb, vKind, vBotUv, vAo, vThin, papillaCell, sunRimAccum, dewGlintAccum, reflectedLight );`,
    )

    s.fragmentShader =
      `uniform float flowerLight;
uniform sampler2D paint;
varying float vBrush;
uniform vec4 uNeighbors[${MAX_NEIGHBORS}];
uniform int uNeighborCount;
varying vec2 vBotUv;
varying vec2 vMeta;
varying vec3 vBotPos;
varying vec3 vBotWorldPos;
` +
      s.fragmentShader
        .replace(
          '#include <lights_physical_pars_fragment>',
          `#include <lights_physical_pars_fragment>

float botHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Local coordinates keep pigment variation fixed to the moving plant.
float tissueNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(botHash(i),botHash(i+vec2(1.,0.)),f.x),
             mix(botHash(i+vec2(0.,1.)),botHash(i+vec2(1.)),f.x),f.y);
}

vec3 cotangentPerturb(vec3 N, vec3 surfPos, vec2 dUvx, vec2 dUvy, float dHdu, float dHdv) {
  vec3 dPdx = dFdx(surfPos);
  vec3 dPdy = dFdy(surfPos);
  vec3 r1 = cross(dPdy, N);
  vec3 r2 = cross(N, dPdx);
  float det = dot(dPdx, r1);
  float maxDet = max(length(dPdx) * length(dPdy), 1e-8);
  float safe = smoothstep(0.015 * maxDet, 0.14 * maxDet, abs(det));
  float dfdx = dHdu * dUvx.x + dHdv * dUvx.y;
  float dfdy = dHdu * dUvy.x + dHdv * dUvy.y;
  vec3 grad = safe * sign(det) * (dfdx * r1 + dfdy * r2) / max(abs(det), 1e-6);
  grad = clamp(grad, vec3(-0.62), vec3(0.62));
  return normalize(N - grad);
}

void botanicDirect(
  const in IncidentLight directLight,
  const in vec3 N,
  const in vec3 Vdir,
  const in vec3 baseCol,
  const in float kind,
  const in vec2 bUv,
  const in float vAo,
  const in float thin,
  const in float cellSpark,
  inout float sunRimAccum,
  inout vec3 dewGlintAccum,
  inout ReflectedLight reflectedLight
) {
  if (!directLight.visible) return;
  vec3 L = directLight.direction;
  vec3 Lcol = directLight.color;
  float dotNL = dot(N, L);

  if (kind > 3.5) {
    // kind == 4: Crystal morning dewdrop — pinpoint sun glint + warm lens caustic
    vec3 R = reflect(-L, N);
    float glint = pow(max(0.0, dot(R, Vdir)), 220.0) * 3.4 + pow(max(0.0, dot(R, Vdir)), 36.0) * 0.38;
    float forwardFocus = pow(max(0.0, dot(-Vdir, normalize(L - N * 0.38))), 5.5);
    float backCaustic = pow(max(0.0, -dotNL), 2.0) * 0.65 + forwardFocus * 0.95;
    vec3 causticTint = mix(vec3(1.0, 0.93, 0.76), max(baseCol, vec3(0.35)), 0.45);
    reflectedLight.directDiffuse += Lcol * causticTint * backCaustic * 0.55;
    dewGlintAccum += Lcol * glint;
    return;
  }

  float luma = dot(baseCol, vec3(0.299, 0.587, 0.114));
  // Energy-conserving highlight compression so white/pale yellow blooms keep full vein detail
  float paleGuard = mix(1.0, 0.34, smoothstep(0.46, 0.93, luma));

  if (kind < 0.5) {
    // kind == 0: Ultra-Soft Chiffon/Velvet Petal Subsurface Scattering & Silky Terminator Wrap
    vec3 sssPigment = mix(
      pow(max(baseCol, vec3(0.002)), vec3(0.72)) * vec3(1.12, 0.94, 0.80),
      baseCol * vec3(1.01, 0.93, 0.80),
      smoothstep(0.42, 0.88, luma)
    );
    // Silky double-sided subsurface wrap: (dotNL + 0.55) / 1.55 softens polygon terminators into wax & silk
    float silkyWrap = clamp((dotNL + 0.55) / 1.55, 0.0, 1.0);
    float wrapFill = max(0.0, silkyWrap - max(0.0, dotNL));
    // Soft bell across the N.L = 0 fold boundary for translucent chiffon smoothness
    float termSoft = exp(-dotNL * dotNL * 6.5) * 0.24;

    // 3-zone translucent transmission: thin outer margins glow under softbox / backlight
    vec3 transDir = normalize(L + N * 0.34);
    float forwardLobe = pow(clamp(dot(-Vdir, transDir), 0.0, 1.0), 2.8);
    float backSlab = smoothstep(-0.18, 0.84, -dotNL);
    float edgeTrans = pow(1.0 - clamp(abs(dot(N, Vdir)), 0.0, 1.0), 2.1) * thin * (0.35 + 0.65 * silkyWrap);
    float trans = (forwardLobe * 0.72 + backSlab * 0.48 + edgeTrans * 0.34) * (0.28 + 0.72 * thin) * (0.32 + 0.68 * vAo);

    // Rich warm multi-scatter pigment glow tucked inside deep inner petal bases (1.0 - vAo)
    float heartMask = (1.0 - vAo) * (0.45 + 0.55 * silkyWrap);
    vec3 heartGlow = pow(max(baseCol, vec3(0.002)), vec3(1.38)) * vec3(1.16, 0.92, 0.78);

    reflectedLight.directDiffuse += Lcol * sssPigment * ((wrapFill + termSoft) * 0.135 + trans * 0.34) * paleGuard;
    reflectedLight.directDiffuse += Lcol * heartGlow * heartMask * 0.06 * paleGuard;

    // Soft velvety conical epidermal papillae sheen (broad, never plastic-glossy)
    vec3 H = normalize(L + Vdir);
    float velvetLobe = pow(max(0.0, dot(N, H)), 14.0) * silkyWrap * (0.55 + 0.45 * cellSpark) * 0.009;
    reflectedLight.directSpecular += Lcol * mix(vec3(1.0, 0.96, 0.89), baseCol, 0.44) * velvetLobe;

    float lightAlign = smoothstep(-0.30, 0.75, dotNL * 0.50 + dot(-Vdir, L) * 0.70);
    sunRimAccum += dot(Lcol, vec3(0.333)) * lightAlign;
  } else if (kind < 1.5) {
    // kind == 1: Leaf / Sepal / Calyx warm chlorophyll subsurface transmission
    vec3 chloro = baseCol * vec3(1.34,1.03,.61);
    float wrap = max(0.0, (dotNL + 0.30) / 1.30) - max(0.0, dotNL);
    vec3 transDir = normalize(L + N * 0.28);
    float trans = (pow(clamp(dot(-Vdir, transDir), 0.0, 1.0), 4.0) * 0.58 + smoothstep(0.0, 0.85, -dotNL) * 0.32) * thin;
    reflectedLight.directDiffuse += Lcol * chloro * (wrap * 0.24 + trans * 0.42) * (0.4 + 0.6 * vAo);
    sunRimAccum += dot(Lcol, vec3(0.333)) * smoothstep(-0.15, 0.75, dotNL * 0.5 + dot(-Vdir, L) * 0.5) * 0.55;
  } else if (kind < 2.5) {
    // kind == 2: Stem / Pedicel fibrous chlorophyll wrap
    vec3 sap = mix(baseCol, vec3(0.45, 0.76, 0.18), 0.35);
    float wrap = max(0.0, (dotNL + 0.28) / 1.28) - max(0.0, dotNL);
    reflectedLight.directDiffuse += Lcol * sap * wrap * 0.24;
  } else {
    // kind == 3: Pollen / Stamen / Disc Floret granular golden sparkle & warm wrap
    float wrap = max(0.0, (dotNL + 0.45) / 1.45) - max(0.0, dotNL);
    reflectedLight.directDiffuse += Lcol * baseCol * vec3(1.08, 0.94, 0.72) * wrap * 0.36 * paleGuard;
    vec3 H = normalize(L + Vdir);
    float glint = pow(max(0.0, dot(N, H)), 25.0) * max(0.0, dotNL + 0.2) * cellSpark * 0.075;
    reflectedLight.directSpecular += Lcol * vec3(1.0, 0.88, 0.48) * glint;
    sunRimAccum += dot(Lcol, vec3(0.333)) * 0.65;
  }
}
`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
float vKind = floor(clamp(vMeta.x, 0.0, 4.0) + 0.5);
float vOcc = clamp(vMeta.y, 0.0, 0.85);
float vAo = 1.0 - vOcc;

vec2 dUvx = dFdx(vBotUv);
vec2 dUvy = dFdy(vBotUv);
vec2 uvFw = abs(dUvx) + abs(dUvy);

float bX = (vBotUv.x - 0.5) * 2.0;
float bAx = abs(bX);
float bT = clamp(vBotUv.y, 0.0, 1.0);

float dHdu = 0.0;
float dHdv = 0.0;
float veinRidge = 0.0;
float midribMask = 0.0;
float papillaCell = 0.0;
float crepeVal = 0.0;
float vThin = 0.5;
vec2 tissue = vBotPos.xz + vBotPos.y*vec2(.46,.79);
float fleck = (tissueNoise(tissue*117.)-.5) * (1.-smoothstep(.004,.014,max(fwidth(tissue.x),fwidth(tissue.y))));
float pigment = tissueNoise(tissue*17.)-.5;

if (vKind < 0.5) {
  // Petal: radiating silk venation fanning from claw (bT=0) toward distal margin (bT=1)
  float span = 0.38 + 0.72 * bT;
  float fan = bX / span;
  float dfanDu = 2.0 / span;
  float dfanDv = -bX * 0.72 / (span * span);

  float aa1 = exp(-14.0 * uvFw.x);
  float aa2 = exp(-36.0 * uvFw.x);
  float wave = 0.32 * sin(bT * 8.0 + bAx * 3.8);
  float p1 = fan * 36.0 + wave;
  float p2 = fan * 94.0 - bT * 2.6;

  float envVein = (0.35 + 0.65 * sin(clamp(bT, 0.02, 0.98) * 3.14159)) * (1.0 - 0.18 * bT);
  float c1 = cos(p1);
  float c1b = cos(2.0 * p1);
  float c2 = cos(p2);

  // Derivative of height H1 = 0.00046 * (sin(p1) + 0.28 * sin(2.0 * p1)) * aa1 * envVein
  float dH1dp = 0.00046 * (c1 + 0.56 * c1b) * aa1 * envVein;
  float dH2dp = 0.00016 * c2 * aa2 * envVein;
  dHdu += dH1dp * (36.0 * dfanDu) + dH2dp * (94.0 * dfanDu);
  dHdv += dH1dp * (36.0 * dfanDv + 2.56 * cos(bT * 8.0 + bAx * 3.8)) + dH2dp * (94.0 * dfanDv - 2.6);

  // Delicate central petal nectar fold near base
  float cRib = exp(-bX * bX * 26.0) * (1.0 - 0.72 * bT);
  dHdu += 0.00062 * (-52.0 * bX * cRib) * 2.0 * aa1;

  // Organic silk-crepe micro-undulation so curved petals diffuse highlights like real living epidermis
  float aaCrepe = exp(-22.0 * (uvFw.x + uvFw.y));
  float crepeEnv = (0.35 + 0.65 * smoothstep(0.15, 0.95, bT)) * aaCrepe;
  float cr1 = bX * 19.0 + bT * 11.5 + 0.55 * sin(bT * 14.0 - bX * 6.0);
  float cr2 = bX * 43.0 - bT * 23.0 + 0.45 * cos(bX * 13.0 + bT * 9.0);
  dHdu += (0.00028 * cos(cr1) * 38.0 + 0.00013 * cos(cr2) * 86.0) * crepeEnv;
  dHdv += (0.00028 * cos(cr1) * 11.5 - 0.00013 * cos(cr2) * 23.0) * crepeEnv;
  crepeVal = (0.5 + 0.32 * sin(cr1) + 0.18 * sin(cr2)) * crepeEnv;

  veinRidge = clamp((0.5 + 0.5 * sin(p1)) * aa1 * envVein + cRib * 0.5, 0.0, 1.0);

  // Microscopic conical epidermal cell velvet papillae
  float aaCell = exp(-76.0 * (uvFw.x + uvFw.y));
  vec2 cellUv = vBotUv * vec2(178.0, 162.0);
  float cx = sin(cellUv.x * 6.28318 + sin(cellUv.y * 3.14159));
  float cy = sin(cellUv.y * 6.28318 + cos(cellUv.x * 3.14159));
  dHdu += 0.00014 * cos(cellUv.x * 6.28318) * 178.0 * 0.01 * aaCell;
  dHdv += 0.00014 * cos(cellUv.y * 6.28318) * 162.0 * 0.01 * aaCell;
  papillaCell = (0.5 + 0.5 * cx * cy) * aaCell + (1.0 - aaCell) * 0.38;

  // 3-zone petal thickness profile: lush thick claw -> supple mid -> luminous wafer-thin margin
  vThin = clamp(
    0.20 + 0.62 * smoothstep(0.06, 0.94, bT) + 0.38 * smoothstep(0.22, 1.0, bAx) - 0.13 * veinRidge,
    0.08,
    1.0
  );

  // Subtle botanical vein pigment modulation + whisper-soft crepe tone variation
  vec3 veinPigment = pow(max(diffuseColor.rgb, vec3(0.002)), vec3(1.18)) * vec3(1.01, 0.97, 0.96);
  diffuseColor.rgb = mix(diffuseColor.rgb, veinPigment, veinRidge * 0.16 * (1.0 - 0.38 * bT));
  float petalTip = smoothstep(.64,1.,bT);
  diffuseColor.rgb *= (0.963 + 0.067 * crepeVal) * mix(.9,1.048,smoothstep(.04,.84,bT));
  diffuseColor.rgb *= 1. + .125*pigment + .13*fleck;
  diffuseColor.rgb += vec3(.011,.007,.004)*petalTip*(.45+.55*veinRidge);
  dHdu *= .49;
  dHdv *= .49;
} else if (vKind < 1.5) {
  // Leaf / Sepal / Calyx: prominent central midrib ridge at uv.x = 0.5 + angled pinnate lateral veins
  float aaMid = exp(-7.0 * uvFw.x);
  float aaLat = exp(-12.0 * (uvFw.x + uvFw.y));
  float taperMid = 1.0 - 0.65 * bT;
  float latEnv = smoothstep(.015,.11,bAx)*(1.-smoothstep(.76,1.,bAx));
  midribMask = (1. - smoothstep(.006,.021+uvFw.x*1.5,bAx))*aaMid*taperMid;
  float fork = bT*7.2-bAx*(1.87-.79*bAx)+.136*sin(9.*bT+2.*bX)+.062*pigment;
  float ribs = abs(fract(fork)-.5);
  float veins = (1.-smoothstep(.004,.054+uvFw.y*2.,ribs))*latEnv*aaLat;
  float small = abs(fract(bAx*8.+fork*1.97+.18*pigment)-.5);
  veins += .27*(1.-smoothstep(.014,.109,small))*aaLat*latEnv;
  if (vMeta.x > 1.2) veins = pow(.5+.5*cos(bX*31.4+sin(bT*4.)),5.)*aaLat;
  veinRidge = midribMask + .58*veins;
  vThin = clamp(.19+.41*bAx+.31*bT-.25*veinRidge,.08,.9);
  float groove = sin(fork*6.28318)*latEnv*aaLat;
  dHdu += -.007*groove*sign(bX) - .011*sign(bX)*midribMask + .009*fleck;
  dHdv += .006*groove + .004*pigment;
  float border = smoothstep(.88,1.,bAx)*aaMid;
  diffuseColor.rgb *= mix(vec3(.64,.77,.77),vec3(1.07,1.,.84),bT);
  diffuseColor.rgb *= 1. + .42*pigment + .32*fleck + .28*veinRidge;
  diffuseColor.rgb += vec3(.10,.103,.028)*(veinRidge + .23*border);
} else if (vKind < 2.5) {
  // Stem / Pedicel / Filament: fine longitudinal vascular fibers
  float aaFib = exp(-26.0 * uvFw.x);
  float f1 = vBotUv.x * 84.0;
  float f2 = vBotUv.x * 176.0 + bT * 5.0;
  dHdu += (0.00028 * cos(f1) * 84.0 + 0.00012 * cos(f2) * 176.0) * aaFib;
  float fibTone = (0.65 * sin(f1) + 0.35 * sin(f2)) * aaFib;
  diffuseColor.rgb *= 1.0 + 0.055 * fibTone;
  vThin = 0.16;
} else if (vKind < 3.5) {
  // Pollen / Stamen / Anther / Disc Floret: velvety golden granular micro-domes
  float aaGran = exp(-34.0 * (uvFw.x + uvFw.y));
  vec2 gUv = vBotUv * 54.0 + vBotPos.xz * 38.0;
  vec2 gCell = floor(gUv);
  float rnd = botHash(gCell);
  float gx = sin(gUv.x * 6.28318 + rnd * 6.28);
  float gy = sin(gUv.y * 6.28318 + rnd * 3.14);
  dHdu += 0.00038 * cos(gUv.x * 6.28318 + rnd * 6.28) * 42.0 * aaGran;
  dHdv += 0.00038 * cos(gUv.y * 6.28318 + rnd * 3.14) * 42.0 * aaGran;
  papillaCell = (0.4 + 0.6 * rnd) * (0.5 + 0.5 * gx * gy) * aaGran + (1.0 - aaGran) * 0.45;
  diffuseColor.rgb *= 0.94 + 0.14 * papillaCell;
  vThin = 0.25;
} else {
  // Crystal Morning Dewdrop: ultra-pure water body
  vThin = 0.95;
}

// Pull overlapping washes lengthwise. Derivatives are taken before the branch
// so that mip selection remains stable along folds and on small blooms.
float stroke = 0., lift = 0., ink = 0.;
vec2 brushUV = vec2(vBrush + bX*(.112+.053*bT)+.013*sin(5.*bT+vBrush*17.)+.006*pigment,
                    .06+.86*bT+.046*bAx);
vec2 brushDx = dFdx(brushUV), brushDy = dFdy(brushUV);
float detail = 1.-smoothstep(.075,.32,max(uvFw.x,uvFw.y));
if(vKind<1.5 && detail>0.){
  float load = textureGrad(paint,brushUV,brushDx,brushDy).r;
  float streak = textureGrad(paint,brushUV*vec2(2.35,.62)+vec2(.31,.17),
                     brushDx*vec2(2.35,.62),brushDy*vec2(2.35,.62)).r;
  stroke = clamp((load-.5)*2.35+(streak-.5)*.97+.3*pigment,-1.,1.)*detail;
  lift = smoothstep(.21,.74,stroke+.21*fleck);
  // Distance in pixels to the free sides and lip of the sheet. Break the
  // ink line with the brush grain instead of drawing a uniform outline.
  float edgePx = min((1.-bAx)/max(.0001,2.*uvFw.x),(1.-bT)/max(.0001,uvFw.y));
  ink = (1.-smoothstep(.12,1.74+.52*pigment,edgePx))*detail;
  if(vKind < .5){
    float pool = smoothstep(.16,.82,bT+.12*stroke+.1*pigment);
    // Leave the paper showing through pale petals. Dark pigments can
    // carry a deeper wash without obscuring their original hue.
    float pale = smoothstep(.09,.54,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
    float pressure = (.79-.32*pale)*stroke;
    diffuseColor.rgb *= mix(vec3(.88,.83,.91),vec3(1.11,1.09,1.03),pool);
    diffuseColor.rgb *= 1.+vec3(.51,.57,.53)*pressure;
    diffuseColor.rgb *= mix(vec3(.91,.95,1.06),vec3(1.12,1.05,.9),vBrush);
    diffuseColor.rgb += vec3(.028,.031,.039)*pale*(1.-pool);
  }else{
    diffuseColor.rgb *= mix(vec3(.62,.79,1.02),vec3(1.29,1.11,.79),smoothstep(-.51,.53,pigment+.60*stroke));
  }
}

// Chromatic Inter-Petal Bounce in inner crevices (1.0 - vAo) instead of dirty gray AO
vec3 multiScatterPigment = pow(max(diffuseColor.rgb, vec3(0.001)), vec3(1.52)) * vec3(1.08, 0.93, 0.85);
if (vKind < 3.5) {
  diffuseColor.rgb = mix(diffuseColor.rgb, multiScatterPigment, vOcc * (vKind < 0.5 ? 0.64 : 0.54));
}
`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
if (vKind < 3.5) {
  normal = cotangentPerturb(normal, -vViewPosition, dUvx, dUvy, dHdu, dHdv);
}
`,
        )
        .replace(
          '#include <clearcoat_normal_fragment_maps>',
          `#include <clearcoat_normal_fragment_maps>
if (vKind < 1.5) {
  clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, vKind < 0.5 ? 0.42 : 0.48));
}
`,
        )
        .replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>
if (vKind < 0.5) {
  // Plush velvet-chiffon petal roughness & sheen — zero glossy-plastic CG specular
  material.roughness = clamp(0.79 - 0.06 * veinRidge + 0.07 * papillaCell + 0.04 * crepeVal, 0.65, 0.92);
  material.clearcoat = 0.0;
  material.clearcoatRoughness = 0.48;
  material.sheenColor = mix(diffuseColor.rgb, vec3(1.0, 0.95, 0.86), 0.48) * (0.13 * vAo + 0.02);
  material.sheenRoughness = 0.52;
} else if (vKind < 1.5) {
  // Integrate fine veins and wax reflections over the pixel footprint.
  float leafFilter = smoothstep(0.008, 0.12, max(uvFw.x, uvFw.y));
  material.roughness = .67 + .12*leafFilter + .08*pigment - .054*veinRidge;
  material.clearcoat = .012;
  material.clearcoatRoughness = .62;
  material.sheenColor = vec3(.024,.041,.015)*vAo;
  material.sheenRoughness = .74;
} else if (vKind < 2.5) {
  material.roughness = .78;
  material.clearcoat = .008;
  material.clearcoatRoughness = .66;
  material.sheenColor = vec3(.015,.03,.01)*vAo;
} else if (vKind < 3.5) {
  material.roughness = 0.86;
  material.clearcoat = 0.02;
  material.sheenColor = mix(diffuseColor.rgb, vec3(1.0, 0.83, 0.36), 0.55) * 0.12;
  material.sheenRoughness = 0.58;
} else {
  material.ior = 1.333;
  material.roughness = 0.0525;
  material.clearcoat = 1.0;
  material.clearcoatRoughness = 0.0525;
  material.sheenColor = vec3(0.0);
  material.diffuseColor *= 0.20;
  material.specularColor = vec3(0.055);
}
float sunRimAccum = 0.0;
vec3 dewGlintAccum = vec3(0.0);
`,
        )
        .replace('#include <lights_fragment_begin>', lightsLoop)
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
float neighborAo = 0.0;
if (vKind < 3.5) {
  // Chromatic multi-scattered inter-petal bounce in deep inner heart instead of gray cavity darkening
  vec3 warmCavity = mix(vec3(1.0), multiScatterPigment * 0.94 + vec3(0.25, 0.16, 0.11), vOcc * 0.80);
  reflectedLight.indirectDiffuse *= warmCavity * (1.0 - vOcc * 0.53);
  reflectedLight.directDiffuse *= 1. - .74*vOcc;
  reflectedLight.directSpecular *= .39;
  reflectedLight.indirectSpecular *= .38;
  reflectedLight.indirectDiffuse += multiScatterPigment * (vOcc * (0.042 * flowerLight + 0.009));
  reflectedLight.indirectSpecular *= mix(1.0, 0.20, vOcc);
  reflectedLight.directSpecular *= mix(1.0, 0.38, vOcc);

  // Inter-Bloom Bouquet Proximity Contact AO & Warm Cushion Color Bleed (0 cost when uNeighborCount == 0)
  if (uNeighborCount > 0) {
    for (int ni = 0; ni < ${MAX_NEIGHBORS}; ni++) {
      if (ni >= uNeighborCount) break;
      vec4 nb = uNeighbors[ni];
      float nbDist = length(vBotWorldPos - nb.xyz);
      float prox = 1.0 - smoothstep(nb.w * 0.36, nb.w * 1.92, nbDist);
      neighborAo = 1.0 - (1.0 - neighborAo) * (1.0 - prox * 0.56);
    }
    neighborAo = clamp(neighborAo, 0.0, 0.74);
    vec3 contactWarm = mix(vec3(1.0), multiScatterPigment * 0.72 + vec3(0.24, 0.17, 0.13), neighborAo * 0.84);
    reflectedLight.directDiffuse *= mix(vec3(1.0), contactWarm, 0.62) * (1.0 - neighborAo * 0.48);
    reflectedLight.indirectDiffuse *= contactWarm * (1.0 - neighborAo * 0.56);
    reflectedLight.indirectDiffuse += multiScatterPigment * (neighborAo * (0.062 * flowerLight + 0.024));
    reflectedLight.directSpecular *= (1.0 - neighborAo * 0.74);
    reflectedLight.indirectSpecular *= (1.0 - neighborAo * 0.78);
  }
}
`,
        )
        .replace(
          '#include <opaque_fragment>',
          `float ndv = clamp(abs(dot(normal, geometryViewDir)), 0.0, 1.0);
float fresnel = pow(1.0 - ndv, 3.0);

if (vKind > 3.5) {
  // Crystal morning dewdrop: Fresnel sky reflection, warm internal caustic glow, crisp sun pinpoint glint
  vec3 skyReflect = mix(vec3(0.28, 0.42, 0.72), vec3(0.86, 0.95, 1.0), flowerLight);
  vec3 warmInternal = mix(vec3(1.0, 0.92, 0.74), max(diffuseColor.rgb, vec3(0.45)), 0.45) * (0.18 + 0.24 * pow(ndv, 1.6)) * (0.35 + 0.65 * flowerLight);
  outgoingLight += skyReflect * pow(1.0 - ndv, 2.7) * 0.68 + warmInternal + dewGlintAccum;
} else {
  // Velvet grazing sheen + 3-zone luminous margin translucency + ultra-subtle warm sepia silhouette (#3A2B22)
  float marginMask = smoothstep(0.76, 1.0, bT) + 0.44 * smoothstep(0.80, 1.0, bAx);
  float sunEdge = clamp(sunRimAccum * 0.40, 0.0, 1.40) * (0.32 + 0.68 * flowerLight);
  float openAir = 1.0 - neighborAo * 0.68;
  vec3 goldCreamRim = vec3(1.0, 0.84, 0.46); // linear sunlit golden-cream
  vec3 warmSepiaInk = vec3(0.042, 0.024, 0.016); // linear #3A2B22

  if (vKind < 0.5) {
    vec3 edgeGlowCol = mix(pow(max(diffuseColor.rgb, vec3(0.002)), vec3(0.76)) * 1.15, goldCreamRim, 0.48);
    float rimWeight = fresnel * (0.024 + 0.148 * marginMask * vThin) * sunEdge * (0.35 + 0.65 * vAo) * openAir;
    outgoingLight += edgeGlowCol * rimWeight;
    // Soft plush velvet grazing lift on curved petal shoulders
    float velvetHalo = pow(1.0 - ndv, 2.2) * (0.008 + 0.012 * vThin) * (0.38 + 0.62 * vAo) * openAir * (0.35 + 0.65 * flowerLight);
    outgoingLight += mix(diffuseColor.rgb, vec3(1.0, 0.95, 0.88), 0.42) * velvetHalo;
    float sil = pow(1.0 - ndv, 4.9) * (1.0 - clamp(sunEdge * 0.58, 0.0, 0.78));
    outgoingLight = mix(outgoingLight, warmSepiaInk, sil * 0.09);
  } else if (vKind < 2.5) {
    outgoingLight += goldCreamRim * (fresnel * 0.024 * sunEdge * vAo * openAir);
    outgoingLight = mix(outgoingLight, vec3(0.022, 0.046, 0.030), pow(1.0 - ndv, 4.8) * 0.10);
  } else {
    // Pollen / Stamen warm golden rim aura
    outgoingLight += vec3(1.0, 0.78, 0.30) * (fresnel * 0.032 * (0.35 + 0.65 * flowerLight) * openAir);
    float pollen = smoothstep(.63,.96,bT)*smoothstep(.68,.94,vBrush);
    outgoingLight += vec3(.47,.29,.068)*pollen*vAo*openAir*(.22+.78*flowerLight);
  }

  // A second pass of opaque gouache on the light-facing ridges, tinted
  // shadow lines on the other side. Both follow the light on rotation.
  if(vKind < 1.5){
    float value = dot(outgoingLight,vec3(.24,.65,.11));
    float exposed = smoothstep(.014,.22,value)*openAir;
    float lip = smoothstep(.63,1.,bT+.09*stroke);
    float lineLight = smoothstep(.23,.84,.49*exposed+.42*lip+.29*stroke+.23*pigment);
    vec3 paper = vKind < .5 ? vec3(1.,.817,.57) : vec3(.67,.74,.32);
    vec3 highlight = mix(paper,sqrt(max(diffuseColor.rgb,vec3(0.))),.42);
    float dry = lift*(.024+.114*lip)*exposed;
    float glint = ink*lineLight*(.093+.26*exposed);
    outgoingLight *= mix(vec3(.95,.93,1.04),vec3(1.09,1.04,.98),exposed);
    outgoingLight *= 1.-ink*(1.-lineLight)*vec3(.42,.53,.47);
    outgoingLight += highlight*(dry+glint)*(.28+.72*flowerLight)*vAo;
    #ifdef FIELD_BLOOM
      // Keep the pigment legible in canopy shade. The workbench has its own fill.
      if(vKind<.5){
        float shade = 1.-smoothstep(.055,.37,value);
        vec3 skyFill = sqrt(max(diffuseColor.rgb,vec3(0.)))*vec3(.18,.19,.21);
        outgoingLight += skyFill*shade*(.55+.45*bT)*vAo*flowerLight;
      }
    #endif
  }
  // Respect evening/moonlight mood smoothly without destroying warm lantern highlights
  // Retain a little diffuse skylight in deep folds.
  if (vKind < 3.5) outgoingLight += diffuseColor.rgb * (.023 + .021*flowerLight);
  outgoingLight *= mix(vec3(0.76, 0.84, 1.04), vec3(1.0), flowerLight);
}
#include <opaque_fragment>`,
        )
    if (s.instancing) s.fragmentShader = '#define FIELD_BLOOM\n' + s.fragmentShader
    if (leaves) s.vertexShader = '#define LEAF_AXIS\n' + s.vertexShader
    if (study) {
      s.vertexShader = '#define FLOWER_STUDY\n' + s.vertexShader
      s.fragmentShader = '#define FLOWER_STUDY\n' + s.fragmentShader
    }
  }
}

export const botanic = new T.MeshPhysicalMaterial(BOTANIC_PROPS)
configureBotanicMaterial(botanic)
export const fieldLeaves = new T.MeshPhysicalMaterial(BOTANIC_PROPS)
configureBotanicMaterial(fieldLeaves, false, true)

let nursery: T.MeshPhysicalMaterial | undefined
export function studyMaterial() {
  if (!nursery) {
    nursery = new T.MeshPhysicalMaterial(BOTANIC_PROPS)
    configureBotanicMaterial(nursery, true)
  }
  return nursery
}

const bloomMaterialPool: T.MeshPhysicalMaterial[] = []
function getBloomMaterial(slot: number) {
  const idx = Math.max(0, Math.floor(slot))
  while (bloomMaterialPool.length <= idx) {
    const m = new T.MeshPhysicalMaterial(BOTANIC_PROPS)
    configureBotanicMaterial(m)
    m.userData.isBotanicPool = true
    bloomMaterialPool.push(m)
  }
  return bloomMaterialPool[idx]
}

botanic.userData.uNeighbors = uNeighbors
botanic.userData.uNeighborCount = uNeighborCount
botanic.userData.getBloomMaterial = getBloomMaterial

export const stemMaterial = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.73,
  metalness: 0.0,
  side: T.FrontSide,
})

stemMaterial.customProgramCacheKey = () => 'botanical-stem-v2'

stemMaterial.onBeforeCompile = (s) => {
  s.uniforms.time = wind
  s.uniforms.flowerLight = flowerLight

  s.vertexShader =
    `uniform float time;
${flowerBend}
varying vec2 vStemUv;
attribute float surface;
varying float vSurface;
` +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vStemUv = uv;
vSurface = surface;
#ifdef USE_INSTANCING
  transformed = curveAxis(transformed);
#endif`,
    )

  const stemLightsLoop = T.ShaderChunk.lights_fragment_begin.replaceAll(
    DIRECT_CALL,
    `${DIRECT_CALL}
if (directLight.visible) {
  float sNL = dot(geometryNormal, directLight.direction);
  float sWrap = max(0.0, (sNL + 0.34) / 1.34) - max(0.0, sNL);
  float sTrans = pow(clamp(dot(-geometryViewDir, normalize(directLight.direction + geometryNormal * 0.25)), 0.0, 1.0), 3.6);
  // Light passes more readily through tender stems than lignified ones.
  vec3 sap = diffuseColor.rgb * vec3(1.32, 1.08, .64);
  reflectedLight.directDiffuse += directLight.color * sap * (sWrap * .32 + sTrans * (.21-.17*vSurface));
  stemSunRim += dot(directLight.color, vec3(0.333)) * smoothstep(-0.2, 0.75, sNL * 0.5 + dot(-geometryViewDir, directLight.direction) * 0.5);
}`,
  )

  s.fragmentShader =
    `uniform float flowerLight;
varying vec2 vStemUv;
varying float vSurface;
` +
    s.fragmentShader
      .replace(
        '#include <lights_physical_pars_fragment>',
        `#include <lights_physical_pars_fragment>
float fibreHash(vec2 cell) {
  vec3 p = fract(cell.xyx * vec3(.1031,.103,.0973));
  p += dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float fibreNoise(vec2 p,float period) {
  vec2 f=fract(p), a=floor(p);
  f=f*f*(3.-2.*f);
  a.x=mod(a.x,period);
  vec2 b=vec2(mod(a.x+1.,period),a.y);
  return mix(mix(fibreHash(a),fibreHash(b),f.x),
             mix(fibreHash(a+vec2(0,1)),fibreHash(b+vec2(0,1)),f.x), f.y);
}
vec3 stemCotangent(vec3 N, vec3 surfPos, vec2 dUvx, vec2 dUvy, float dHdu, float dHdv) {
  vec3 dPdx = dFdx(surfPos);
  vec3 dPdy = dFdy(surfPos);
  vec3 r1 = cross(dPdy, N);
  vec3 r2 = cross(N, dPdx);
  float det = dot(dPdx, r1);
  float maxDet = max(length(dPdx) * length(dPdy), 1e-8);
  float safe = smoothstep(0.015 * maxDet, 0.14 * maxDet, abs(det));
  float dfdx = dHdu * dUvx.x + dHdv * dUvx.y;
  float dfdy = dHdu * dUvy.x + dHdv * dUvy.y;
  vec3 grad = safe * sign(det) * (dfdx * r1 + dfdy * r2) / max(abs(det), 1e-6);
  return normalize(N - clamp(grad, vec3(-0.45), vec3(0.45)));
}
`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec2 sUvx = dFdx(vStemUv);
vec2 sUvy = dFdy(vStemUv);
vec2 sFw = abs(sUvx) + abs(sUvy);
// Both tapered and instanced stems put circumference on U. Selecting
// axes by screen derivatives flips the fibres while rotating the bouquet.
float circUv = vStemUv.x;
float longUv = vStemUv.y;
// Use the same local grain at every view angle. Fade finer detail once it
// becomes smaller than a pixel, including at grazing angles.
float aaFib = 1.-smoothstep(.023,.112,sFw.x);
float grainAA = 1.-smoothstep(.34,1.15,max(26.*sFw.x,270.*sFw.y));
float broad = fibreNoise(vec2(circUv*6.,longUv*19.),6.)-.5;
float u = circUv + .021*broad + .004*sin(longUv*31.);
float stripe = fibreNoise(vec2(u*14.,longUv*9.),14.)-.5;
float grain = (fibreNoise(vec2(u*26.,longUv*270.),26.)-.5)*grainAA;
float ang1 = u*56.54867;
float ang2 = u*106.81415 + sin(longUv*15.)*.42;
float fib = (.46*sin(ang1)+.32*sin(ang2)+stripe)*aaFib;
float pores = smoothstep(.21,.43,grain);
float fade = 1.-smoothstep(.082,.24,sFw.x);
diffuseColor.rgb *= 1.+(.14+.36*vSurface)*broad*fade + (.17+.15*vSurface)*fib + .3*grain;
diffuseColor.rgb += vec3(.084,.064,.037)*pores*vSurface;
`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
float dHdc = (.006*cos(ang1)+.004*cos(ang2)+.009*stripe)*aaFib*(.4+vSurface);
normal = stemCotangent(normal, -vViewPosition, sUvx, sUvy, dHdc, 0.0);
`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
material.roughness = clamp(.64+.21*vSurface-.08*fib+.09*grain,.56,.95);
float stemSunRim = 0.0;
`,
      )
      .replace('#include <lights_fragment_begin>', stemLightsLoop)
      .replace(
        '#include <opaque_fragment>',
        `float sNdv = clamp(abs(dot(normal, geometryViewDir)), 0.0, 1.0);
float sFres = pow(1.0 - sNdv, 3.3);
float sSun = clamp(stemSunRim * 0.35, 0.0, 1.2) * (0.28 + 0.72 * flowerLight);
outgoingLight += (diffuseColor.rgb + vec3(.11,.10,.036)) * (sFres * .061 * sSun);
// A fine, broken stroke down the lit side and an olive edge in the shade.
float brushLine = smoothstep(.28,.64,stripe+.56*broad+.15*fib)*fade;
outgoingLight *= 1. + (.14*broad+.19*stripe)*fade - .34*sFres*(1.-brushLine);
outgoingLight += vec3(.085,.074,.032)*brushLine*sSun;
outgoingLight = mix(outgoingLight, vec3(0.022, 0.052, 0.032), pow(1.0 - sNdv, 4.6) * 0.12);
outgoingLight *= mix(vec3(0.76, 0.84, 1.04), vec3(1.0), flowerLight);
#include <opaque_fragment>`,
      )
}
