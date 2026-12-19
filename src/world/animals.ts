import * as T from 'three'
import { animalModels, type Kind, type Action } from './animalModels'
import { ground, plots, rotunda, solidAt } from './plan'
import { footShadows } from './footShadows'

const names = { cat: 'Mèo', dog: 'Chó', rabbit: 'Thỏ', bird: 'Chim' }
const replies = {
  cat: 'Mèo rừ rừ và nghiêng đầu',
  dog: 'Chó vẫy đuôi chào bạn',
  rabbit: 'Thỏ vểnh tai nhìn bạn',
  bird: 'Chim vỗ cánh chào bạn',
}
const rests: Record<Kind, Action[]> = {
  cat: ['wash', 'nap', 'look', 'sniff'],
  dog: ['wag', 'play', 'sniff', 'look'],
  rabbit: ['graze', 'listen', 'look'],
  bird: ['peck', 'preen', 'look'],
}
// Spread home ranges through the flower beds, outer meadow and shop grounds.
const homes: Record<Kind, [number, number][]> = {
  cat: [
    [-0.86, -12.79],
    [7.8, -2],
    [-9, 3],
    [5.3, -14],
    [-8, -25.7],
  ],
  dog: [
    [1.04, -12.65],
    [-6, -7.65],
    [9, 8],
    [9, -23.1],
    [-11, -16.8],
  ],
  rabbit: [
    [-1.28, -14.55],
    [3.4, -10.4],
    [12, -7.7],
    [-12, -10.5],
    [-4, -20.1],
    [1, -24.8],
    [-15, 9],
    [18, -19],
  ],
  bird: [
    [2.56, -13.9],
    [-3.6, -11],
    [0, -21],
    [6, -6],
    [-8, -18],
    [14, 2],
    [-9, 10],
    [4, 14],
    [-18, -9],
    [13, -26],
  ],
}
const { sin, cos, hypot, PI } = Math
function clear(x: number, z: number, flying = false) {
  return (
    x * x + (z + 10) ** 2 < 41 ** 2 &&
    hypot(x - rotunda.cx, z - rotunda.cz) > rotunda.outerR + 0.58 &&
    !solidAt(x, z, 0.4) &&
    (flying || !plots.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 0.94 ** 2))
  )
}

export function createAnimals(parent: T.Group, random = Math.random) {
  const model = animalModels(parent)
  const range = (a: number, b: number) => a + (b - a) * random()
  const animals = (Object.keys(homes) as Kind[]).flatMap((kind) =>
    homes[kind].map(([x, z], i) => {
      const rig = model.make(kind, i)
      const { position: p, rotation } = rig.root
      for (let k = 0; k < 100; k++) {
        const a = k * 2.4,
          r = 0.16 * Math.sqrt(k)
        p.set(x + sin(a) * r, 0, z + cos(a) * r)
        if (clear(p.x, p.z)) break
      }
      p.y = ground(p.x, p.z)
      rotation.y = i === 0 ? (x > 0 ? -0.45 : 0.45) : range(-PI, PI)
      return {
        kind,
        rig,
        p,
        home: p.clone(),
        radius: i === 0 ? 5 : 10,
        action: rests[kind][i % rests[kind].length],
        elapsed: 0,
        duration: i === 0 ? (kind === 'bird' ? 1.4 : range(4.4, 6.3)) : range(1.1, 4.8),
        clock: range(0, 50),
        stride: 0,
        yaw: rotation.y,
        from: p.clone(),
        target: p.clone(),
        moving: false,
        altitude: 0,
        lift: 0,
        cooldown: 0,
        lastIdle: 0,
      }
    }),
  )
  const flush = model.batch()
  const shadow = footShadows(parent, animals.length)
  type Animal = (typeof animals)[number]
  function rest(a: Animal, action: Action, duration: number) {
    a.action = action
    a.duration = duration
    a.elapsed = 0
    a.moving = false
    a.lift = 0
    a.stride = 0
  }
  function crowded(a: Animal, x: number, z: number) {
    return animals.some(
      (b) => b !== a && b.lift < 0.65 && (b.p.x - x) ** 2 + (b.p.z - z) ** 2 < 0.78 ** 2,
    )
  }
  function move(a: Animal, player: T.Vector3, avoid: boolean) {
    const { kind, p, home } = a
    const flying = kind === 'bird' && (avoid || random() < 0.78)
    const toPlayer = Math.atan2(player.x - p.x, player.z - p.z)
    const distance = hypot(player.x - p.x, player.z - p.z)
    const approach = kind === 'dog' && !avoid && distance > 2 && distance < 6 && random() < 0.55
    const returning = hypot(home.x - p.x, home.z - p.z) > a.radius * 0.7
    const heading = avoid
      ? toPlayer + PI
      : returning
        ? Math.atan2(home.x - p.x, home.z - p.z)
        : approach
          ? toPlayer
          : range(-PI, PI)
    for (let n = 0; n < 14; n++) {
      const angle = heading + range(-1, 1) * Math.min(PI, 0.24 + n * 0.32)
      const len =
        (flying ? range(5, 13) : approach ? distance - 1.45 : range(1.6, kind === 'dog' ? 6 : 4)) *
        (n < 8 ? 1 : 0.48)
      const dx = sin(angle) * len,
        dz = cos(angle) * len
      const x = p.x + dx,
        z = p.z + dz
      if (
        hypot(x - home.x, z - home.z) > a.radius + (flying ? 5 : 0) ||
        !clear(x, z) ||
        crowded(a, x, z)
      )
        continue
      if (avoid && hypot(player.x - x, player.z - z) < distance + 0.3) continue
      let safe = true
      const steps = Math.ceil(len / 0.17)
      for (let j = 1; j < steps; j++) {
        const fx = p.x + (dx * j) / steps,
          fz = p.z + (dz * j) / steps
        if (
          !clear(fx, fz, flying) ||
          (Math.abs(fx) < 0.72 && fz >= -17.5 && fz <= -12.3) ||
          (!avoid && !flying && hypot(player.x - fx, player.z - fz) < 0.85)
        ) {
          safe = false
          break
        }
      }
      if (!safe) continue
      a.yaw = angle
      a.from.copy(p)
      a.target.set(x, ground(x, z), z)
      a.action = flying
        ? 'fly'
        : kind === 'rabbit' || kind === 'bird'
          ? 'hop'
          : avoid || approach || random() < 0.3
            ? 'run'
            : 'walk'
      a.elapsed = 0
      const speed = flying
        ? 3.8
        : a.action === 'run'
          ? 2.25
          : a.action === 'hop'
            ? 1.42
            : kind === 'cat'
              ? 0.79
              : 1.08
      a.duration = len / speed
      a.altitude = flying ? range(1.55, 3.2) : 0
      a.moving = true
      return
    }
    rest(a, 'look', range(0.4, 1.3))
  }
  function idle(a: Animal) {
    const choices = rests[a.kind]
    a.lastIdle = (a.lastIdle + 1 + Math.floor(random() * (choices.length - 1))) % choices.length
    const action = choices[a.lastIdle]
    rest(a, action, range(1.55, 4.25) + (action === 'nap' ? 3 : 0))
  }
  function update(dt: number, player: T.Vector3) {
    for (const [i, a] of animals.entries()) {
      const { p, rig, kind } = a
      const distance = hypot(player.x - p.x, player.z - p.z)
      a.clock += dt
      a.cooldown -= dt
      a.elapsed += dt
      if (
        !a.moving &&
        a.action !== 'greet' &&
        a.cooldown <= 0 &&
        distance < (kind === 'bird' ? 1.9 : kind === 'rabbit' ? 1.35 : 0.77)
      ) {
        move(a, player, true)
        a.cooldown = 3
      }
      if (a.moving) {
        const t = Math.min(1, a.elapsed / a.duration)
        const hop = a.action === 'hop'
        const phase = t * Math.max(1, Math.round(a.duration * 2.4)) * PI
        const u = hop
          ? t - (0.23 * sin(2 * phase)) / (Math.max(1, Math.round(a.duration * 2.4)) * PI)
          : t
        const x = T.MathUtils.lerp(a.from.x, a.target.x, u),
          z = T.MathUtils.lerp(a.from.z, a.target.z, u)
        a.lift = a.altitude * Math.sin(t * PI)
        if (a.lift < 0.65 && !a.altitude && crowded(a, x, z)) {
          idle(a)
        } else {
          p.set(x, ground(x, z), z)
          a.stride = hop ? phase : a.stride + dt * (a.action === 'run' ? 15 : 9)
          if (t >= 1) idle(a)
        }
      } else if (a.elapsed >= a.duration) {
        move(a, player, false)
      } else if (
        a.action === 'greet' ||
        (distance < 3.4 && ['look', 'wag', 'listen'].includes(a.action))
      ) {
        a.yaw = Math.atan2(player.x - p.x, player.z - p.z)
      }
      const turn = a.yaw - rig.root.rotation.y
      rig.root.rotation.y += Math.atan2(sin(turn), cos(turn)) * Math.min(1, dt * 9)
      const weight = Math.min(1, a.elapsed * 5, (a.duration - a.elapsed) * 5)
      rig.pose(a.action, a.clock, a.stride, a.lift, weight)
      rig.root.updateMatrixWorld()
      shadow(i, p, (kind === 'dog' ? 0.59 : kind === 'bird' ? 0.25 : 0.45) / (1 + a.lift))
    }
    flush()
  }
  const center = new T.Vector3(),
    ball = new T.Sphere(center)
  function pick(ray: T.Ray, maxDistance: number) {
    let key = ''
    for (const [i, a] of animals.entries()) {
      if (a.action === 'fly') continue
      center.setFromMatrixPosition(a.rig.body.matrixWorld)
      center.y += 0.09
      ball.radius = a.kind === 'dog' ? 0.49 : a.kind === 'bird' ? 0.28 : 0.39
      if (ray.intersectsSphere(ball)) {
        const d = ray.origin.distanceTo(center) - ball.radius
        if (d < maxDistance) {
          key = 'animal:' + i
          maxDistance = d
        }
      }
    }
    return key
  }
  function greet(i: number, player: T.Vector3) {
    const a = animals[i]
    if (!a || a.action === 'fly' || hypot(player.x - a.p.x, player.z - a.p.z) > 3.75) return
    rest(a, 'greet', 2.4)
    a.cooldown = 3
    return replies[a.kind]
  }
  return { update, pick, greet, label: (i: number) => names[animals[i].kind], animals }
}
