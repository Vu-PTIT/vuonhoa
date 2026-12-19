import * as T from 'three'
import { group } from './shapes'

export type Kind = 'cat' | 'dog' | 'rabbit' | 'bird'
export type Action =
  | 'walk'
  | 'run'
  | 'hop'
  | 'fly'
  | 'sniff'
  | 'wash'
  | 'nap'
  | 'wag'
  | 'play'
  | 'graze'
  | 'listen'
  | 'peck'
  | 'preen'
  | 'look'
  | 'greet'

const cream = '#fff2d7',
  ink = '#2c2030',
  pink = '#f4928b'
const coats = {
  cat: [
    ['#e98939', '#97432b'],
    ['#666279', '#36344c'],
    ['#fff2de', '#b67548'],
  ],
  dog: [
    ['#df903d', '#7d412f'],
    ['#9c5a3f', '#452b2a'],
    ['#f4c16c', '#b46936'],
  ],
  rabbit: [
    ['#fff4ec', '#e0baa7'],
    ['#beb2b2', '#887880'],
    ['#e9b289', '#a46242'],
  ],
  bird: [
    ['#308ab1', '#224564'],
    ['#cf503b', '#73334b'],
    ['#5ba18a', '#285968'],
  ],
}
const { sin, cos, PI } = Math

// Only joints use the scene graph. Submit all fur and feather parts in two instanced draws.
export function animalModels(parent: T.Group) {
  const parts: { joint: T.Group; color: string; pointed: boolean }[] = []
  function shape(
    p: T.Group,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    pointed = false,
  ) {
    const joint = group(p, x, y, z)
    joint.scale.set(w, h, d)
    parts.push({ joint, color, pointed })
    return joint
  }

  function make(kind: Kind, variant: number) {
    const [fur, dark] = coats[kind][variant % 3]
    const dog = kind === 'dog',
      cat = kind === 'cat',
      bunny = kind === 'rabbit',
      bird = kind === 'bird'
    const root = new T.Group()
    const body = group(root)
    const head = group(body, 0, bird ? 0.12 : 0.18, bird ? 0.095 : 0.245)
    const tail = group(body, 0, 0.04, bird ? -0.12 : -0.24)
    const legs: T.Group[] = [],
      ears: T.Group[] = [],
      wings: T.Group[] = [],
      eyes: T.Group[] = []
    const size = dog ? 1.3 : bunny ? 0.89 : cat ? 1.02 : 1.12
    root.scale.setScalar(size * (1 + (variant % 3) * 0.03))
    root.name = kind
    const height = bird ? 0.185 : 0.29

    if (bird) {
      shape(body, fur, 0, 0, 0, 0.126, 0.138, 0.19)
      shape(body, '#ffce77', 0, -0.022, 0.055, 0.115, 0.118, 0.146)
      shape(head, fur, 0, 0, 0, 0.119, 0.113, 0.115)
      shape(head, '#efa02f', 0, -0.017, 0.136, 0.042, 0.082, 0.036, true).rotation.x = PI / 2
      for (const s of [-1, 1]) {
        shape(head, cream, s * 0.072, -0.032, 0.072, 0.04, 0.024, 0.035)
        shape(body, '#be6a2f', s * 0.048, -0.145, 0, 0.012, 0.049, 0.012)
        shape(body, '#e39944', s * 0.048, -0.18, 0.018, 0.024, 0.009, 0.043)
        shape(tail, dark, s * 0.032, 0.012, -0.065, 0.038, 0.023, 0.142).rotation.x = 0.19
        const wing = group(body, s * 0.095, 0.038, 0)
        wings.push(wing)
        shape(wing, dark, s * 0.133, 0, 0, 0.17, 0.033, 0.102)
        shape(wing, fur, s * 0.099, 0.021, 0.02, 0.119, 0.028, 0.09)
        for (let i = 0; i < 4; i++)
          shape(
            wing,
            i === 2 ? cream : dark,
            s * (0.28 - i * 0.035),
            0.002,
            0.05 - i * 0.043,
            0.105,
            0.019,
            0.028,
          ).rotation.y = s * 0.18
      }
    } else {
      shape(body, fur, 0, 0, 0, 0.17, 0.18, 0.32)
      shape(body, cream, 0, -0.015, 0.18, 0.146, 0.165, 0.144)
      shape(head, fur, 0, 0, 0, 0.2, 0.18, 0.174)
      if (!bunny) {
        shape(body, dog ? '#297c76' : '#b03635', 0, 0.076, 0.215, 0.165, 0.051, 0.137).rotation.x = -0.23
        shape(body, '#ffc653', 0, 0.035, 0.351, 0.035, 0.037, 0.014)
      }
      for (const s of [-1, 1]) {
        const ear = group(head, s * 0.123, 0.112, 0)
        ears.push(ear)
        if (bunny) {
          shape(ear, fur, 0, 0.137, 0, 0.058, 0.188, 0.052)
          shape(ear, pink, 0, 0.148, 0.03, 0.034, 0.138, 0.025)
        } else if (cat) {
          shape(ear, fur, 0, 0.055, 0, 0.083, 0.112, 0.069, true)
          shape(ear, pink, 0, 0.057, 0.03, 0.052, 0.078, 0.044, true)
          for (let i = 0; i < 3; i++) {
            shape(head, cream, s * 0.16, -0.055 + i * 0.023, 0.145, 0.103, 0.004, 0.004).rotation.z =
              s * (i - 1) * 0.19
            shape(head, dark, s * 0.17, 0.004 + i * 0.025, 0.046, 0.035, 0.01, 0.053)
          }
        } else {
          shape(ear, dark, s * 0.06, -0.077, -0.02, 0.072, 0.143, 0.092)
          shape(head, cream, s * 0.08, 0.072, 0.146, 0.037, 0.015, 0.017)
        }
        shape(head, cream, s * 0.038, -0.053, 0.151, 0.064, 0.051, dog ? 0.082 : 0.045)
        for (const front of [true, false]) {
          const leg = group(body, s * 0.098, -0.027, front ? 0.185 : -0.174)
          legs.push(leg)
          const wide = !front && bunny
          shape(leg, fur, 0, -0.077, 0, wide ? 0.098 : 0.054, wide ? 0.146 : 0.136, wide ? 0.131 : 0.061)
          shape(leg, cream, 0, -0.195, 0.022, 0.051, 0.064, 0.055)
          shape(leg, cream, 0, -0.229, 0.049, 0.062, 0.038, wide ? 0.133 : 0.078)
        }
      }
      shape(head, dog ? ink : pink, 0, -0.029, dog ? 0.224 : 0.195, 0.033, 0.021, 0.023)
      if (dog) shape(head, pink, 0, -0.11, 0.186, 0.038, 0.05, 0.018)
      if (cat) {
        for (const s of [-1, 0, 1])
          shape(head, dark, s * 0.048, 0.126, 0.105, 0.013, 0.05, 0.023).rotation.x = -0.66
        for (let i = 0; i < 6; i++)
          shape(
            tail,
            i === 5 ? cream : i % 2 ? dark : fur,
            0,
            i * 0.079,
            -0.07 - 0.125 * sin(i * 0.48),
            0.049,
            0.079,
            0.055,
          )
      } else if (bunny) shape(tail, cream, 0, 0.017, -0.086, 0.083, 0.089, 0.084)
      else {
        shape(tail, fur, 0, 0.079, -0.086, 0.068, 0.187, 0.065).rotation.x = -0.72
        shape(tail, cream, 0, 0.206, -0.194, 0.063, 0.09, 0.062).rotation.x = -0.72
      }
    }
    for (const s of [-1, 1]) {
      const eye = group(head, s * (bird ? 0.081 : 0.086), bird ? 0.017 : 0.01, bird ? 0.082 : 0.154)
      eyes.push(eye)
      const r = bird ? 0.02 : 0.025
      shape(eye, ink, 0, 0, 0, r, r * 1.19, r * 0.72)
      shape(eye, '#fffdf4', -r * 0.25, r * 0.4, r * 0.61, r * 0.31, r * 0.31, r * 0.24)
    }

    function pose(action: Action, t: number, stride: number, lift: number, weight: number) {
      const moving = ['walk', 'run', 'hop', 'fly'].includes(action)
      const blend = (name: Action) => (action === name ? weight : 0)
      const hop = blend('hop') * Math.abs(sin(stride))
      const nap = blend('nap'),
        bow = blend('play'),
        groom = blend('wash')
      const down = blend('sniff') + blend('graze') + blend('peck')
      const flight = blend('fly')
      const hello = blend('greet')
      body.position.y =
        height +
        lift +
        hop * 0.19 +
        0.008 * sin(t * 3) -
        nap * 0.117 -
        bow * 0.07 +
        (moving && !bird && !bunny ? 0.029 * Math.abs(cos(stride)) : 0)
      body.rotation.x = down * (bird ? 0.63 : 0.38) + bow * 0.43 - blend('listen') * 0.32 - hello * 0.15
      head.rotation.x =
        down * (0.65 + 0.35 * sin(t * 11)) +
        nap * 0.48 +
        groom * (0.41 + 0.19 * sin(t * 8)) -
        hello * 0.27
      head.rotation.y = (moving ? 0.08 : 0.48) * sin(t * 1.95) + blend('preen') * 1.92 + groom * 0.45
      head.rotation.z = (hello * 0.32 + blend('listen') * 0.23) * sin(4 * t)
      head.position.y = (bird ? 0.12 : 0.18) - down * (bird ? 0.052 : 0.13) - nap * 0.105 - groom * 0.09
      tail.rotation.z =
        sin(t * (dog ? 12 : 3)) * (dog ? 0.34 + blend('wag') * 0.74 + hello * 0.45 : 0.39)
      tail.rotation.x = cat ? -0.35 + sin(t * 2) * 0.22 - nap * 0.76 : 0.15 * sin(4 * t)
      eyes.forEach(
        (eye) => (eye.scale.y = 1 - 0.92 * Math.max(nap, Math.max(0, cos(t * 1.7) * 50 - 49))),
      )
      legs.forEach((leg, i) => {
        const sign = i === 0 || i === 3 ? 1 : -1
        leg.rotation.x =
          (moving ? (bunny ? (i % 2 ? 1 : -1) * hop * 0.74 : sign * sin(stride) * 0.62) : 0) -
          (i === 2 ? groom * 1.72 : 0) -
          (i % 2 ? 0 : bow * 1.19) +
          sign * nap * 0.98
        leg.scale.y = 1 - nap * 0.32
      })
      ears.forEach((ear, i) => {
        ear.rotation.z =
          (i ? 1 : -1) *
          (-(bunny ? 0.24 : 0.29) + 0.11 * sin(6 * t + i) + (dog ? sin(stride) * 0.26 : 0))
        ear.rotation.x = bunny ? -0.24 - hop * 0.78 + blend('listen') * 0.3 * sin(t * 6 + i) : 0
      })
      wings.forEach((wing, i) => {
        const s = i ? 1 : -1
        wing.rotation.order = 'YXZ'
        wing.rotation.y = s * 1.31 * (1 - flight)
        wing.rotation.z =
          s * (-0.25 * (1 - flight) + flight * sin(t * 21) * 0.98 + hello * 0.43 * sin(t * 15))
        wing.rotation.x = (1 - flight) * 1.15
      })
    }
    return { root, body, pose }
  }
  function batch() {
    const mat = new T.MeshStandardMaterial({ roughness: 0.8 })
    const batches = [false, true].map((pointed) => {
      const list = parts.filter((p) => p.pointed === pointed)
      const geo = pointed ? new T.ConeGeometry(1, 2, 10) : new T.SphereGeometry(1, 12, 9)
      const mesh = new T.InstancedMesh(geo, mat, list.length)
      mesh.name = pointed ? 'Animal ears and beaks' : 'Animals'
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.receiveShadow = true
      list.forEach(({ color }, i) => mesh.setColorAt(i, new T.Color(color)))
      parent.add(mesh)
      return { mesh, list }
    })
    return () => {
      for (const { mesh, list } of batches) {
        list.forEach(({ joint }, i) => mesh.setMatrixAt(i, joint.matrixWorld))
        mesh.instanceMatrix.needsUpdate = true
      }
    }
  }
  return { make, batch }
}
