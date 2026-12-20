import * as T from 'three'
const { sin, abs, cos, exp } = Math
const smooth = T.MathUtils.smoothstep
// Surface coordinates stay attached to each joint. Soften the coat grain as
// the animal recedes to keep the tips of the feathers stable under motion.
export function coatMaterial() {
  const mat = new T.MeshStandardMaterial({ roughness: 0.91 })
  mat.onBeforeCompile = (shader) => {
    const inputs = 'varying vec3 coatPoint; varying vec3 tint;\n'
    shader.vertexShader =
      inputs +
      'attribute vec3 markings;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      coatPoint=position; tint=markings;`,
      )
    shader.fragmentShader =
      inputs +
      `
    float coatNoise(vec2 uv){
      vec2 a=floor(uv), t=fract(uv);
      t=t*t*(3.-2.*t);
      vec4 q=dot(a,vec2(.1031,.11369))+vec4(0.,.1031,.11369,.21679);
      q=fract(q);q*=q+33.33;q=fract(q*(q+q));
      return mix(mix(q.x,q.y,t.x),mix(q.z,q.w,t.x),t.y)-.5;
    }
   ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
     vec3 q=coatPoint;
     vec2 flow=vec2(q.x+.35*q.z,q.y-.28*q.z);
     flow.x+=.095*sin(4.*flow.y+q.x*2.)+.047*sin(q.z*9.+q.y*2.);
     float width=max(fwidth(flow.x),fwidth(flow.y));
     float fine=1.-smoothstep(.006,.036,width);
     float tuft=coatNoise(flow*vec2(21.,10.));
     float hairs=coatNoise(flow*vec2(133.,27.)+tuft*1.3);
     float fleck=coatNoise(flow*vec2(63.,19.)-tuft);
     float grain=tint.z*(.186*tuft+.19*fleck+.23*hairs)*fine;
     vec3 cream=vec3(.99,.84,.65);
     diffuseColor.rgb=mix(diffuseColor.rgb,cream,clamp(tint.y+grain*tint.y*(1.-tint.y),0.,1.))*(tint.x+grain);
   `,
      )
  }
  return mat
}

export function formGeometry(form: string) {
  const face = form.endsWith('Face'),
    body = form.endsWith('Body')
  const cat = form.startsWith('cat'),
    dog = form.startsWith('dog'),
    bird = form.startsWith('bird')
  const tiny = form === 'detail'
  const soft =
    face ||
    body ||
    [
      'ear',
      'plume',
      'flop',
      'catEar',
      'ruff',
      'tail',
      'paw',
      'chest',
      'foreleg',
      'thigh',
      'feather',
    ].includes(form)
  const rings = face
    ? 54
    : body
      ? 36
      : tiny
        ? 10
        : soft
          ? 22
          : form === 'eye' || form === 'iris'
            ? 32
            : 18
  const geo = new T.SphereGeometry(1, rings, Math.round(rings * 0.7))
  const p = geo.attributes.position
  const paint = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = abs(x)
    let X = x,
      Y = y,
      Z = z,
      value = 0.88 + 0.14 * y,
      white = 0
    const fleck = 0.023 * sin(32 * x + 8 * y + 9 * z) + 0.013 * cos(56 * y - 19 * x)
    if (face) {
      const cheek = exp(-12 * (y + 0.35) ** 2)
      X *=
        0.94 +
        0.113 * cheek -
        0.087 * y * y +
        (cat ? 0.055 * sin(34 * y) * cheek * smooth(a, 0.76, 0.99) : 0)
      Z *= 1 + 0.1 * cheek
      if (z > 0) {
        const blaze = 0.135 + 0.21 * smooth(-y, -0.2, 0.34) + fleck
        white =
          (1 - smooth(a, blaze - 0.09, blaze + 0.08)) *
          (1 - smooth(y, cat ? -0.24 : dog ? 0.28 : 0.06, cat ? 0.02 : dog ? 0.8 : 0.68))
        white = Math.max(white, 1 - smooth(y + 0.44 * a + fleck, -0.57, -0.26))
        value -= 0.36 * exp(-48 * (a - 0.44) ** 2 - 58 * (y - 0.05) ** 2)
      }
      if (cat) {
        const stripe = abs(sin((x * 1.3 - 0.088 * sin(3 * x) * y) * 10.4))
        value *=
          1 -
          0.69 *
            (1 - smooth(stripe, 0.12, 0.65)) *
            smooth(y + fleck - 0.4 * a, 0.2, 0.6) *
            (1 - smooth(a, 0.31, 0.57))
        value *=
          1 - 0.7 * smooth(a, 0.54, 0.83) * (1 - smooth(abs(sin(15 * y + 2 * z)), 0.14, 0.81))
      }
      if (dog) value *= 1 - 0.49 * smooth(a + fleck, 0.45, 0.77) * smooth(y, -0.3, 0.06)
      if (bird) {
        white = Math.max(
          1 - smooth(y + fleck, -0.44, -0.18),
          smooth(a, 0.47, 0.79) * (1 - smooth(abs(y + 0.23), 0.1, 0.24)),
        )
        value *= 1 - 0.72 * smooth(a, 0.29, 0.7) * (1 - smooth(abs(y - 0.1), 0.08, 0.26))
      }
      value += 0.028 * sin(59 * x + 6 * y + 11 * z)
    } else if (body) {
      X *= 0.93 + 0.105 * cos(4 * z) - 0.07 * z
      Y *= 0.96 + 0.08 * cos(4 * z) - 0.06 * z
      white = 1 - smooth(y - 0.52 * z + fleck, -0.65, -0.26)
      if (cat)
        value *=
          1 - 0.63 * smooth(y, -0.24, 0.46) * (1 - smooth(abs(sin(12 * z + 2 * y)), 0.1, 0.72))
      if (dog) value *= 1 - 0.46 * smooth(y + 0.32 * sin(6 * z) + fleck, 0.23, 0.64)
      if (bird) value *= 1 - 0.51 * smooth(y, 0.09, 0.87)
    } else if (form === 'catEar') {
      X *= 0.72 - 0.39 * y
      Z *= 0.8 - 0.28 * y
      Z -= 0.21 * smooth(z, 0.05, 0.62) * (1 - y * y) * (1 - x * x)
      value -= 0.34 * smooth(y, 0.4, 0.9)
    } else if (form === 'ear' || form === 'flop') {
      const q = form === 'ear' ? 0.19 : -0.39
      X *= 0.94 + y * q
      Z *= 0.8
      Z += y * y * 0.42
      value += 0.17 * cos(7 * x) - 0.15 * y * y
    } else if (form === 'tail') {
      X *= 1 - 0.27 * y
      Z = z * (1 - 0.27 * y) + 1.42 * (y * y - 0.56) + 0.34 * y
      value *= 0.65 + 0.32 * sin(y * 16)
      white = smooth(y, 0.69, 0.82)
    } else if (form === 'plume') {
      Z = z * (1 - 0.28 * y) + 0.62 * y * y
      white = smooth(y + fleck, 0.24, 0.46)
    } else if (form === 'feather') {
      Z *= 1 - 0.37 * a
      Y += 0.36 * x * x
      value += 0.19 * cos(29 * z + 5 * a) + 0.26 * exp(-70 * z * z)
    } else if (form === 'beak') {
      X *= 1 - 0.79 * y
      Z *= 1 - 0.73 * y
      Y = y
      Z += 0.31 * y * y
    } else if (form === 'paw') {
      Y -= 0.14 * exp(-160 * (a - 0.34) ** 2) * smooth(z, 0.25, 0.94)
    } else if (form === 'thigh' || form === 'foreleg') {
      // A continuous ankle and hock taper into the white sock at the paw.
      const rear = form === 'thigh'
      const knee = smooth(y, -0.6, 0.14)
      const expand = 1 / Math.sqrt(Math.max(0.14, 1 - y * y))
      const sock = (1 - knee) * expand
      X *= knee * (1 + 0.18 * y) + sock * (rear ? 0.49 : 0.735)
      Z = z * (knee * (1 + 0.23 * y) + sock * (rear ? 0.41 : 0.69)) + 0.075 * (1 - knee)
      white = 1 - smooth(y + fleck, -0.55, -0.285)
    } else if (form === 'nose') {
      X *= 1 + 0.32 * y
    } else if (form === 'iris') {
      value = 0.29 + 1.18 * smooth(-y, -0.26, 0.71) + 0.1 * sin(19 * Math.atan2(y, x))
    } else if (form === 'ruff') {
      X *= 0.67 - 0.45 * y
      Z = z * (0.74 - 0.42 * y) + 0.19 * y * y
    } else if (form === 'whisker') {
      Y -= 0.66 * x * x
      Z += 0.21 * x * x
    }
    p.setXYZ(i, X, Y, Z)
    paint.push(value, white, soft ? 1 : 0)
  }
  geo.setAttribute('markings', new T.Float32BufferAttribute(paint, 3))
  geo.computeVertexNormals()
  return geo
}
