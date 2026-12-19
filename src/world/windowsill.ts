import * as T from 'three'
import { group, obj, V, tube, orb } from './shapes'
import { wind } from '../flowers/plant'

// Model the coat markings on the curved surface, so they follow the breathing motion.
function coat(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  face = false,
) {
  const geo = new T.SphereGeometry(1, 64, 36),
    v = geo.attributes.position
  const colors: number[] = []
  for (let i = 0; i < v.count; i++) {
    const u = v.getX(i),
      t = v.getY(i),
      a = v.getZ(i)
    const fuzz = 0.042 * Math.sin(40 * u + 8 * t) + 0.027 * Math.cos(31 * t + 7 * a)
    const black = face
      ? t > 0.56 + 2.2 * u + fuzz && t > -0.16 + fuzz
      : Math.sin(u * 4 + t * 1.5) + t > 1.05 + fuzz
    const red = face ? t > 1.18 - 1.4 * u + fuzz : Math.sin(u * 6 + a * 2) + t > 0.39 + fuzz
    const c = new T.Color(black ? '#413b39' : red ? '#be6b33' : '#f0dcc0')
    c.multiplyScalar(0.91 + 0.14 * t + 0.069 * Math.sin(i * 58))
    colors.push(c.r, c.g, c.b)
    if (face) v.setXYZ(i, u * (1 - 0.14 * t), t, a + Math.max(0, a - 0.8) * 0.51)
    else v.setXYZ(i, u, t * (1 - 0.19 * u), a + 0.24 * u * u)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mesh = obj(
    parent,
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    x,
    y,
    z,
  )
  mesh.scale.set(w, h, d)
}
export function sleepingCat(scene: T.Scene) {
  // Curled peacefully on the curved south-west panoramic bay windowsill (theta = 207 deg, r = 4.30 around (0, 3.82))
  const g = group(scene, -1.952, 1.134, -0.011)
  g.rotation.y = 0.47
  const torso = group(g)
  coat(torso, -0.087, 0.139, -0.012, 0.411, 0.175, 0.215)
  tube(
    g,
    '#9d5839',
    [
      [-0.42, 0.126, 0.035],
      [-0.48, 0.081, 0.124],
      [-0.34, 0.057, 0.211],
      [-0.156, 0.046, 0.243],
      [-0.014, 0.049, 0.233],
    ],
    0.052,
  )
  orb(g, '#3e3837', -0.044, 0.049, 0.235, 0.091, 0.054, 0.056)
  const face = group(g, 0.17, 0.163, 0.101)
  face.rotation.set(0.14, -0.46, -0.26)
  coat(face, 0, 0, 0, 0.167, 0.139, 0.139, true)
  for (const sign of [-1, 1]) {
    const ear = group(face, 0.104 * sign, 0.089, -0.008)
    ear.rotation.z = -0.47 * sign
    const shape = new T.ConeGeometry(0.078, 0.167, 19)
    shape.scale(1, 1, 0.58)
    obj(ear, shape, sign > 0 ? '#b56a45' : '#3b3435', 0, 0.03)
    obj(ear, shape, '#cf8b7b', 0, 0.031, 0.019).scale.set(0.65, 0.77, 0.67)
    tube(
      face,
      '#302728',
      [
        [sign * 0.031, -0.013, 0.149],
        [sign * 0.065, -0.018, 0.138],
        [sign * 0.105, -0.002, 0.118],
      ],
      0.0045,
    )
    orb(face, '#f8e2c6', sign * 0.023, -0.053, 0.139, 0.039, 0.027, 0.025)
    for (let i = 0; i < 3; i++)
      tube(
        face,
        '#d7cec0',
        [
          [sign * 0.049, -0.048, 0.155],
          [sign * 0.11, -0.043 - i * 0.009, 0.178],
          [sign * 0.19, -0.038 - i * 0.022, 0.166],
        ],
        0.0011,
      )
    orb(g, '#e4ceb1', 0.15 + sign * 0.084, 0.042, 0.215, 0.106, 0.045, 0.071)
  }
  orb(face, '#8f5150', 0, -0.039, 0.17, 0.016, 0.009, 0.009)
  return torso
}
export function steam(p: T.Group) {
  const haze = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { time: wind },
    vertexShader: `uniform float time;varying vec2 coord;
 void main(){vec3 q=position;coord=uv; q.x+=.036*sin(q.y*13.-time*1.77)+.023*sin(q.y*20.-time*1.33);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
    fragmentShader: `varying vec2 coord;
 void main(){float f=sin(coord.x*3.14159)*sin(coord.y*3.14159);
 gl_FragColor=vec4(1.,.89,.69,.11*f*f);}`,
  })
  for (let j = 0; j < 2; j++) {
    const plume = new T.Mesh(new T.PlaneGeometry(0.089, 0.42, 4, 24), haze)
    plume.rotation.y = 1.13 * j
    plume.position.set(-0.019 + j * 0.034, 0.41 + 0.079 * j, 0)
    p.add(plume)
  }
}
