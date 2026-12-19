import * as T from 'three'
import { windAt } from '../rendering/breeze'
import { species } from './catalog'

const { smoothstep } = T.MathUtils
const { sin, cos } = Math

// All dimensions are local to the patch. Keep a rest frame per stem so
// neither frame rate nor swapping a level of detail changes its posture.
export function plantPose(
  id: string,
  index: number,
  origin: T.Vector3,
  stem: T.Matrix4,
  bloom: T.Matrix4,
) {
  const spec = species(id)
  const root = new T.Vector3(),
    stemQ = new T.Quaternion(),
    stemScale = new T.Vector3()
  const center = new T.Vector3(),
    headQ = new T.Quaternion(),
    headScale = new T.Vector3()
  stem.decompose(root, stemQ, stemScale)
  bloom.decompose(center, headQ, headScale)
  const socket = new T.Vector3(0, 1, 0).applyMatrix4(stem).sub(center)
  const x = origin.x + root.x,
    z = origin.z + root.z
  const seed = x * 13.17 + z * 5.76 + index * 2.39
  const strength =
    id === 'sun' || id === 'hydra'
      ? 0.092
      : spec.role === 'filler' || spec.role === 'line'
        ? 0.165
        : spec.role === 'foliage'
          ? 0.105
          : 0.126
  const flex = strength * (1 + 0.17 * sin(seed * 3.1))
  return {
    root,
    stemQ,
    stemScale,
    headQ,
    headScale,
    socket,
    x,
    z,
    seed,
    flex,
    rate: 2.56 + 0.61 * cos(seed) + 2 * flex,
    start: -Infinity,
    cycle: 0,
    lean: 0,
    turn: 0,
    height: 1,
  }
}

export type PlantPose = ReturnType<typeof plantPose>

export interface BushEntry {
  localWind: T.Quaternion | null
  poses: PlantPose[]
  g: T.Group
  flowers: T.InstancedMesh
  foliage: T.InstancedMesh
  stems: T.InstancedMesh
  baseF: T.Matrix4[]
  baseL: T.Matrix4[]
  baseS: T.Matrix4[]
  heads: T.Vector3[]
  bases: T.Vector3[]
  alive: boolean[]
  h: number
}

// Garden groups are translated only. Window boxes can also face any
// direction around the shop, so rotate the breeze into their local frame.
export function prepareBush(
  g: T.Group,
  flowers: T.InstancedMesh,
  id: string,
  h: number,
  planter = false,
): BushEntry {
  const localWind = planter ? g.getWorldQuaternion(new T.Quaternion()).invert() : null
  const foliage = (flowers.userData.foliage ?? flowers.userData.stemLeaves) as T.InstancedMesh
  const stems = flowers.userData.stems as T.InstancedMesh
  const baseF = flowers.userData.baseF as T.Matrix4[]
  const baseL = flowers.userData.baseL as T.Matrix4[]
  const baseS = flowers.userData.baseS as T.Matrix4[]
  const heads = flowers.userData.heads as T.Vector3[]
  const bases = flowers.userData.bases as T.Vector3[]
  const alive = Array.from({ length: flowers.count }, () => true)
  const poses = baseS.map((stem, k) => {
    const pose = plantPose(id, k, g.position, stem, baseF[k])
    if (planter) {
      const site = pose.root.clone().applyMatrix4(g.matrixWorld)
      pose.x = site.x
      pose.z = site.z
      pose.flex *= 0.47
    }
    return pose
  })
  for (const mesh of [flowers, foliage, stems]) {
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // Bounds must include the full plant even when first rendered as a bud.
    mesh.computeBoundingSphere()
    mesh.boundingSphere!.radius += 0.55 + 0.48 * h
  }
  return {
    g,
    flowers,
    foliage,
    stems,
    baseF,
    baseL,
    baseS,
    heads,
    bases,
    alive,
    h,
    poses,
    localWind,
  }
}

export function sprout(pose: PlantPose, seconds: number) {
  const phase = pose.seed + ++pose.cycle * 2.4
  pose.start = seconds + 0.24 * (1 + sin(phase))
  pose.lean = 0.094 * cos(phase * 1.72)
  pose.turn = 0.48 * sin(phase * 2.51)
  pose.height = 1 + 0.095 * sin(phase * 3.31)
}

const angles = new T.Euler()
const rotation = new T.Quaternion(),
  q = new T.Quaternion()
const scale = new T.Vector3(),
  tip = new T.Vector3(),
  offset = new T.Vector3()
const matrix = new T.Matrix4()

// Tilt the whole stalk about its fixed foot, then nod the flower about the
// moving calyx. The same coordinates feed the harvest hit tests.
export function sway(entry: BushEntry, seconds: number, recoil = 0) {
  if (!entry.g.visible || !entry.flowers.visible) return false
  let matured = false
  for (let k = 0; k < entry.poses.length; k++) {
    if (!entry.alive[k]) continue
    const p = entry.poses[k]
    const age = seconds - p.start
    if (age >= 1.68 && Number.isFinite(age)) {
      p.start = -Infinity
      matured = true
    }
    const reach = 0.035 + 0.965 * smoothstep(age, 0, 1.25)
    const leaf = 0.045 + 0.955 * smoothstep(age, 0.08, 1.19)
    const bud = 0.025 + 0.975 * smoothstep(age, 0.43, 1.35)
    const open = 0.025 + 0.975 * smoothstep(age, 0.81, 1.68)
    const load = windAt(p.x, p.z, seconds - 0.11 * cos(p.seed))
    const echo = sin(seconds * p.rate + p.seed)
    const across = 0.27 * load + 0.22 * cos(seconds * 1.73 + p.seed) + 0.13 * echo
    offset.set(load + 0.23 * echo, 0, across)
    if (entry.localWind) offset.applyQuaternion(entry.localWind)
    const dx = offset.x * p.flex * reach + p.lean + recoil * cos(p.seed)
    const dz = offset.z * p.flex * reach + recoil * sin(p.seed)
    rotation.setFromEuler(angles.set(dz, 0, -dx, 'ZXY'))
    q.multiplyQuaternions(rotation, p.stemQ)
    scale.copy(p.stemScale)
    scale.x *= leaf
    scale.z *= leaf
    scale.y *= reach * p.height
    matrix.compose(p.root, q, scale)
    entry.stems.setMatrixAt(k, matrix)
    entry.foliage.setMatrixAt(k, matrix)
    tip.set(0, 1, 0).applyMatrix4(matrix)

    // Give the head inertia and gradually raise the bud as it opens.
    const nod = p.flex * (0.4 * load + 0.36 * sin(seconds * p.rate + p.seed - 0.83))
    rotation.setFromEuler(angles.set(dz * 1.28 + 0.24 * (1 - open), p.turn, -dx - nod, 'ZXY'))
    q.multiplyQuaternions(rotation, p.headQ)
    offset.copy(p.socket).multiplyScalar(bud).applyQuaternion(rotation)
    const head = entry.heads[k].copy(tip).sub(offset)
    scale.copy(p.headScale).multiplyScalar(0.18 * bud + 0.82 * open)
    scale.y = p.headScale.y * bud
    matrix.compose(head, q, scale)
    entry.flowers.setMatrixAt(k, matrix)
  }
  entry.flowers.instanceMatrix.needsUpdate = true
  entry.stems.instanceMatrix.needsUpdate = true
  entry.foliage.instanceMatrix.needsUpdate = true
  return matured
}
