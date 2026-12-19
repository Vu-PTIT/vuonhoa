import * as T from 'three'

// A stem is clamped near the vase mouth. The bend grows up the shaft and
// becomes a rigid rotation at the flower socket. Only the two private meshes
// deform. Bloom geometry is shared with the garden and must stay untouched.
function flexMesh(mesh: T.Mesh, span: number) {
  const geo = mesh.geometry
  const p = geo.getAttribute('position') as T.BufferAttribute
  const n = geo.getAttribute('normal') as T.BufferAttribute
  const base = p.array.slice(),
    normals = n.array.slice()
  const arm = new Float32Array(base.length),
    weights = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const w = T.MathUtils.clamp(y / span, 0, 1)
    weights[i] = w
    // Integral of the slope from the base to y. Above span this equals
    // y - span/2, exactly matching the pivot used by the blossom.
    arm[3 * i] = p.getX(i) * w
    arm[3 * i + 1] = w * (y - span * w * 0.5)
    arm[3 * i + 2] = p.getZ(i) * w
  }
  // Conservative bounds keep moving leaves pickable without recomputing
  // every triangle's bounds on each frame.
  geo.computeBoundingSphere()
  geo.boundingSphere!.radius += span * 0.28
  return (m: number[]) => {
    // Keep hidden leaves aligned too, so restoring a trimmed stem after
    // the spring settles never brings back a frozen mid-swing pose.
    for (let i = 0, k = 0; i < p.count; i++, k += 3) {
      const x = arm[k],
        y = arm[k + 1],
        z = arm[k + 2],
        w = weights[i]
      const nx = normals[k],
        ny = normals[k + 1],
        nz = normals[k + 2]
      for (let j = 0; j < 3; j++) {
        p.array[k + j] = base[k + j] + m[j] * x + m[j + 3] * y + m[j + 6] * z
        n.array[k + j] = normals[k + j] + w * (m[j] * nx + m[j + 3] * ny + m[j + 6] * nz)
      }
    }
    p.needsUpdate = n.needsUpdate = true
  }
}

function flexibleStem(branch: T.Object3D, index: number) {
  const bloom = branch.getObjectByName('bloom') as T.Mesh
  const rest = bloom.quaternion.clone()
  const length = bloom.position.y
  const span = length * 0.76
  const arm = length - span * 0.5
  const shaft = flexMesh(branch.getObjectByName('cut-stem') as T.Mesh, span)
  const foliage = flexMesh(branch.getObjectByName('stem-foliage') as T.Mesh, span)
  const vertical = new T.Vector3(0, 1, 0).applyQuaternion(branch.quaternion.clone().invert())
  // A small eccentric load lets even a nearly vertical flower respond to spin.
  const phase = index * 2.39996 + bloom.rotation.y
  const axis = new T.Vector3(
    vertical.x + 0.15 * Math.cos(phase),
    0.32 * vertical.y,
    vertical.z + 0.15 * Math.sin(phase),
  )
  const weight = T.MathUtils.clamp((length - 0.4) * 0.64 + bloom.scale.x * 1.4, 0, 1)
  const frequency = 14.7 - 5.8 * weight + 0.67 * Math.sin(phase)
  const damping = 5.7 - 2.2 * weight
  const rotation = new T.Quaternion()
  const matrix = new T.Matrix3()
  const vector = new T.Vector3()
  let lag = 0,
    speed = 0
  return (dt: number, turn: number, reset = false) => {
    if (!turn && !lag && !speed) return false
    // Exact damped spring step for the free response, including after release.
    const decay = Math.exp(-damping * dt)
    const c = Math.cos(frequency * dt),
      s = Math.sin(frequency * dt) / frequency
    const next = decay * (lag * c + (speed + damping * lag) * s)
    speed =
      decay *
      (speed * c - (damping * speed + (frequency * frequency + damping * damping) * lag) * s)
    lag = T.MathUtils.clamp(next - turn * (0.52 + 0.32 * weight), -0.42, 0.42)
    if (reset || (!turn && Math.abs(lag) + Math.abs(speed) * 0.08 < 0.00035)) lag = speed = 0

    vector.copy(axis).multiplyScalar(lag)
    const angle = vector.length()
    if (angle)
      rotation.setFromAxisAngle(vector.divideScalar(angle), 0.275 * Math.tanh(angle / 0.275))
    else rotation.identity()
    bloom.position.set(0, arm, 0).applyQuaternion(rotation)
    bloom.position.y += span * 0.5
    bloom.quaternion.copy(rotation).multiply(rest)
    matrix.setFromMatrix4(rotationMatrix.makeRotationFromQuaternion(rotation))
    const m = matrix.elements
    m[0]--
    m[4]--
    m[8]--
    shaft(m)
    foliage(m)
    return true
  }
}

const rotationMatrix = new T.Matrix4()

// Lazy binding avoids copying foliage buffers on every length-slider input.
export function bouquetMotion(neck: T.Group) {
  let springs: ReturnType<typeof flexibleStem>[] | undefined
  let pending = 0,
    moving = false
  return {
    turn(delta: number) {
      pending += delta
    },
    reset() {
      pending = 0
      moving = false
      springs?.forEach((spring) => spring(0, 0, true))
    },
    step(dt: number) {
      if (!pending && !moving) return false
      springs ??= neck.children.map(flexibleStem)
      moving = false
      for (const spring of springs) if (spring(dt, pending)) moving = true
      pending = 0
      return moving
    },
  }
}
