import * as T from 'three'
import { flowers, upright } from '../flowers/catalog'
import { head, florist, botanic, size } from '../flowers/plant'
import { stemMaterial, flowerLight } from '../flowers/shader'
import { group, V, obj } from '../world/shapes'
import { vase } from '../world/shop'
import { camera, renderer, scene as mainScene } from '../rendering/engine'
import { endpoint } from './state'
import type { Bouquet3DData } from '../contracts/types'

interface BotanicNeighborHandles {
  uNeighbors?: { value: T.Vector4[] }
  uNeighborCount?: { value: number }
  getBloomMaterial?: (slot: number) => T.MeshPhysicalMaterial
}

const MAX_BOUQUET_NEIGHBORS = 12
const _nbPos = new T.Vector3()
const _sepDiff = new T.Vector3()
const shelfSlots = new WeakMap<T.Group, number>()
let nextShelfSlot = 0

function getShelfSlot(root: T.Group) {
  let slot = shelfSlots.get(root)
  if (slot === undefined) {
    slot = nextShelfSlot++ % 8
    shelfSlots.set(root, slot)
  }
  return slot
}

export function thumbnails() {
  const handles = botanic.userData as BotanicNeighborHandles
  const prevNeighborCount = handles.uNeighborCount?.value ?? 0
  if (handles.uNeighborCount) handles.uNeighborCount.value = 0
  const prevFlowerLight = flowerLight.value
  flowerLight.value = 1

  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-10, 10, 8, -8, 0.1, 24)
  cam.position.z = 6.5
  scene.environment = mainScene.environment
  scene.environmentIntensity = 0.42
  // Florist softbox macro lighting: overhead diffused warm-white key, cool sky fill, golden translucent backlight & soft bounce
  const key = new T.DirectionalLight(0xfff6e6, 2.15)
  key.position.set(3.2, 6.2, 5.8)
  const fillLight = new T.DirectionalLight(0xdbe8ff, 0.95)
  fillLight.position.set(-5.6, 2.4, 4.2)
  const rim = new T.DirectionalLight(0xffd996, 1.95)
  rim.position.set(-1.4, 4.6, -5.6)
  const bounce = new T.DirectionalLight(0xffe8cc, 0.48)
  bounce.position.set(0.6, -4.8, 3.2)
  scene.add(key, fillLight, rim, bounce, new T.HemisphereLight(0xfafcff, 0xf0dac4, 1.05))

  const box = new T.Box3(),
    center = new T.Vector3(),
    extent = new T.Vector3()
  flowers.forEach(({ id }, i) => {
    const cellX = (i % 10) * 2 - 9
    const cellY = 7 - 2 * Math.floor(i / 10)
    const geo = head(id, 0)
    const plant = obj(scene, geo, botanic, cellX, cellY, 0)
    plant.castShadow = false
    plant.receiveShadow = false
    if (upright(id)) {
      plant.rotation.set(0.22, 0.56, -0.32)
    } else {
      plant.rotation.set(1.12, 0.24, -0.08)
    }
    plant.updateMatrixWorld(true)
    box.setFromObject(plant)
    box.getSize(extent)
    const maxDim = Math.max(extent.x, extent.y, extent.z, 0.001)
    const s = (upright(id) ? 1.54 : 1.58) / maxDim
    plant.scale.setScalar(s)
    plant.updateMatrixWorld(true)
    box.setFromObject(plant)
    box.getCenter(center)
    plant.position.x += cellX - center.x
    plant.position.y += cellY - center.y
  })

  const alpha = renderer.getClearAlpha(),
    color = renderer.getClearColor(new T.Color()),
    prevTone = renderer.toneMapping,
    prevExp = renderer.toneMappingExposure
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.setClearColor(0xfff4d9, 1)
  renderer.setPixelRatio(1)
  renderer.setSize(1280, 1024, false)
  renderer.render(scene, cam)
  // Keep the shared atlas out of the computed style of every basket tile.
  renderer.domElement.toBlob((atlas) => {
    if (atlas)
      document.documentElement.style.setProperty(
        '--tiles',
        'url(' + URL.createObjectURL(atlas) + ')',
      )
  })
  renderer.toneMapping = prevTone
  renderer.toneMappingExposure = prevExp
  renderer.setClearColor(color, alpha)
  flowerLight.value = prevFlowerLight
  if (handles.uNeighborCount) handles.uNeighborCount.value = prevNeighborCount
}
export function release(root: T.Group) {
  root.traverse((o) => {
    if (o instanceof T.Mesh && o.userData.unique) {
      o.geometry.dispose()
      if (
        o.material instanceof T.MeshPhysicalMaterial &&
        o.material !== botanic &&
        o.material !== stemMaterial &&
        !o.material.userData?.isBotanicPool
      ) {
        o.material.dispose()
      }
    }
  })
  root.clear()
}
// Fold low leaves into the mouth of the vessel. The flower head, its handle
// and the saved stem coordinates stay in place when switching containers.
function tuckLeaves(branch: T.Group, type: number) {
  if (type === 7) return
  const leaves = branch.getObjectByName('stem-foliage') as T.Mesh
  const geo = leaves.geometry
  const p = geo.attributes.position
  const inv = branch.quaternion.clone().invert()
  const v = V()
  const wrapped = type >= 3
  const lip = wrapped ? 0.18 : 0.056
  const radius = wrapped ? 0.31 : [0.137, 0.122, 0.17][type]
  let changed = false
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyQuaternion(branch.quaternion)
    if (v.y > lip + 0.09) continue
    const span = Math.hypot(v.x, v.z)
    const limit = radius + (wrapped ? 0.48 * v.y : 0) + Math.max(0, v.y - lip) * 5
    if (span <= limit) continue
    const scale = Math.max(0.05, limit) / span
    v.set(v.x * scale, v.y, v.z * scale).applyQuaternion(inv)
    p.setXYZ(i, v.x, v.y, v.z)
    changed = true
  }
  if (changed) geo.computeVertexNormals()
}
export function fill(root: T.Group, data: Bouquet3DData, lod: number) {
  release(root)
  vase(root, +data.containerId)
  const neck = group(root, 0, 0.65, 0)
  // Compute gentle visual soft-separation offsets without mutating data.stems
  const pts = data.stems.map((c) => endpoint(c))
  const radii = data.stems.map((c) => size(c.speciesId))
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        _sepDiff.subVectors(pts[i], pts[j])
        const dist = _sepDiff.length()
        const minGap = (radii[i] + radii[j]) * 0.68
        if (dist < minGap) {
          if (dist < 1e-4) _sepDiff.set(Math.cos(i * 2.4 + j), 0.12, Math.sin(i * 2.4 + j))
          const push = (minGap - dist) * 0.22
          _sepDiff.normalize()
          pts[i].addScaledVector(_sepDiff, push)
          pts[j].addScaledVector(_sepDiff, -push)
          pts[i].y = Math.max(0.32, pts[i].y)
          pts[j].y = Math.max(0.32, pts[j].y)
        }
      }
    }
  }

  const blooms: { mesh: T.Mesh; pt: T.Vector3; radius: number }[] = []
  data.stems.forEach((c, i) => {
    const b = florist(neck, c.speciesId, pts[i], lod, c.twistRad, i)
    tuckLeaves(b, +data.containerId)
    b.getObjectByName('stem-foliage')!.visible = !c.leavesRemoved
    const headGeo = head(c.speciesId, lod)
    let bloomMesh: T.Mesh | null = null
    b.children.forEach((o) => {
      o.userData.uid = c.instanceUid
      if (!bloomMesh && o instanceof T.Mesh && o.geometry === headGeo) {
        bloomMesh = o
      }
    })
    if (!bloomMesh && b.children[0] instanceof T.Mesh) {
      bloomMesh = b.children[0]
    }
    if (bloomMesh) {
      blooms.push({ mesh: bloomMesh, pt: pts[i], radius: radii[i] })
    }
  })

  // Wire per-bloom 3D inter-bloom proximity contact AO for workbench (lod 0) and shelf (lod 1) bouquets
  const handles = botanic.userData as BotanicNeighborHandles
  if (
    (lod === 0 || lod === 1) &&
    blooms.length > 1 &&
    handles.uNeighbors &&
    handles.uNeighborCount &&
    handles.getBloomMaterial
  ) {
    const uNeighbors = handles.uNeighbors
    const uNeighborCount = handles.uNeighborCount
    const getBloomMaterial = handles.getBloomMaterial
    const shelfSlot = lod === 1 ? getShelfSlot(root) : 0

    for (let i = 0; i < blooms.length; i++) {
      const self = blooms[i]
      // Select up to 12 closest touching/nearby neighbor blooms by surface gap
      const candidates: { idx: number; gap: number }[] = []
      for (let j = 0; j < blooms.length; j++) {
        if (i === j) continue
        const d = self.pt.distanceTo(blooms[j].pt)
        const reach = (self.radius + blooms[j].radius) * 2.15
        if (d < reach) {
          candidates.push({ idx: j, gap: d - (self.radius + blooms[j].radius) })
        }
      }
      if (candidates.length === 0) continue
      candidates.sort((a, b) => a.gap - b.gap)
      const neighborRefs = candidates.slice(0, MAX_BOUQUET_NEIGHBORS).map(({ idx }) => blooms[idx])

      const poolSlot = lod === 0 ? i : 64 + shelfSlot * 24 + (i % 24)
      const bloomMat = getBloomMaterial(poolSlot)
      self.mesh.material = bloomMat

      self.mesh.onBeforeRender = (_r, _s, _c, _g, mat) => {
        if (mat !== bloomMat) return
        const arr = uNeighbors.value
        const count = neighborRefs.length
        for (let k = 0; k < count; k++) {
          const nb = neighborRefs[k]
          _nbPos.setFromMatrixPosition(nb.mesh.matrixWorld)
          arr[k].set(_nbPos.x, _nbPos.y, _nbPos.z, nb.radius * 0.92)
        }
        uNeighborCount.value = count
      }

      self.mesh.onAfterRender = (_r, _s, _c, _g, mat) => {
        if (mat !== bloomMat) return
        uNeighborCount.value = 0
      }
    }
  }

  return neck
}
export function cast(x: number, y: number) {
  const r = new T.Raycaster()
  r.setFromCamera(new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight), camera)
  return r
}
export function point(x: number, y: number, neck: T.Group) {
  const ray = cast(x, y).ray,
    origin = neck.getWorldPosition(V()),
    q = V()
  const sphere = new T.Sphere(origin.clone().add(V(0, 0.25)), 0.735)
  if (!ray.intersectSphere(sphere, q)) {
    ray.intersectPlane(
      new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(V()), origin),
      q,
    )
  }
  const p = neck.worldToLocal(q)
  p.y = Math.max(0.36, p.y)
  return p.clampLength(0.46, 1.45)
}
export function photo() {
  const canvas = document.createElement('canvas'),
    src = renderer.domElement
  canvas.width = src.width
  canvas.height = src.height
  const c = canvas.getContext('2d')!
  c.drawImage(src, 0, 0)
  let w = Math.min(src.width, src.height) * 0.089
  c.translate(src.width - w * 1.01, src.height - w * 1.01)
  c.rotate(-0.08)
  c.fillStyle = '#15463e'
  c.strokeStyle = '#ffe8bc'
  c.lineWidth = w * 0.026
  c.fillRect(-w / 2, -w / 2, w, w)
  c.strokeRect(-w * 0.44, -w * 0.44, w * 0.88, w * 0.88)
  c.fillStyle = '#ffe8bc'
  c.font = 'bold ' + 0.195 * w + 'px Georgia'
  c.textAlign = 'center'
  c.fillText('FlowerLy', 0, w * 0.31, w * 0.81)
  c.translate(0, -w * 0.12)
  c.fillStyle = '#ffaf99'
  for (let i = 0; i < 6; i++) {
    c.beginPath()
    c.ellipse(0, -w * 0.15, w * 0.077, w * 0.105, 0, 0, Math.PI * 2)
    c.fill()
    c.rotate(Math.PI / 3)
  }
  c.fillStyle = '#ffce58'
  c.beginPath()
  c.arc(0, 0, w * 0.067, 0, 2 * Math.PI)
  c.fill()
  const a = document.createElement('a')
  a.download = 'FlowerLy-' + Date.now() + '.png'
  a.href = canvas.toDataURL('image/png')
  a.click()
}
