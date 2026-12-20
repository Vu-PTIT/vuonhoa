import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, V } from './shapes'
import type { VisitorPalette } from './visitors'

const { sin, cos, PI, exp, abs } = Math
type Point = [number, number, number]
const color = (s: string) => new T.Color(s)
const TAU = 2 * PI

// Paint in local coordinates and bake the small embellishments into one mesh
// per pivot. The same folds and highlights follow the pose during a bow.
export function tailor(
  body: T.Group,
  pal: VisitorPalette,
  material: T.MeshStandardMaterial,
  geometries: T.BufferGeometry[],
) {
  const pieces = new Map<T.Group, T.BufferGeometry[]>()
  material.vertexColors = true
  material.side = T.DoubleSide
  // A narrow trailing vine embroidered in the lower band of each overskirt.
  // Texture gradients fade the stitches before they become subpixel noise.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 silk;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
   silk=uv;`,
      )
    shader.fragmentShader =
      'varying vec2 silk;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    vec2 p=vec2(silk.x*16.,(silk.y-4.29)*4.);
    float w=max(.009,fwidth(p.x)+fwidth(p.y));
    float line=abs(p.y-.078*sin(6.283*p.x));
    vec2 bud=vec2(fract(p.x)-.5,p.y-.127);
    float petals=length(bud)-.086-.023*cos(5.*atan(bud.y,bud.x+.0001));
    float ink=1.-smoothstep(.009,.009+w,min(line,abs(petals)));
    ink=max(ink,1.-smoothstep(.026,.026+w,length(bud)));
    float thread=sin(850.*silk.x+5.*sin(39.*silk.y))*sin(523.*silk.y);
    diffuseColor.rgb*=1.+.052*step(1.5,silk.y)*thread*(1.-smoothstep(.01,.07,w));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.72,.33),ink*.67*(1.-smoothstep(.06,.24,w)));
   `,
      )
  }
  const add = (
    parent: T.Group,
    g: T.BufferGeometry,
    base: string,
    paint?: (c: T.Color, v: T.Vector3, i: number) => void,
  ) => {
    const p = g.getAttribute('position'),
      c = color(base),
      tint = new T.Color(),
      v = V()
    const tones = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      tint.copy(c)
      paint?.(tint, v, i)
      tint.toArray(tones, i * 3)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    g.setAttribute('color', new T.BufferAttribute(tones, 3))
    g.computeVertexNormals()
    if (!pieces.has(parent)) pieces.set(parent, [])
    pieces.get(parent)!.push(g)
    return g
  }
  const oval = (
    p: T.Group,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
    detail = 14,
  ) => {
    add(p, new T.SphereGeometry(1, detail, Math.max(7, Math.round(detail * 0.67))), c, (t, v) => {
      t.multiplyScalar(0.86 + 0.19 * v.y)
    })
      .scale(w, h, d)
      .rotateZ(angle)
      .translate(x, y, z)
  }
  function stroke(
    p: T.Group,
    c: string,
    coords: Point[],
    r: number,
    end = 0.1,
    start = 0.35,
    lock = false,
  ) {
    const path = new T.CatmullRomCurve3(coords.map((a) => V(...a)))
    const steps = lock ? 19 : 10,
      sides = lock ? 12 : 6
    const tube = new T.TubeGeometry(path, steps, r, sides)
    const centers = path.getSpacedPoints(steps)
    add(p, tube, c, (t, v, i) => {
      const j = Math.floor(i / (sides + 1)),
        u = j / steps,
        a = ((i % (sides + 1)) / sides) * TAU
      const f = start * (1 - u) + end * u + (1 - (start + end) * 0.5) * sin(PI * u)
      v.sub(centers[j]).multiplyScalar(f)
      if (lock) v.z *= 0.75
      v.add(centers[j])
      t.multiplyScalar(
        lock
          ? 0.7 +
              0.43 * sin(PI * u) +
              0.21 * cos(5 * a + u) +
              0.13 * cos(3 * a - u) +
              0.64 * exp(-((u - 0.36) ** 2) * 115)
          : 0.82 + 0.23 * sin(u * PI),
      )
    })
  }
  function flower(p: T.Group, x: number, y: number, z: number, r: number, base: string) {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        d = i < 5 ? 0.51 : 0.27
      oval(
        p,
        i < 5 ? base : '#ffdbac',
        x + r * d * cos(a),
        y + r * d * sin(a),
        z + (i < 5 ? 0 : 0.16 * r),
        r * 0.52,
        r * 0.32,
        r * 0.19,
        a,
        10,
      )
    }
    oval(p, '#f5ae3c', x, y, z + 0.34 * r, r * 0.265, r * 0.265, 0.22 * r)
    for (let j = 0; j < 5; j++)
      oval(
        p,
        '#fff2ab',
        x + 0.17 * r * cos(1.257 * j),
        y + 0.17 * r * sin(1.257 * j),
        z + 0.52 * r,
        r * 0.063,
        r * 0.063,
        0.064 * r,
        0,
        7,
      )
  }
  // Each ring records height, width, depth and the forward offset of its centre.
  function cloth(
    p: T.Group,
    base: string,
    rings: [number, number, number, number][],
    fold: number,
    trim: string = '',
    sweep = TAU,
  ) {
    const rows = (rings.length - 1) * 5,
      cols = fold ? 96 : 48
    const g = new T.CylinderGeometry(1, 1, 1, cols, rows, true, PI - sweep / 2, sweep)
    const border = color(trim || base)
    if (fold) {
      const uv = g.attributes.uv
      for (let i = 0; i < uv.count; i++)
        uv.setY(i, uv.getY(i) + (p === cloakBack || (base === skirt && p === torso) ? 4 : 2))
    }
    add(p, g, base, (c, v, i) => {
      const a = ((i % (cols + 1)) / cols) * sweep + PI - sweep * 0.5,
        u = 1 - Math.floor(i / (cols + 1)) / rows
      const k = u * (rings.length - 1),
        j = Math.min(Math.floor(k), rings.length - 2)
      const value = (n: number) => T.MathUtils.lerp(rings[j][n], rings[j + 1][n], k - j)
      const b = a + 0.03 * sin(a * 4 + u * 2) + u * 0.09
      const crease = sin(12 * b) + 0.51 * sin(19 * b + 0.2) + 0.22 * sin(31 * b)
      const f = 1 + fold * (1 - 0.64 * u) * crease
      v.set(
        sin(a) * value(1) * f,
        value(0) + fold * 0.18 * (1 - u) * sin(5 * a),
        cos(a) * value(2) * f + value(3),
      )
      if (trim && (u < 0.064 || abs(u - 0.125) < 0.013)) c.lerp(border, 0.94)
      c.multiplyScalar(
        (0.91 + 0.145 * u + fold * (2.3 * crease + 1.25 * cos(24 * b))) *
          (0.97 + 0.035 * cos(i * 37.31)),
      )
    })
  }
  const {
    skin,
    hair,
    tunic,
    trim,
    cloak,
    skirt,
    boots,
    hatBand: band,
    hatColor: hat,
    hatKind: kind,
  } = pal
  const mature = !!pal.mustache || kind === 'wizard'
  const torso = group(body, 0, 0.62, 0)
  const cloakBack = group(torso, 0, 0.46, -0.079)
  const flare = pal.skirtFlare
  const leg = (s: number) => {
    const l = group(body, s * 0.085, 0.62, 0)
    cloth(
      l,
      skirt,
      [
        [-0.505, 0.047, 0.05, 0],
        [-0.345, 0.058, 0.064, 0],
        [-0.29, 0.054, 0.056, 0.012],
        [-0.15, 0.077, 0.081, 0],
        [0.02, 0.079, 0.08, 0],
      ],
      0.028,
    )
    cloth(
      l,
      boots,
      [
        [-0.585, 0.056, 0.07, 0.013],
        [-0.525, 0.051, 0.055, 0],
        [-0.41, 0.062, 0.062, 0],
        [-0.386, 0.066, 0.065, 0],
      ],
      0.02,
      trim,
    )
    oval(l, boots, 0, -0.568, 0.03, 0.061, 0.048, 0.106)
    oval(l, '#362332', 0, -0.601, 0.029, 0.062, 0.018, 0.109)
    for (let i = 0; i < 3; i++)
      stroke(
        l,
        band,
        [
          [-0.039, -0.44 - i * 0.032, 0.044],
          [0, -0.452 - i * 0.032, 0.058],
          [0.039, -0.459 - i * 0.032, 0.042],
        ],
        0.006,
        0.8,
        0.8,
      )
    return l
  }
  const leftLeg = leg(-1),
    rightLeg = leg(1)
  if (flare > 0.8) {
    cloth(
      torso,
      skirt,
      [
        [-0.416, 0.269 * flare, 0.248, 0],
        [-0.399, 0.276 * flare, 0.255, 0],
        [-0.32, 0.249 * flare, 0.23, 0],
        [-0.17, 0.215 * flare, 0.183, 0],
        [-0.058, 0.184, 0.153, 0],
        [0.084, 0.132, 0.117, 0],
      ],
      0.065,
      trim,
    )
  } else {
    cloth(
      torso,
      cloak,
      [
        [-0.118, 0.192, 0.155, 0],
        [-0.056, 0.177, 0.149, 0],
        [0.065, 0.146, 0.126, 0],
      ],
      0.037,
      trim,
    )
  }
  cloth(
    torso,
    tunic,
    [
      [0.002, 0.146, 0.13, 0],
      [0.115, 0.14, 0.11, 0],
      [0.226, 0.165, 0.135, 0],
      [0.325, 0.182, 0.14, 0],
      [0.45, 0.199, 0.124, 0],
      [0.517, 0.078, 0.084, 0],
    ],
    0.032,
  )
  cloth(
    torso,
    band,
    [
      [0.025, 0.16, 0.142, 0],
      [0.049, 0.158, 0.14, 0],
      [0.099, 0.153, 0.127, 0],
    ],
    0.014,
    trim,
  )
  oval(torso, trim, 0, 0.065, 0.14, 0.044, 0.034, 0.013)
  oval(torso, cloak, 0, 0.065, 0.151, 0.029, 0.022, 0.009)

  cloth(
    cloakBack,
    cloak,
    [
      [-0.74, 0.262, 0.18, -0.021],
      [-0.639, 0.241, 0.175, -0.024],
      [-0.376, 0.212, 0.155, -0.014],
      [-0.19, 0.211, 0.143, 0],
      [0, 0.17, 0.072, 0],
    ],
    0.057,
    trim,
    2.72,
  )
  cloth(
    torso,
    cloak,
    [
      [0.278, 0.238, 0.188, 0],
      [0.331, 0.23, 0.181, 0],
      [0.415, 0.22, 0.154, 0],
      [0.466, 0.197, 0.124, 0],
      [0.514, 0.112, 0.098, 0],
      [0.539, 0.075, 0.079, 0],
    ],
    0.042,
    trim,
  )
  cloth(
    torso,
    kind === 'scarf' ? hat : tunic,
    [
      [0.465, 0.208, 0.151, 0.001],
      [0.485, 0.185, 0.143, 0.002],
      [0.516, 0.14, 0.119, 0.001],
      [0.545, 0.088, 0.09, 0],
      [0.552, 0.052, 0.057, 0],
    ],
    0.034,
    trim,
  )
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.208
    oval(
      torso,
      trim,
      0.18 * sin(a),
      0.483,
      0.15 * cos(a) + 0.005,
      0.003,
      0.007,
      0.004,
      -0.38 * a,
      8,
    )
  }
  if (kind === 'scarf') {
    for (let j = 0; j < 2; j++)
      stroke(
        torso,
        hat,
        [
          [0.116, 0.514, 0.073],
          [0.111, 0.437, 0.143],
          [0.137, 0.338, 0.172],
          [0.158 - 0.061 * j, 0.213 - 0.042 * j, 0.146],
        ],
        0.031,
        0.81,
        0.9,
        true,
      )
  }
  for (const s of [-1, 1]) {
    stroke(
      torso,
      trim,
      [
        [0.161 * s, 0.448, 0.095],
        [0.131 * s, 0.39, 0.148],
        [0.076 * s, 0.35, 0.176],
        [0, 0.34, 0.19],
      ],
      0.0031,
      0.91,
      0.73,
    )
    stroke(
      torso,
      trim,
      [
        [0.053 * s, 0.46, 0.124],
        [0.084 * s, 0.41, 0.158],
        [0.088 * s, 0.397, 0.163],
        [0.018 * s, 0.423, 0.165],
      ],
      0.0022,
      0.8,
      0.75,
    )
    for (let j = 0; j < 6; j++) {
      const a = 0.11 + j * 0.173,
        x = s * 0.234 * sin(a),
        z = 0.19 * cos(a)
      oval(
        torso,
        j % 2 ? trim : tunic,
        x,
        0.317 + 0.009 * sin(j * 2),
        z,
        0.005,
        0.012,
        0.006,
        s * (j % 2 ? 0.61 : -0.64),
        9,
      )
    }
    for (let i = 0; i < 3; i++)
      oval(
        torso,
        '#ffe6a4',
        s * (0.048 + 0.023 * i),
        0.409 - 0.012 * i,
        0.17 - 0.006 * i,
        0.007,
        0.007,
        0.007,
      )
    stroke(
      torso,
      band,
      [
        [s * 0.018, 0.42, 0.17],
        [s * 0.03, 0.371, 0.194],
        [s * 0.06, 0.31, 0.202],
      ],
      0.009,
      0.74,
      0.8,
    )
  }
  flower(torso, 0, 0.433, 0.173, 0.043, kind === 'straw' ? '#ffb37c' : '#fff2dd')
  for (let i = 0; i < 3; i++)
    oval(torso, trim, 0, 0.245 - i * 0.054, 0.145 - i * 0.009, 0.009, 0.009, 0.008)
  function arm(s: number) {
    const p = group(torso, 0.201 * s, 0.439, 0)
    cloth(
      p,
      tunic,
      [
        [-0.382, 0.046, 0.047, 0.041],
        [-0.338, 0.055, 0.054, 0.034],
        [-0.3, 0.067, 0.065, 0.025],
        [-0.238, 0.064, 0.061, 0.011],
        [-0.208, 0.056, 0.055, 0.003],
        [-0.127, 0.061, 0.063, 0],
        [-0.066, 0.074, 0.071, 0],
        [-0.006, 0.061, 0.063, 0],
        [0.03, 0.039, 0.04, 0],
        [0.046, 0.001, 0.001, 0],
      ],
      0.051,
    )
    cloth(
      p,
      cloak,
      [
        [-0.39, 0.05, 0.05, 0.043],
        [-0.373, 0.053, 0.056, 0.04],
        [-0.331, 0.061, 0.06, 0.033],
      ],
      0.018,
      trim,
    )
    cloth(
      p,
      cloak,
      [
        [-0.055, 0.076, 0.079, 0],
        [-0.042, 0.079, 0.08, 0],
        [0.004, 0.071, 0.073, 0],
        [0.036, 0.048, 0.05, 0],
        [0.049, 0.001, 0.001, 0],
      ],
      0.023,
      trim,
    )
    oval(p, skin, 0, -0.42, 0.046, 0.037, 0.05, 0.04)
    for (let i = 0; i < 4; i++)
      oval(
        p,
        skin,
        -s * 0.006,
        -0.453 + 0.005 * abs(i - 2),
        0.018 + i * 0.018,
        0.021,
        0.033,
        0.012,
        0.09 * s,
        10,
      )
    oval(p, skin, -s * 0.023, -0.419, 0.08, 0.017, 0.034, 0.017, -0.34 * s)
    return p
  }
  const leftArm = arm(-1),
    rightArm = arm(1)
  const head = group(torso, 0, 0.54, 0)
  cloth(
    head,
    skin,
    [
      [-0.018, 0.054, 0.05, 0],
      [0.04, 0.046, 0.045, 0],
      [0.113, 0.067, 0.06, 0],
    ],
    0,
  )
  const rouge = color('#de7468'),
    shade = color('#ab5e54')
  add(head, new T.SphereGeometry(1, 80, 56), skin, (c, v) => {
    const { x, y, z } = v
    const cheek = exp(-24 * (abs(x) - 0.485) ** 2 - 48 * (y + 0.21) ** 2)
    const nose = exp(-175 * x * x - 98 * (y + 0.205) ** 2)
    const socket = exp(-43 * (abs(x) - 0.363) ** 2 - 81 * (y - 0.04) ** 2)
    if (z > 0) c.lerp(rouge, 0.49 * cheek + 0.32 * nose).lerp(shade, socket * 0.27)
    c.multiplyScalar(0.98 - 0.22 * Math.max(0, y) - 0.07 * x * x)
    v.set(
      0.14 * x * (1 + 0.2 * Math.min(0, y) + 0.034 * cheek),
      0.18 + 0.164 * y,
      0.136 * z +
        (z > 0
          ? 0.018 * nose +
            0.006 * cheek +
            0.009 * exp(-92 * x * x - 7 * y * y) -
            0.004 * socket +
            0.026 * Math.max(0, -y)
          : 0),
    )
  })
  const eyes: T.Group[] = []
  const iris = kind === 'hairpin' ? '#476765' : kind === 'wizard' ? '#465274' : '#794027'
  const ink = '#321c29'
  const masculine = pal.mustache || kind === 'scarf'
  for (const s of [-1, 1]) {
    oval(head, skin, s * 0.134, 0.164, 0, 0.022, 0.036, 0.025)
    oval(head, '#d58b75', s * 0.14, 0.163, 0.014, 0.013, 0.022, 0.013)
    oval(head, trim, s * 0.145, 0.134, 0.022, 0.008, 0.012, 0.008)
    if (!pal.mustache && kind !== 'scarf')
      oval(head, '#fff0c9', s * 0.146, 0.116, 0.02, 0.006, 0.013, 0.006)
    const eye = group(head, s * 0.052, 0.171, 0.127)
    eyes.push(eye)
    eye.rotation.y = s * 0.35
    eye.scale.y = masculine ? 0.71 : mature ? 0.86 : 1
    eye.scale.x = kind === 'scarf' ? 0.92 : 1
    oval(eye, '#fff4de', 0, 0, 0, 0.031, 0.021, 0.008, 0.075 * s, 28)
    oval(eye, ink, 0, 0.001, 0.006, 0.019, 0.022, 0.005, 0, 24)
    oval(eye, iris, 0, -0.001, 0.009, 0.016, 0.018, 0.004, 0, 24)
    oval(eye, '#cb9659', 0, -0.011, 0.011, 0.013, 0.007, 0.003)
    oval(eye, '#211925', 0, 0.004, 0.012, 0.0115, 0.015, 0.004)
    oval(eye, '#fff9e4', -0.006, 0.011, 0.016, 0.0057, 0.0053, 0.003)
    oval(eye, '#fff4ce', 0.007, -0.009, 0.015, 0.0024, 0.0024, 0.002)
    stroke(
      eye,
      ink,
      [
        [-s * 0.032, -0.003, 0.003],
        [-s * 0.016, 0.017, 0.009],
        [s * 0.007, 0.022, 0.009],
        [s * 0.026, 0.014, 0.007],
        [s * 0.039, 0.015, 0.004],
      ],
      0.0036,
      0.06,
      0.08,
    )
    stroke(
      eye,
      '#7c3d37',
      [
        [-s * 0.021, -0.015, 0.005],
        [s * 0.007, -0.02, 0.006],
        [s * 0.03, -0.005, 0.003],
      ],
      0.0015,
    )
    stroke(
      head,
      kind === 'wizard' ? '#958078' : hair,
      [
        [s * 0.022, 0.208, 0.137],
        [s * 0.048, masculine ? 0.216 : 0.218, 0.13],
        [s * 0.072, 0.22, 0.116],
        [s * 0.092, 0.212, 0.099],
      ],
      masculine ? 0.0055 : 0.0039,
      0.12,
      0.62,
    )
    if (!mature && kind !== 'scarf')
      for (let i = 0; i < 3; i++)
        oval(
          head,
          '#c17f6b',
          s * (0.055 + i * 0.01),
          0.141 - 0.004 * (i % 2),
          0.136 - 0.004 * i,
          0.0015,
          0.0014,
          0.0014,
          0,
          7,
        )
  }
  stroke(
    head,
    '#a85851',
    [
      [-0.03, 0.11, 0.129],
      [-0.014, 0.105, 0.133],
      [0, 0.104, 0.134],
      [0.014, 0.105, 0.133],
      [0.03, 0.11, 0.129],
    ],
    0.0025,
  )
  oval(head, '#ed9884', 0, 0.1, 0.132, 0.016, 0.0035, 0.003)
  if (mature) {
    for (const side of [-1, 1]) {
      stroke(
        head,
        '#bf8974',
        [
          [0.072 * side, 0.145, 0.128],
          [0.082 * side, 0.147, 0.12],
          [0.095 * side, 0.155, 0.104],
        ],
        0.0012,
      )
      stroke(
        head,
        '#bb8578',
        [
          [0.074 * side, 0.157, 0.124],
          [0.088 * side, 0.159, 0.115],
          [0.099 * side, 0.157, 0.099],
        ],
        0.0011,
      )
    }
  }
  if (pal.mustache || kind === 'hairpin') {
    const bronze = pal.mustache ? '#694229' : '#b3844d'
    for (const s of [-1, 1]) {
      const frame = add(head, new T.TorusGeometry(0.041, 0.0022, 6, 48), bronze)
      frame
        .scale(1, 0.89, 1)
        .rotateY(0.22 * s)
        .translate(0.054 * s, 0.168, 0.153)
      stroke(
        head,
        bronze,
        [
          [s * 0.094, 0.173, 0.144],
          [s * 0.124, 0.182, 0.102],
          [s * 0.144, 0.179, 0.024],
        ],
        0.0024,
        0.8,
        0.8,
      )
      oval(head, trim, s * 0.095, 0.173, 0.144, 0.0034, 0.0034, 0.0034)
    }
    stroke(
      head,
      bronze,
      [
        [-0.014, 0.17, 0.161],
        [0, 0.177, 0.163],
        [0.014, 0.17, 0.161],
      ],
      0.0025,
      0.82,
      0.82,
    )
  }
  if (pal.mustache)
    for (const s of [-1, 1])
      stroke(
        head,
        hair,
        [
          [0, 0.122, 0.139],
          [0.019 * s, 0.119, 0.14],
          [0.039 * s, 0.109, 0.128],
          [0.061 * s, 0.112, 0.113],
        ],
        0.011,
        0.07,
        0.72,
        true,
      )

  // Fringe follows the forehead. Longer locks sit behind the moving shoulders.
  const long = ['long', 'silver', 'braids'].includes(pal.hairKind)
  const sun = kind === 'straw',
    mage = kind === 'wizard'
  oval(head, hair, 0, 0.224, -0.048, 0.158, 0.157, 0.146, 0, 40)
  oval(head, hair, 0, 0.27, 0.008, 0.151, 0.113, 0.13, 0, 38)
  if (long) oval(head, hair, 0, 0.108, -0.092, 0.161, 0.218, 0.093, 0, 34)
  if (sun) oval(head, hair, 0, 0.169, -0.153, 0.118, 0.11, 0.097, 0, 28)
  for (let i = 0; i < 15; i++) {
    const a = (i - 7) * 0.184,
      x = sin(a),
      z = cos(a)
    const edge =
      (kind === 'scarf' ? 0.229 : kind === 'hairpin' ? 0.278 : 0.253) -
      0.055 * abs(x) +
      0.018 * sin(i * 2.3 + flare * 16) +
      0.013 * sin(i)
    const side = i < 6 ? -1 : 1
    stroke(
      head,
      hair,
      [
        [0.012 * x - 0.026, 0.356, 0.033],
        [0.069 * x - 0.019, 0.326, 0.115],
        [0.125 * x, 0.276, 0.144 * z + 0.012],
        [0.152 * x + 0.012 * side, edge, 0.147 * z + 0.018],
      ],
      0.026 + 0.004 * cos(i),
      0.025,
      0.36,
      true,
    )
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const x = s * (0.119 + 0.009 * j)
      stroke(
        head,
        hair,
        [
          [s * 0.101, 0.315, 0.078 - j * 0.022],
          [x, 0.259, 0.105 - j * 0.026],
          [x + s * 0.017, 0.183, 0.078 - j * 0.024],
          [x + s * 0.009, (long ? 0.045 : 0.119) + 0.018 * sin(j * 3), 0.061 - j * 0.031],
        ],
        0.022,
        0.04,
        0.86,
        true,
      )
    }
    if (long)
      for (let j = 0; j < 6; j++) {
        const x = s * (0.077 + j * 0.016)
        stroke(
          head,
          hair,
          [
            [x, 0.26, -0.098],
            [x, 0.12, -0.133],
            [x + 0.028 * s, 0.015, -0.138],
            [x + 0.039 * s, -0.19 + 0.068 * sin(j * 4), -0.187],
          ],
          0.036,
          0.07,
          0.53,
          true,
        )
      }
    if (pal.hairKind === 'braids') {
      for (let j = 0; j < 9; j++)
        oval(
          head,
          hair,
          s * (0.145 + 0.014 * sin(j * PI + 0.9)),
          0.126 - 0.032 * j,
          0.002 + 0.017 * j,
          0.032 - j * 0.0015,
          0.043,
          0.031,
          0.64 * s * (j % 2 ? -1 : 1),
        )
      flower(head, s * 0.156, -0.125, 0.17, 0.023, '#ffa487')
    }
  }
  // Compress the hair under the fitted hat rather than letting curls cross its ribbon.
  if (sun || mage || kind === 'cap') {
    for (const piece of pieces.get(head)!) {
      const p = piece.attributes.position
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i),
          z = p.getZ(i),
          x = p.getX(i)
        if (y <= 0.194) continue
        const f = T.MathUtils.smoothstep(y, 0.194, 0.303)
        const scale = 1 - 0.19 * f
        p.setXYZ(i, x * scale, y - 0.006 * f, (z + 0.014) * scale - 0.014)
      }
      piece.computeVertexNormals()
    }
  }
  if (sun || mage) {
    const cap = group(head, 0, 0.297, -0.017)
    cap.rotation.x = mage ? -0.11 : -0.052
    const radius = mage ? 0.318 : 0.296
    add(cap, new T.CylinderGeometry(1, 1, 1, 96, 26, true), hat, (c, v, i) => {
      const a = ((i % 97) / 96) * TAU,
        k = Math.floor(i / 97) / 26,
        r = 0.104 + (radius - 0.104) * k
      v.set(
        sin(a) * r,
        -0.041 * k * k + 0.016 * k * sin(3 * a + 0.4) + 0.012 * k * cos(a),
        cos(a) * r,
      )
      c.multiplyScalar(0.81 + 0.17 * k + 0.08 * cos(a * 76 + k * 3) + 0.09 * cos(PI * k * 26))
    })
    const rim: Point[] = []
    for (let j = 0; j <= 64; j++) {
      const a = (j / 64) * TAU
      rim.push([
        sin(a) * radius,
        -0.041 + 0.016 * sin(3 * a + 0.4) + 0.012 * cos(a),
        cos(a) * radius,
      ])
    }
    for (let j = 0; j < 64; j += 8) stroke(cap, band, rim.slice(j, j + 9), 0.004, 0.97, 0.97)
    if (sun)
      cloth(
        cap,
        hat,
        [
          [-0.014, 0.163, 0.166, 0],
          [0.066, 0.153, 0.155, 0],
          [0.101, 0.132, 0.139, 0],
          [0.113, 0.086, 0.093, 0],
          [0.116, 0.001, 0.001, 0],
        ],
        0.008,
      )
    else
      cloth(
        cap,
        hat,
        [
          [-0.015, 0.169, 0.169, 0],
          [0.103, 0.147, 0.14, -0.015],
          [0.219, 0.102, 0.098, -0.044],
          [0.303, 0.053, 0.053, -0.112],
          [0.361, 0.003, 0.003, -0.218],
        ],
        0.054,
      )
    cloth(
      cap,
      band,
      [
        [-0.005, 0.18, 0.18, 0],
        [0.017, 0.178, 0.177, 0],
        [0.047, 0.174, 0.173, -0.004],
      ],
      0.009,
      trim,
    )
    for (let j = 0; j < 5; j++)
      oval(
        cap,
        '#63816b',
        0.117 + 0.045 * cos(j * 1.3),
        0.03 + 0.034 * sin(j * 1.3),
        0.134,
        0.04,
        0.012,
        0.009,
        j * 1.3,
      )
    flower(cap, 0.12, 0.03, 0.151, 0.046, sun ? '#de5746' : '#f4cd74')
    flower(cap, 0.067, 0.032, 0.162, 0.025, '#ffeddc')
  } else if (kind === 'cap') {
    oval(head, hat, 0, 0.317, -0.017, 0.19, 0.109, 0.192, -0.114, 36)
    cloth(
      head,
      band,
      [
        [0.261, 0.176, 0.189, -0.009],
        [0.292, 0.19, 0.198, -0.011],
      ],
      0.018,
      trim,
    )
    oval(head, hat, 0, 0.264, 0.142, 0.158, 0.016, 0.112, 0, 32)
    oval(head, trim, 0, 0.401, -0.02, 0.014, 0.009, 0.014)
  } else if (kind === 'hood') {
    oval(head, hat, 0, 0.246, -0.079, 0.19, 0.171, 0.151, 0, 40)
    stroke(
      head,
      hat,
      [
        [-0.156, 0.064, -0.032],
        [-0.18, 0.225, 0.018],
        [-0.139, 0.342, 0.067],
        [0, 0.394, 0.093],
        [0.139, 0.342, 0.067],
        [0.18, 0.225, 0.018],
        [0.156, 0.064, -0.032],
      ],
      0.036,
      0.7,
      0.7,
      true,
    )
    flower(head, 0.163, 0.263, 0.116, 0.038, '#efbd68')
  } else if (kind === 'hairpin') {
    stroke(
      head,
      trim,
      [
        [0.116, 0.24, 0.103],
        [0.148, 0.289, 0.094],
        [0.189, 0.351, 0.044],
      ],
      0.004,
      0.7,
      0.7,
    )
    flower(head, 0.137, 0.262, 0.119, 0.045, '#e9908a')
    for (let j = 0; j < 7; j++)
      oval(head, trim, 0.168, 0.259 - 0.017 * j, 0.085, 0.004, 0.009, 0.004)
  } else {
    for (let j = 0; j < 8; j++)
      stroke(
        head,
        hair,
        [
          [0.05, 0.293, 0.1],
          [0.045, 0.367, 0.083],
          [0.019 * j - 0.104, 0.373 + 0.018 * sin(j * 2), 0.05],
          [0.025 * j - 0.12, 0.403 + 0.025 * sin(4 * j), 0.009],
        ],
        0.019,
        0.02,
        0.8,
        true,
      )
  }
  for (const [pivot, parts] of pieces) {
    const merged = mergeGeometries(parts)
    geometries.push(merged)
    const mesh = new T.Mesh(merged, material)
    mesh.receiveShadow = true
    pivot.add(mesh)
    for (const part of parts) part.dispose()
  }
  const blink = (time: number) => {
    const cycle = (time + flare * 7.31) % 4.61
    const amount = Math.max(0, 1 - abs(cycle - 0.14) / 0.12)
    for (const eye of eyes)
      eye.scale.y = (masculine ? 0.71 : mature ? 0.86 : 1) * (1 - 0.95 * amount ** 2)
  }
  return { leftLeg, rightLeg, torso, head, cloakBack, leftArm, rightArm, blink }
}
