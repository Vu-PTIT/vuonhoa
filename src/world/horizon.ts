import * as T from 'three'
import { wind } from '../flowers/plant'
import { R, TAU } from './shapes'
import { woodland } from './woodland'
import { breeze } from '../rendering/breeze'

export const seasonLight = { value: 0 }
const data = new Uint8Array(512 * 512)
let state = 179
for (let i = 0; i < data.length; i++)
  data[i] = (state = (Math.imul(1664525, state) + 1013904223) | 0) >>> 24
const noiseMap = new T.DataTexture(data, 512, 512, T.RedFormat)
noiseMap.wrapS = noiseMap.wrapT = T.RepeatWrapping
noiseMap.magFilter = noiseMap.minFilter = T.LinearFilter
noiseMap.needsUpdate = true
export const sunAxis = { value: new T.Vector3(0.52, 0.76, -1).normalize() }
export const air = { time: wind, phase: seasonLight, grainMap: { value: noiseMap }, sunAxis }
export const pigment = `
${breeze}
uniform sampler2D grainMap;
uniform float time, phase;
uniform vec3 sunAxis;
float n(vec2 p){return texture2D(grainMap,(p+.5)/512.).r;}
float wash(vec2 p){
 mat2 r=mat2(1.7,1.16,-1.16,1.7);
 float f=.49*n(p); p=r*p; f+=.257*n(p);p=r*p; f+=.138*n(p);p=r*p; f+=.074*n(p);p=r*p;return f+.041*n(p);
}
vec3 tint(vec3 c){
 return phase<.5?c:phase<1.5?c*vec3(1.14,.69,.46)+vec3(.015,.009,.014):c*vec3(.082,.129,.214)+vec3(.006,.012,.024);
}
`

export function horizon(root: T.Group) {
  const dome = new T.Mesh(
    new T.SphereGeometry(74, 48, 24),
    new T.ShaderMaterial({
      uniforms: air,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:
        pigment +
        `
 varying vec3 dir;
 void main(){
 vec3 d=normalize(dir);
 float g=max(0.,dot(sunAxis,d));
 float y=max(.0,d.y);
 vec2 p=d.xz/(y+.34)*1.63+vec2(time*.004,0.);
 float haze=exp(-y*3.55);
 vec3 zenith=phase==0.?vec3(.092,.24,.36):phase==1.?vec3(.114,.134,.265):vec3(.002,.006,.023);
 vec3 low=phase==0.?vec3(.322,.464,.502):phase==1.?vec3(1.12,.522,.232):vec3(.039,.071,.129);
 vec3 clear=mix(zenith,low,haze);
 float w=wash(p*.7+6.);
 float body=wash(p+vec2(.56*w,.18*w))+.13*(wash(p*3.7)-.5);
 float cover=smoothstep(.46,.72,body)*(.59-.35*haze);
 float light=clamp(.65+1.6*(.56-body)+.72*pow(g,6.),.25,1.);
 vec3 cloud=mix(tint(vec3(.255,.33,.395)),tint(vec3(.795,.798,.726)),light);
 vec3 c=mix(clear,cloud,cover);
 float glow=pow(g,12.)*.34+pow(g,132.)*.65+smoothstep(.99976,.99987,g)*5.;
 c+=glow*(phase==2.?vec3(.256,.32,.46):phase==1.?vec3(1.88,.81,.29):vec3(1.24,1.03,.69))*(1.-.68*cover);
 if(phase==2.){
   vec2 uv=d.xz/(y+.28)*184.;
   c+=smoothstep(.989,1.,n(floor(uv)))*(1.-smoothstep(.01,.27,length(fract(uv)-.5)))*(1.-cover);
 }
 gl_FragColor=vec4(c,1.);
 }`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = 95
  root.add(dome)
  woodland(root, air, pigment)

  // Continuous folded ridges with independent silhouettes and haze at the valley floor.
  const { sin, cos } = Math
  for (let layer = 0; layer < 4; layer++) {
    const p: number[] = [],
      idx: number[] = [],
      N = 1152,
      M = 18
    const k = layer * 17.63
    for (let i = 0; i <= N; i++) {
      const a = (TAU * i) / N
      const ridge =
        1 +
        0.21 * sin(4 * a + k) +
        0.091 * sin(9 * a - k) +
        0.032 * sin(17 * a + k) +
        0.009 * cos(34 * a - k) +
        0.006 * cos(65 * a + k) +
        0.003 * sin(147 * a + k) +
        R(-0.003, 0.003)
      const top = [6.7, 10.1, 15.3, 20.8][layer] * ridge + sin(3 * a + k) * 2.2
      for (let j = 0; j <= M; j++) {
        const t = j / M
        const r =
          46 +
          layer * 9.4 +
          6.2 * t +
          1.55 * sin(7 * a + k + t) +
          0.73 * sin(19 * a + k + t * 2) +
          0.19 * cos(48 * a + t * 2.6 + k) +
          R(-0.046, 0.046)
        p.push(sin(a) * r, -2 + t * (2 + top) + 0.08 * sin(t * 8 + a * 34 + k), -10 - r * cos(a))
        if (j * i) {
          const q = p.length / 3 - 1
          idx.push(q - M - 2, q - 1, q, q, q - M - 1, q - M - 2)
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    root.add(
      new T.Mesh(
        geo,
        new T.ShaderMaterial({
          side: T.DoubleSide,
          uniforms: { ...air, layer: { value: layer } },
          vertexShader: `
 varying vec3 coord,norm;
 void main(){coord=position;norm=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
 `,
          fragmentShader:
            pigment +
            `
 varying vec3 coord,norm;
 uniform float layer;
 void main(){
 vec2 uv=coord.xz+coord.y*vec2(.34,.63);
 float rough=wash(uv*2.28);
 float folds=wash(uv*.34+rough*.16);
 float mist=wash(uv*.105+time*.003);
 float light=clamp(.46*folds+.41*rough+.19*dot(normalize(norm),sunAxis),0.,1.);
 vec3 hill=mix(vec3(.036,.102,.086),vec3(.183,.271,.178),light);
 float valley=1.-smoothstep(1.8,10.+layer*2.7,coord.y+3.*(mist-.5));
 float veil=clamp(.135+.182*layer+.36*valley+.11*(mist-.5),.06,.94);
 vec3 c=mix(hill,vec3(.407,.526,.567)+.066*light,veil);
 c+=vec3(.12,.082,.023)*smoothstep(.62,.88,folds)*.35;
 gl_FragColor=vec4(tint(c),1.);
 }`,
        }),
      ),
    )
  }
}
