import * as T from 'three'
import { air, pigment } from './horizon'
import { R } from './shapes'

const { cos, sin, PI } = Math
export type Patch = {
  pos: number[]
  indices: number[]
  attribute: number[]
  profile?: number[]
  near?: Patch
  middle?: Patch
}

function emptyGrass(): Patch {
  return { pos: [], indices: [], attribute: [], profile: [] }
}

// Three silhouettes share the same roots, length, arch and final tip.
// Secondary, lower blades fill gaps without repeating the tall blades.
export function tussock() {
  const near = emptyGrass(),
    middle = emptyGrass(),
    far = emptyGrass()
  far.near = near
  far.middle = middle
  for (let i = 0; i < 7; i++) {
    // Keep the original ten samples per shoot: the landscape, boulders and
    // scatter all use the same seeded sequence.
    const x = R(-0.128, 0.128),
      z = R(-0.128, 0.128),
      reach = R(0.082, 0.24),
      height = R(0.17, 0.355)
    const width = R(0.0049, 0.0117),
      curl = R(0.035, 0.39),
      twist = R(-1.06, 1.06)
    const hue = R(-0.17, 0.17),
      seed = R(),
      drift = R(-0.29, 0.29)
    for (let layer = 0; layer < 3; layer++) {
      const a = i * 2.39996 + drift + layer * (1.95 + 0.88 * seed)
      const u = cos(a),
        v = sin(a)
      const h =
        layer === 0 ? height : layer === 1 ? 0.135 + 0.127 * seed : 0.112 + 0.068 * (1 - seed)
      const radius = layer === 0 ? reach : layer === 1 ? 0.16 - 0.076 * hue + 0.04 * seed : 0.117
      const bend = layer === 0 ? curl : 0.29 + 0.22 * seed
      const half = width * (layer === 0 ? 1 : layer === 1 ? 0.81 : 1.24)
      const phase = seed * 6.28 + layer * 2.1
      const paint = hue + 0.064 * sin(phase) - 0.04 * layer
      const roll = twist * cos(layer * 2.2)
      const make = (shape: Patch, steps: number) => {
        let k = shape.pos.length / 3
        for (let j = 0; j <= steps; j++) {
          const t = j / steps
          const s = sin(PI * t)
          const d = radius * t * (0.21 + 0.79 * t) + (layer === 2 ? 0.083 : 0)
          const y = h * (t + 0.14 * s - bend * t * t * t)
          const lateral = radius * drift * s * 0.54
          const angle = a + roll * (t - 0.32)
          const w = half * (1 + 0.23 * s) * (1 - t * t * 0.9)
          const px = x + d * u - lateral * v,
            pz = z + d * v + lateral * u
          const tip = j === steps
          for (let side = tip ? 0 : -1; side <= 1; side += 2) {
            shape.pos.push(
              px - sin(angle) * side * w,
              y + side * w * t * roll * 0.55,
              pz + cos(angle) * side * w,
            )
            shape.attribute.push(t, paint)
            shape.profile!.push(side, angle, phase, layer)
          }
          if (j) {
            shape.indices.push(k - 2, k - 1, k)
            if (!tip) shape.indices.push(k - 1, k + 1, k)
          }
          k += 2
        }
      }
      make(near, layer === 0 ? 7 : layer === 1 ? 4 : 3)
      if (layer !== 2) make(middle, layer === 0 ? 3 : 2)
      if (layer === 0) make(far, 2)
    }
  }
  return far
}

// Folded white clover. The fractional part of dye.y spans the leaflet
// from -1 to +1 and follows the fold when it moves.
export function clover(): Patch {
  const g: Patch = { pos: [], indices: [], attribute: [] }
  for (let j = 0; j < 3; j++) {
    const angle = j * 2.4,
      dx = cos(angle),
      dz = sin(angle)
    const height = 0.165 + j * 0.045
    const reach = 0.115 - j * 0.027
    let k = g.pos.length / 3
    for (let i = 0; i <= 3; i++) {
      const t = i / 3
      const x = dx * reach * t * t,
        z = dz * reach * t * t
      for (const side of [-1, 1]) {
        g.pos.push(x + dz * 0.0026 * side, height * t, z - dx * 0.0026 * side)
        g.attribute.push(t, 0)
      }
      if (i) g.indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
      k += 2
    }
    for (let l = 0; l < 3; l++) {
      const a = angle + (2 * PI * l) / 3
      const u = cos(a),
        v = sin(a)
      const len = 0.062 + 0.011 * cos(3.1 * j + l)
      for (let i = 0; i <= 4; i++) {
        const t = i / 4
        const width = len * [0.014, 0.26, 0.42, 0.435, 0.23][i]
        const arc = 0.014 * sin(t * PI) + t * (0.007 + 0.024 * sin(a * 3.6))
        for (const side of [-1, 0, 1]) {
          const r = len * (t - (i === 4 && side === 0 ? 0.096 : 0))
          const w = side * width
          g.pos.push(
            dx * reach + r * u - w * v,
            height + arc + Math.abs(w) * 0.42 + w * 0.17 * cos(a),
            dz * reach + r * v + w * u,
          )
          g.attribute.push(t, 4 + side * 0.25)
          if (i > 0 && side > -1) g.indices.push(k - 4, k - 3, k, k - 4, k, k - 1)
          k++
        }
      }
    }
  }
  return g
}

// Close-up oat panicle with paired, tapered grains and fine awns. Each
// spikelet starts exactly on the bent rachis used by the distant silhouette.
export function panicle(): Patch {
  const g: Patch = { pos: [], indices: [], attribute: [] }
  for (let j = 0; j <= 16; j++) {
    const t = j / 16,
      k = j * 2
    for (const side of [-1, 1]) {
      g.pos.push(0.116 * t * t, t * 0.59, 0.0026 * side)
      g.attribute.push(t, 0)
    }
    if (j) g.indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
  }
  for (let i = 0; i < 19; i++) {
    const t = 0.68 + 0.0165 * i,
      a = i * 2.4
    const u = cos(a),
      v = sin(a),
      reach = 0.017 + 0.031 * (1 - i / 19)
    const len = 0.055 + 0.024 * cos(a * 2.3)
    let k = g.pos.length / 3
    for (const [step, width, tone] of [
      [0, 0.0014, 0],
      [0.36, 0.003, 0.22],
      [0.62, 0.008, 0.65],
      [1, 0.0016, 0.88],
      [1.57, 0.0002, 1],
    ]) {
      for (const side of [-1, 1]) {
        const r = reach * step
        g.pos.push(
          0.116 * t * t + r * u - v * side * width,
          t * 0.59 + len * step,
          r * v + u * side * width,
        )
        g.attribute.push(tone, 3 + side * 0.14)
      }
      if (step > 0) g.indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
      k += 2
    }
  }
  return g
}

export function grassMaterial(path: string) {
  return new T.ShaderMaterial({
    uniforms: air,
    side: T.DoubleSide,
    vertexShader:
      pigment +
      path +
      `
      attribute vec4 root,profile;
      attribute vec2 dye;
      varying vec3 color;
      varying vec4 blade;
      void main(){
        float a=root.w*831.;
        mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
        float t=dye.x;
        float phaseB=profile.z+fract(a*.43)*6.28;
        float gap=distance(cameraPosition,root.xyz);
        float depth=profile.w;
        float mass=n(root.xz*.71);
        float lightness=.53*mass+.25*n(root.xz*2.7)+.22*fract(a);
        float variation=sin(phaseB);
        float trail=track(root.xz);
        float trim=mix(.32,1.,max(smoothstep(1.,2.35,abs(root.x)),smoothstep(-6.,-4.,root.z)))*(1.-.95*trail);
        float fade=depth<.5?1.:depth<1.5?1.-smoothstep(7.,13.,gap):1.-smoothstep(2.4,7.,gap);
        vec3 off=position*root.w;
        off.y*=trim*fade*(.85+.22*variation+.23*mass);
        off.xz=rot*off.xz*(.95+.17*cos(phaseB))*mix(.32,1.,smoothstep(.04,.54,trim));
        // The foot stays put, the wave travels with the garden gust, and
        // individual tips lag behind the stiffer part of the blade.
        float wave=breezeAt(root.xz,time);
        float flutter=sin(4.4*time+phaseB-1.85*t);
        float sway=(wave*(.93+.22*variation)+flutter*.18*t);
        float flex=off.y*t*(1.+.32*t);
        off.xz+=vec2(.29*sway,.126*sway+.055*flutter)*flex;
        off.y-=flex*.066*sway*sway;
        vec3 p=root.xyz+off;
        float direction=a+profile.y;
        vec2 face=vec2(cos(direction),sin(direction));
        float orient=dot(face,sunAxis.xz);
        float tilt=dot(vec2(-face.y,face.x),sunAxis.xz);
        float lit=clamp(.45+.32*orient+.21*profile.x*tilt+.17*sway+.16*t,0.,1.);
        float straw=smoothstep(.55,.94,lightness+dye.y+.065*variation);
        vec3 base=mix(vec3(.017,.055,.041),vec3(.073,.112,.029),lightness);
        vec3 tip=mix(vec3(.104,.224,.079),vec3(.358,.357,.082),straw);
        float up=clamp(t+.12*variation*t+.08*dye.y,0.,1.);
        color=mix(base,tip,up)*(.59+.58*lit+.33*up);
        // Low blades are shaded by those above. Use local height to keep a
        // clipped tip on the footpath from reading as a sunlit spike.
        float sky=smoothstep(.028,.285,off.y);
        color*=(.66+lightness*.43+.58*dye.y)*(.57+.52*sky);
        color+=vec3(.23,.145,.035)*t*t*lit*(.17+straw)*sky;
        color=tint(color);
        color=mix(color,tint(vec3(.39,.547,.6)),smoothstep(9.,48.,gap)*.59);
        blade=vec4(profile.x,t,phaseB,1.-smoothstep(3.,9.,gap));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 color;
      varying vec4 blade;
      void main(){
        float s=blade.x, t=blade.y;
        float width=fwidth(s);
        float fine=blade.w*(1.-smoothstep(.22,.94,width));
        float crease=1.-smoothstep(.015,.067+width,abs(s));
        float rim=smoothstep(.76,.99,abs(s));
        float fibres=sin(s*28.+t*4.+blade.z)*.07+sin(s*54.-t*6.)*.038;
        float stroke=sin(s*8.+.74*sin(t*6.+blade.z));
        vec3 c=color;
        c*=1.+fine*(.095*stroke+.35*crease+.24*rim-.142*smoothstep(-.13,.13,s)+fibres*(1.-smoothstep(.035,.21,width)));
        gl_FragColor=vec4(c,1.);
      }`,
  })
}
