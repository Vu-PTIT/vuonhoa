import * as T from 'three'
import { group } from './shapes'
import { coatMaterial, formGeometry } from './pelts'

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

const cream = '#f5dfc2',
  ink = '#2c2030',
  pink = '#be6d65'
const coats = {
  cat: [
    ['#c97c3d', '#97432b'],
    ['#666279', '#36344c'],
    ['#fff2de', '#b67548'],
  ],
  dog: [
    ['#c6894e', '#7d412f'],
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
const { sin, cos, PI, pow } = Math

// Only joints use the scene graph. Submit all fur and feather parts in shared batches by sculpt.
export function animalModels(parent: T.Group) {
  const parts: { joint: T.Group; color: string; form: string }[] = []
  function shape(
    p: T.Group,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    form = Math.max(w, h, d) < 0.037 ? 'detail' : 'round',
  ) {
    const joint = group(p, x, y, z)
    joint.scale.set(w, h, d)
    parts.push({ joint, color, form })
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

    const snout = group(head, 0, -0.043, dog ? 0.182 : bunny ? 0.15 : 0.161)
    if (bird) {
      shape(body, fur, 0, 0, 0, 0.117, 0.135, 0.192, 'birdBody')
      shape(body, '#f4bb67', 0, -0.032, 0.061, 0.104, 0.108, 0.146, 'chest')
      shape(head, fur, 0, 0, 0, 0.116, 0.114, 0.118, 'birdFace')
      shape(head, '#79452d', 0, -0.021, 0.144, 0.031, 0.067, 0.017, 'beak').rotation.x = PI / 2
      shape(head, '#e2a441', 0, -0.011, 0.144, 0.036, 0.072, 0.022, 'beak').rotation.x = 1.47
      for (let j = -2; j <= 2; j++) {
        shape(
          head,
          j % 2 ? dark : fur,
          j * 0.015,
          0.091,
          -0.036,
          0.015,
          0.05,
          0.062,
          'ruff',
        ).rotation.x = -0.83
        shape(
          tail,
          j % 2 ? dark : fur,
          j * 0.03,
          0.012,
          -0.103,
          0.025,
          0.012,
          0.141 - Math.abs(j) * 0.012,
          'feather',
        ).rotation.set(0.18, -0.13 * j, 0)
      }
      for (const s of [-1, 1]) {
        shape(head, cream, s * 0.074, 0.045, 0.067, 0.025, 0.004, 0.006).rotation.y = s * 0.8
        shape(body, '#945533', s * 0.047, -0.144, 0.004, 0.008, 0.05, 0.008)
        for (let j = -1; j <= 1; j++)
          shape(
            body,
            '#b8743e',
            s * 0.047 + 0.011 * j,
            -0.179,
            0.023,
            0.006,
            0.005,
            0.035,
          ).rotation.y = j * 0.42
        const wing = group(body, s * 0.084, 0.04, 0.018)
        wings.push(wing)
        shape(wing, dark, s * 0.122, 0, 0, 0.159, 0.028, 0.087, 'feather')
        for (let row = 0; row < 3; row++) {
          for (let j = 0; j < 8; j++) {
            const reach = 0.234 - 0.074 * row - 0.009 * j
            const quill = shape(
              wing,
              row === 2 ? fur : row === 1 ? (j < 6 ? cream : fur) : j % 2 ? '#395169' : dark,
              s * reach,
              0.012 * row - 0.008,
              0.067 - 0.022 * j,
              0.149 - 0.036 * row - 0.003 * j,
              0.012,
              0.022,
              'feather',
            )
            quill.rotation.y = s * (0.036 * j + 0.117)
            quill.rotation.z = s * (j * 0.007)
          }
        }
      }
    } else {
      shape(
        body,
        fur,
        0,
        0,
        0,
        bunny ? 0.183 : 0.162,
        bunny ? 0.195 : 0.173,
        bunny ? 0.274 : 0.322,
        kind + 'Body',
      )
      shape(body, cream, 0, 0.003, 0.171, 0.138, 0.157, 0.155, 'chest')
      shape(head, fur, 0, 0, 0, bunny ? 0.181 : 0.196, bunny ? 0.17 : 0.175, 0.174, kind + 'Face')
      if (!bunny) {
        const fabric = dog ? '#266860' : '#9f3931'
        shape(body, fabric, 0, 0.09, 0.218, 0.158, 0.052, 0.147).rotation.x = -0.25
        shape(body, '#bc8239', 0, 0.046, 0.356, 0.03, 0.035, 0.015)
        shape(body, '#ffe1a0', 0, 0.047, 0.367, 0.022, 0.027, 0.006)
        shape(body, fabric, 0, 0.046, 0.373, 0.007, 0.012, 0.003)
      }
      for (const s of [-1, 1]) {
        const ear = group(head, s * (bunny ? 0.081 : 0.114), 0.104, dog ? -0.021 : 0)
        ears.push(ear)
        if (bunny) {
          shape(ear, fur, 0, 0.135, 0, 0.056, 0.197, 0.049, 'ear')
          shape(ear, '#da9a92', 0, 0.15, 0.019, 0.038, 0.153, 0.033, 'ear')
          shape(ear, '#edb9a8', 0, 0.136, 0.03, 0.022, 0.117, 0.024, 'ear')
        } else if (cat) {
          shape(ear, fur, 0, 0.05, 0, 0.112, 0.122, 0.067, 'catEar')
          shape(ear, '#b26b62', 0, 0.067, 0.029, 0.074, 0.085, 0.046, 'catEar')
        } else {
          shape(ear, dark, s * 0.067, -0.058, -0.003, 0.082, 0.154, 0.099, 'flop').rotation.z =
            s * 0.21
          for (let j = 0; j < 3; j++)
            shape(
              ear,
              dark,
              s * (0.093 + j * 0.015),
              -0.114 + 0.009 * j,
              0.041 - j * 0.02,
              0.022,
              0.094,
              0.022,
              'flop',
            ).rotation.z = 0.27 * s
          shape(head, '#edbd7d', s * 0.082, 0.066, 0.143, 0.034, 0.011, 0.01).rotation.z = s * 0.19
        }
        for (const front of [true, false]) {
          const leg = group(body, s * 0.093, -0.026, front ? 0.171 : -0.16)
          legs.push(leg)
          const wide = !front && bunny
          shape(
            leg,
            fur,
            0,
            -0.083,
            0,
            front ? 0.055 : 0.079,
            0.159,
            front ? 0.062 : wide ? 0.127 : 0.095,
            front ? 'foreleg' : 'thigh',
          )
          shape(leg, cream, 0, -0.224, 0.041, 0.056, 0.042, wide ? 0.122 : 0.077, 'paw')
          for (let j = -1; j <= 1; j++)
            shape(leg, cream, j * 0.028, -0.234, wide ? 0.134 : 0.096, 0.022, 0.023, 0.025)
        }
        shape(
          snout,
          cream,
          s * 0.031,
          -0.007,
          0,
          bunny ? 0.044 : 0.053,
          bunny ? 0.034 : 0.041,
          dog ? 0.071 : 0.042,
          'chest',
        )
        for (let j = 0; j < 3; j++) {
          shape(
            snout,
            '#966857',
            s * (0.033 + 0.01 * (j % 2)),
            0.002 - 0.009 * j,
            dog ? 0.07 : 0.042,
            0.0027,
            0.0027,
            0.002,
          )
          if (!dog)
            shape(
              snout,
              '#ecdabd',
              s * 0.136,
              -0.014 + j * 0.014,
              0.033,
              0.102,
              0.00145,
              0.0012,
              'whisker',
            ).rotation.z = s * (j - 1) * 0.177
        }
        shape(
          snout,
          '#472931',
          s * 0.011,
          -0.016,
          dog ? 0.066 : 0.042,
          0.017,
          0.0027,
          0.0029,
        ).rotation.z = -s * 0.47
        shape(
          snout,
          '#4c3030',
          s * 0.026,
          -0.02,
          dog ? 0.064 : 0.041,
          0.008,
          0.0026,
          0.0025,
        ).rotation.z = s * 0.28
      }
      shape(
        snout,
        dog ? '#382833' : pink,
        0,
        0.013,
        dog ? 0.069 : 0.043,
        dog ? 0.033 : 0.02,
        dog ? 0.022 : 0.013,
        dog ? 0.021 : 0.012,
        'nose',
      )
      shape(
        snout,
        dog ? '#997b67' : '#f4c2af',
        -0.005,
        0.018,
        dog ? 0.089 : 0.054,
        0.008,
        0.0022,
        0.002,
      )
      if (dog) {
        shape(snout, '#502836', 0, -0.046, 0.009, 0.047, 0.023, 0.026)
        shape(snout, '#d77d7d', 0, -0.066, 0.022, 0.029, 0.04, 0.012).rotation.x = -0.26
        shape(snout, '#9f5259', 0, -0.059, 0.035, 0.0018, 0.018, 0.002)
        shape(tail, fur, 0, 0.124, -0.12, 0.061, 0.225, 0.067, 'plume').rotation.x = -0.77
      } else if (cat)
        shape(tail, fur, 0, 0.185, -0.108, 0.046, 0.268, 0.051, 'tail').rotation.x = -0.31
      else shape(tail, cream, 0, 0.015, -0.057, 0.081, 0.086, 0.084, 'chest')
    }
    for (const s of [-1, 1]) {
      const eye = group(
        head,
        s * (bird ? 0.078 : bunny ? 0.09 : 0.083),
        bird ? 0.013 : 0.011,
        bird ? 0.082 : bunny ? 0.148 : 0.156,
      )
      eyes.push(eye)
      eye.rotation.y = s * (bird ? 0.73 : 0.47)
      const r = bird ? 0.017 : bunny ? 0.023 : 0.026
      shape(eye, ink, 0, 0, 0, r * 1.11, r * 1.18, r * 0.47, 'eye')
      shape(
        eye,
        cat ? '#899c4c' : bird ? '#8f5736' : bunny ? '#99695c' : '#ab6c39',
        0,
        -0.001,
        0.29 * r,
        r * 0.96,
        r * 1.04,
        0.38 * r,
        'iris',
      )
      shape(
        eye,
        '#201b26',
        0,
        r * 0.11,
        0.47 * r,
        r * (cat ? 0.54 : 0.71),
        r * 0.89,
        0.28 * r,
        'eye',
      )
      shape(eye, '#fffbee', -r * 0.29, r * 0.43, r * 0.72, r * 0.236, r * 0.236, r * 0.087)
      shape(eye, '#fff6d4', r * 0.41, -r * 0.32, r * 0.7, r * 0.09, r * 0.09, r * 0.054)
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
      body.rotation.x =
        down * (bird ? 0.63 : 0.38) + bow * 0.43 - blend('listen') * 0.32 - hello * 0.15
      head.rotation.x =
        down * (0.65 + 0.35 * sin(t * 11)) +
        nap * 0.48 +
        groom * (0.41 + 0.19 * sin(t * 8)) -
        hello * 0.27
      head.rotation.y =
        (moving ? 0.08 : 0.48) * sin(t * 1.95) + blend('preen') * 1.92 + groom * 0.45
      head.rotation.z = (hello * 0.32 + blend('listen') * 0.23) * sin(4 * t)
      head.position.y =
        (bird ? 0.12 : 0.18) - down * (bird ? 0.052 : 0.13) - nap * 0.105 - groom * 0.09
      if (!bird) snout.position.y = -0.043 + 0.003 * sin(t * (bunny ? 15 : 6)) * (1 - nap)
      body.scale.y = 1 + (0.009 + 0.018 * nap) * sin(t * 3)
      if (bird) head.rotation.z += 0.13 * sin(5.4 * t) * blend('look')
      if (!bird && !moving) head.rotation.y += 0.065 * sin(t * 4.1) * hello
      tail.rotation.z =
        sin(t * (dog ? 12 : 3)) * (dog ? 0.34 + blend('wag') * 0.74 + hello * 0.45 : 0.39)
      tail.rotation.x = cat ? -0.05 + sin(t * 2) * 0.22 - nap * 1.01 : 0.15 * sin(4 * t)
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
          (-(bunny ? 0.24 : 0.29) +
            0.11 * sin(6 * t + i) +
            (dog ? sin(stride) * 0.26 : 0.14 * pow(Math.max(0, sin(t * 2.1 + i)), 12) * (1 - nap)))
        ear.rotation.x = bunny ? -0.24 - hop * 0.78 + blend('listen') * 0.3 * sin(t * 6 + i) : 0
      })
      wings.forEach((wing, i) => {
        const s = i ? 1 : -1
        wing.rotation.order = 'YXZ'
        wing.rotation.y = s * 1.31 * (1 - flight)
        wing.rotation.z =
          s * (-0.25 * (1 - flight) + flight * sin(t * 21) * 0.98 + hello * 0.43 * sin(t * 15))
        wing.rotation.x = (1 - flight) * 1.15
        wing.scale.x = 0.71 + 0.29 * flight
      })
    }
    return { root, body, pose }
  }
  function batch() {
    const mat = coatMaterial()
    const batches = Array.from(new Set(parts.map((p) => p.form)), (form, i) => {
      const list = parts.filter((p) => p.form === form)
      const mesh = new T.InstancedMesh(formGeometry(form), mat, list.length)
      mesh.name = i === 0 ? 'Animals' : 'Animal ' + form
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
