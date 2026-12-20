import { occlusionField } from './occlusion'
import { densitySetting } from '../world/meadow'
import { seasonLight, sunAxis } from '../world/horizon'
import { leafShade } from './leafShade'
import { atmosphere } from './atmosphere'
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'
import { V, R } from '../world/shapes'
import type { CameraViewMode, QualityTier } from '../contracts/types'
import { wind, flowerLight } from '../flowers/plant'
export const canvas = document.querySelector<HTMLCanvasElement>('#world')!
export const renderer = new T.WebGLRenderer({
  canvas,
  antialias: false, // The canvas receives a fullscreen quad. Multisample the scene target instead.
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
})
export const camera = new T.PerspectiveCamera(41, 1, 0.08, 148),
  scene = new T.Scene()
export const target = V(0, 1.59, 0)
const fog = new T.FogExp2(0xfff1cf, 0.014)
scene.fog = fog
scene.background = fog.color
const pmrem = new T.PMREMGenerator(renderer),
  room = new RoomEnvironment()
scene.environment = pmrem.fromScene(room, 0.027).texture
pmrem.dispose()
room.dispose()
scene.environmentIntensity = 0.44
const sun = new T.DirectionalLight(0xffe1a4, 2.38),
  sky = new T.HemisphereLight(0xfffae8, 0xc7a38a, 1.32)
scene.add(sun, sky, sun.target)
sun.target.position.set(0, 0, -10.8)
const lamp = new T.PointLight(0xffbc63, 5.4, 8)
lamp.position.set(0, 3.11, 3.75)
const benchKey = new T.DirectionalLight(0xfff1d6, 0)
benchKey.position.set(-2.4, 4.1, 4.9)
benchKey.target.position.set(0, 1.88, 2.23)
const benchRim = new T.DirectionalLight(0xffcf82, 0)
benchRim.position.set(2.3, 3.2, -0.8)
benchRim.target.position.set(0, 1.94, 2.23)
scene.add(lamp, benchKey, benchKey.target, benchRim, benchRim.target)
export function setBenchAnchor(x: number, y: number, z: number) {
  benchKey.position.set(x - 2.4, y + 2.18, z + 2.67)
  benchKey.target.position.set(x, y - 0.04, z)
  benchRim.position.set(x + 2.3, y + 1.28, z - 3.03)
  benchRim.target.position.set(x, y + 0.02, z)
}
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
sun.castShadow = true
Object.assign(sun.shadow.camera, { left: -24, right: 24, bottom: -23, top: 23, near: 0.2, far: 92 })
sun.shadow.normalBias = 0.012
sun.shadow.bias = -0.00018
renderer.shadowMap.autoUpdate = false
export const shade = () => (renderer.shadowMap.needsUpdate = true)
let duskMode = false
export function lighting(phase: number) {
  seasonLight.value = phase
  let dusk = phase === 2
  duskMode = dusk
  fog.color.set([0xb4c6c4, 0xedba90, 0x293653][phase])
  sky.color.set([0xe3f0ff, 0xf4e1d2, 0x829ad7][phase])
  sky.groundColor.set([0xc1aa86, 0xb99786, 0x645379][phase])
  sky.intensity = [1.19, 0.93, 0.62][phase]
  sun.color.set([0xffe6b9, 0xffb166, 0xa9caff][phase])
  sun.intensity = [2.08, 1.88, 0.48][phase]
  sunAxis.value.set(0.52, [0.76, 0.32, 0.53][phase], -1).normalize()
  sun.position.copy(sun.target.position).addScaledVector(sunAxis.value, 45)
  shader.uniforms.daylight.value = dusk ? 0 : 1
  flowerLight.value = dusk ? 0 : 1
  lamp.intensity = [5.4, 8.2, 14.8][phase]
  scene.environmentIntensity = [0.26, 0.21, 0.12][phase]
  benchKey.color.set(dusk ? 0xffcb88 : phase === 1 ? 0xffe0b2 : 0xfff5e2)
  benchRim.color.set(dusk ? 0x8faeff : phase === 1 ? 0xffb662 : 0xffe4a0)
  shade()
}
const focus = { value: 0 },
  grain = { value: 0.0025 }
const rt = new T.WebGLRenderTarget(1, 1, {
  type: T.HalfFloatType,
  minFilter: T.LinearMipmapLinearFilter,
  generateMipmaps: true,
  depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
})
// Match the HDR pass so the first close-up reuses the compiled material programs.
export function warmBench(...objects: T.Object3D[]) {
  const previous = renderer.getRenderTarget()
  renderer.setRenderTarget(rt)
  try {
    for (const object of objects) void renderer.compileAsync(object, camera, scene)
  } finally {
    renderer.setRenderTarget(previous)
  }
}
// MAX_SAMPLES alone does not guarantee a matching HDR colour and depth buffer.
function supportedSamples() {
  const gl = renderer.getContext() as WebGL2RenderingContext
  const counts = (format: number): Int32Array =>
    gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) ?? []
  const color = counts(gl.RGBA16F)
  const depth = counts(gl.DEPTH_COMPONENT24)
  return [4, 2].filter((n) => color.includes(n) && depth.includes(n))
}
const sampleCounts = supportedSamples()
const post = new T.Scene(),
  flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const shader = new T.ShaderMaterial({
  uniforms: {
    shelter: { value: occlusionField() },
    leafShade: { value: leafShade() },
    world: { value: camera.matrixWorld },
    proj: { value: camera.projectionMatrixInverse },
    daylight: { value: 1 },
    phase: seasonLight,
    sunAxis,
    lightMatrix: { value: sun.shadow.matrix },
    sunDepth: { value: null as T.Texture | null },
    mistSamples: { value: 7 },
    time: wind,
    frame: { value: rt.texture },
    depth: { value: rt.depthTexture },
    px: { value: new T.Vector2() },
    focus,
    grain,
  },
  vertexShader: 'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `
 varying vec2 st;
 uniform sampler2D frame,depth,shelter;
 uniform vec2 px;uniform mat4 world,proj;
 uniform float focus,grain,daylight,time;
 float dist(vec2 a){return 1./(proj[2].w*(2.*texture2D(depth,a).r-1.)+proj[3].w);}
 float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.123,.151,.172));a+=dot(a,a.yzx+19.6);return fract((a.x+a.y)*a.z);}
 float noise(vec2 x){
 vec2 p=floor(x),v=fract(x);v=v*v*(3.-2.*v);
 return mix(mix(hash(p),hash(p+vec2(1.,0.)),v.x),mix(hash(p+vec2(0.,1.)),hash(p+1.),v.x),v.y);
 }
 ${atmosphere}
 void main(){
 float z=dist(st);
 vec3 c=textureLod(frame,st,0.).rgb;
 // Retain fine brushwork without amplifying stair steps at high-contrast edges.
 vec3 lap=textureLod(frame,st+vec2(px.x,0.),0.).rgb+textureLod(frame,st-vec2(px.x,0.),0.).rgb
         +textureLod(frame,st+vec2(0.,px.y),0.).rgb+textureLod(frame,st-vec2(0.,px.y),0.).rgb;
 vec3 detail=c-lap*.25;
 float contrast=dot(abs(detail),vec3(.25,.65,.1))/(.05+dot(c,vec3(.25,.65,.1)));
 c+=clamp(detail,-.16*c,.16*c)*(.20*(1.-smoothstep(.08,.32,contrast)));
 float seed=hash(gl_FragCoord.xy);
 float ao=0.,edge=0.;
 bool inBench=focus>0.;
 float background=inBench?smoothstep(.62,3.8,z-focus):0.;
 if(background>0.){
   float radius=mix(1.6,3.32,smoothstep(.62,7.,z-focus));
   c=mix(c,textureLod(frame,st,radius).rgb,.97*background);
 }
 vec3 glow=vec3(0.);
 float aoScale=inBench?.58:.78;
 
 for(int i=0;i<12;i++){
 float a=float(i)*2.4+seed*1.2;
 vec2 d=vec2(cos(a),sin(a));
 float stepR=(.75+float(i)*.48)*aoScale;
 float diff=z-dist(st+d*px*stepR);
 ao+=smoothstep(inBench?.005:.009,inBench?.055:.078,diff)*(1.-smoothstep(inBench?.10:.14,inBench?.34:.48,diff));
 if(i<4)edge+=smoothstep(.05,.24,-diff);
 if(i<6) {
   vec3 b=textureLod(frame,st+d*px*6.,3.).rgb;
   glow+=max(b-.92,vec3(0.));
 }
 }
 // Clean micro-AO between overlapping petals & crevices without muddying architecture
 float aoMask=clamp(ao*(inBench?.036:.040)+edge*(inBench?.012:.018),0.,.42);
 float silhouette=smoothstep(.7,3.6,edge)*(1.-smoothstep(7.,24.,z));
 c*=mix(vec3(1.),vec3(.49,.54,.63),(aoMask+.19*silhouette)*(1.-background));
 c+=min(glow*.012,vec3(.082));
 {
   vec4 ray=proj*vec4(st*2.-1.,1.,1.);
   vec3 wp=(world*vec4(ray.xyz*(-z/ray.z),1.)).xyz;
   vec3 shaded=lightGarden(c,wp,seed);
   // The defocused garden retains a little local colour, with no high-frequency shadow detail.
   vec3 air=phase<.5?vec3(.224,.312,.319):phase<1.5?vec3(.308,.191,.125):vec3(.025,.039,.074);
   c=mix(shaded,mix(c*.83+shaded*.17,air,.18)*.82,background);
   // Slightly warm sunlit surfaces while keeping cool, open shadows.
   float lum=dot(c,vec3(.23,.66,.11));
   float warm=smoothstep(.06,.61,lum)*daylight;
   float strength=inBench?.22:1.;
   c*=mix(vec3(1.),mix(vec3(.84,.968,1.056),vec3(1.104,1.035,.916),warm),strength);
   c=mix(c,vec3(lum),strength*.078);
 }
 c*=(.985-(inBench?.34:.48)*dot(st-.5,st-.5));
 // Gentle highlight shoulder + ACES Filmic so white & yellow petals preserve full micro-vein detail
 c=max(c-vec3(.008,.008,.005),vec3(0.));
 c=mix(c,vec3(dot(c,vec3(.28,.6,.12))),(inBench?.045:.082));
 c=c/(1.+c*.16);
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
 c+=vec3(.004,.010,.022)*(1.-c);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.4545))+grain*(seed-.5),1.);
 }`,
})
post.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader))
// Depth-based shading and background defocus can reintroduce hard edges after
// the MSAA resolve. Run FXAA on the final display colours, before the DOM HUD.
const graded = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
const finish = new T.Scene()
const fxaa = new T.ShaderMaterial({
  ...FXAAShader,
  // The edge search exits at different iterations per pixel. Explicit LOD
  // avoids undefined implicit texture gradients on ANGLE in that loop.
  fragmentShader: FXAAShader.fragmentShader
    .replace('texture( tex2D, uv )', 'textureLod( tex2D, uv, 0.0 )')
    .replace('float _SubpixelBlending = 1.0;', 'uniform float _SubpixelBlending;'),
  uniforms: {
    tDiffuse: { value: graded.texture },
    resolution: shader.uniforms.px,
    _SubpixelBlending: { value: 1 },
  },
  depthTest: false,
  depthWrite: false,
})
finish.add(new T.Mesh(new T.PlaneGeometry(2, 2), fxaa))
let tier: QualityTier = 'HIGH'
export function resize() {
  const w = innerWidth,
    h = innerHeight
  const factor = Math.min(
    tier === 'BALANCED' ? 1 : tier === 'HIGH' ? 1.5 : 2,
    Math.max(tier === 'HIGH' ? 1.42 : 2, devicePixelRatio),
    Math.sqrt((tier === 'BALANCED' ? 1382400 : tier === 'HIGH' ? 3686400 : 8294400) / (w * h)),
  )
  renderer.setPixelRatio(factor)
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  // Cap the extra multisampled colour and depth storage at ~192 MiB.
  // Keep the lightweight preset and unsupported GPUs on FXAA alone.
  const pixels = canvas.width * canvas.height
  const samples =
    tier === 'BALANCED' ? 0 : (sampleCounts.find((n) => n * pixels <= 16_777_216) ?? 0)
  if (rt.samples !== samples) {
    rt.dispose()
    rt.samples = samples
  }
  // Coverage is already smoothed by MSAA. Leave more of each fine vein intact.
  fxaa.uniforms._SubpixelBlending.value = samples > 0 ? 0.54 : 0.88
  rt.setSize(canvas.width, canvas.height)
  graded.setSize(canvas.width, canvas.height)
  shader.uniforms.px.value.set(1 / canvas.width, 1 / canvas.height)
  camera.updateProjectionMatrix()
}
export function quality(level: QualityTier) {
  tier = level
  shader.uniforms.mistSamples.value = level === 'BALANCED' ? 0 : level === 'HIGH' ? 7 : 12
  densitySetting.value = level === 'BALANCED' ? 0.61 : 1
  const s = level === 'HIGH' ? 2048 : level === 'BALANCED' ? 1024 : 4096
  sun.shadow.mapSize.set(s, s)
  sun.shadow.map?.dispose()
  sun.shadow.map = null
  shade()
  resize()
}
const pollen = new T.InstancedMesh(
  new T.IcosahedronGeometry(0.008, 0),
  new T.MeshBasicMaterial({ color: 0xffe195 }),
  180,
)
scene.add(pollen)
const particles = Array.from({ length: 180 }, () => V(R(-5, 5), R(0.18, 4.36), R(-8, 4)))
const move = new T.Matrix4(),
  tmp = V()
export function render(t: number, mode: CameraViewMode) {
  wind.value = t
  const inBench = mode === 'WORKBENCH_VIEW'
  focus.value = inBench ? camera.position.distanceTo(target) : 0
  benchKey.intensity = inBench ? (duskMode ? 0.52 : 0.72) : 0
  benchRim.intensity = inBench ? (duskMode ? 0.42 : 0.88) : 0

  if (pollen.visible) {
    particles.forEach((p, i) =>
      pollen.setMatrixAt(
        i,
        move
          .makeTranslation(
            p.x + 0.19 * Math.sin(i + t * 0.5),
            p.y + 0.17 * Math.cos(i + t * 0.74),
            p.z,
          )
          .scale(tmp.setScalar(Math.min(1, p.distanceTo(camera.position) * 0.32))),
      ),
    )
    pollen.instanceMatrix.needsUpdate = true
  }
  renderer.setRenderTarget(rt)
  renderer.render(scene, camera)
  shader.uniforms.sunDepth.value = sun.shadow.map?.texture ?? null
  renderer.setRenderTarget(graded)
  renderer.render(post, flat)
  renderer.setRenderTarget(null)
  renderer.render(finish, flat)
}
