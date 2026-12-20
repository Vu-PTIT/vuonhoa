import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({
    viewport: { width: 1000, height: 660 },
    reducedMotion: 'reduce',
  })
  p.on('pageerror', (e) => console.error(e))
  await p.goto(new URL('#shop', process.env.GAME_URL || 'http://localhost:5173/').href)
  await p.waitForSelector('#start', { state: 'detached', timeout: 60000 })
  const stats = await p.evaluate(async () => {
    const { flowers } = await import('/src/flowers/catalog.ts')
    // Reuse the live Vite modules, including the scene's generated stone footprints.
    const live = (path) =>
      import(performance.getEntriesByType('resource').find((r) => r.name.includes(path)).name)
    const {
      plots,
      ground,
      rotunda,
      gate,
      inRotunda,
      outdoorBench,
      wrappingCabinet,
      flowerStands, shopZ,
      stoneDiscs,
      stones,
      treeSpots,
      ruins,
      solidAt,
      troughPose,
      toolsOrigin, wellX, wellZ,
    } = await live('/src/world/plan.ts')
    const { scene } = await live('/src/rendering/engine.ts')
    if (
      ground(rotunda.cx, rotunda.cz) !== 0 ||
      ground(0, 8.25) !== 0 ||
      ground(outdoorBench.x, outdoorBench.z) !== 0
    )
      throw Error('Non-flat rotunda or outdoor bench terrace')
    if (!inRotunda(0, 5.5) || inRotunda(outdoorBench.x, outdoorBench.z))
      throw Error('Invalid inRotunda classification')
    // Switching detail must not move a tuft or snap its tallest blades to a new pose.
    const bladeModels = new Map()
    scene.traverse((o) => {
      if (!o.isLOD || !o.levels[0]?.object.geometry?.attributes.profile) return
      const levels = o.levels.map(({ object }) => object.geometry)
      const sites = levels[0].attributes.root
      if (levels.length !== 3 || !sites.count || !sites.array.every(Number.isFinite))
        throw Error('Missing meadow roots or detail levels')
      let budget = Infinity
      for (const g of levels) {
        const { position, profile, root, dye } = g.attributes
        if (root !== sites || g.index.count >= budget) throw Error('Invalid grass detail switch')
        budget = g.index.count
        if (bladeModels.has(position)) continue
        for (const attr of [position, profile, dye])
          if (attr.count !== position.count || !attr.array.every(Number.isFinite))
            throw Error('Invalid meadow vertex')
        if (!g.index.array.every((k) => k < position.count)) throw Error('Invalid grass index')
        const tips = []
        for (let i = 0; i < position.count; i++) {
          if (profile.getW(i) === 0 && dye.getX(i) === 1)
            tips.push(position.getX(i), position.getY(i), position.getZ(i), profile.getZ(i))
        }
        if (!tips.length) throw Error('Missing tall grass tips')
        bladeModels.set(position, JSON.stringify(tips))
      }
    })
    if (bladeModels.size !== 3 || new Set(bladeModels.values()).size !== 1)
      throw Error('Grass models must share tip positions and wind phases across detail levels')
    let plants = 0
    scene.traverse((o) => {
      if (
        !o.isInstancedMesh ||
        !o.userData.stemLeaves ||
        o.parent?.parent !== scene ||
        (o.count !== 6 && o.count !== 4)
      )
        return
      const baseF = o.userData.baseF
      for (let i = 0; i < o.count; i++) {
        const m = baseF ? baseF[i].elements : o.instanceMatrix.array
        const off = baseF ? 0 : i * 16
        const x = m[off + 12] + o.parent.position.x,
          z = m[off + 14] + o.parent.position.z
        if (solidAt(x, z, 0.248)) throw Error('Plant near solid ' + [x, z])
        plants++
      }
    })
    if (plants !== 688) throw Error('Missing plants ' + plants)
    if (stoneDiscs.length <= stones.length) throw Error('Missing generated rocks')
    for (const [i, a] of stoneDiscs.entries())
      for (const b of stoneDiscs.slice(0, i)) {
        if (Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r) throw Error('Overlapping rocks')
      }
    const { head, leaves, plotLeaves, florist, stemMaterial } = await live('/src/flowers/plant.ts')
    const { fieldStem } = await live('/src/flowers/stems.ts')
    const { V, group } = await live('/src/world/shapes.ts')
    const { release, fill } = await live('/src/gameplay/studio.ts')
    const { bouquetMotion } = await live('/src/gameplay/bouquetMotion.ts')
    const { respawnWild, syncBush } = await live('/src/world/garden.ts')
    const { sway, sprout } = await live('/src/flowers/sway.ts')
    const checkStem = (g, id, lod) => {
      const count = g.attributes.position.count
      for (const key of ['position', 'normal', 'uv', 'color', 'surface']) {
        const attr = g.attributes[key]
        if (attr?.count !== count || !attr.array.every(Number.isFinite))
          throw Error(id + ' invalid stem ' + key + ' at LOD ' + lod)
      }
      if (!g.index || !g.index.array.every((k) => k < count))
        throw Error(id + ' invalid stem index')
    }
    const vase = group(scene)
    const { fresh, save, load, tend, place, regrow, orders, deliver, orderProgress } = await import('/src/gameplay/state.ts')
    const customer = fresh()
    for (const [i, [, , recipe]] of orders.entries()) {
      const stems = customer.draft.stems = []
      for (const [id, count] of Object.entries(recipe))
        for (let n = 0; n < count; n++) stems.push(place(stems, id))
      const rejected = () => {
        const before = JSON.stringify(customer)
        if (deliver(customer) !== 0 || JSON.stringify(customer) !== before)
          throw Error('Invalid delivery changed state for order ' + i)
      }
      rejected()
      customer.accepted = true
      const last = stems.pop()
      rejected()
      stems.push(place(stems, flowers.find(f => !recipe[f.id]).id))
      rejected()
      stems.push(last)
      rejected()
      stems.splice(-2, 1)
      stems.push(place(stems, last.speciesId))
      rejected()
      stems.pop()
      const gold = customer.gold
      const reward = orderProgress(customer).reward
      if (deliver(customer) !== reward || customer.gold !== gold + reward ||
          customer.order !== i + 1 || customer.accepted || customer.draft.stems.length)
        throw Error('Correct recipe rejected for order ' + i)
      rejected()
    }
    if (orders.length !== 32) throw Error('Missing recipes')
    {
      const data = fresh().draft
      for (const id of ['rose', 'pink', 'hydra']) data.stems.push(place(data.stems, id))
      data.stems[1].leavesRemoved = true
      const saved = JSON.stringify(data)
      const neck = fill(vase, data, 0)
      const motion = bouquetMotion(neck)
      const branch = neck.children[1]
      const bloom = branch.getObjectByName('bloom')
      const leaves = branch.getObjectByName('stem-foliage')
      if (leaves.visible || !neck.children[0].getObjectByName('stem-foliage').visible)
        throw Error('Trimming must be per stem')
      const pos = branch.getObjectByName('cut-stem').geometry.attributes.position
      const home = bloom.position.clone()
      const original = pos.array.slice()
      const leafRest = leaves.geometry.attributes.position.array.slice()
      motion.turn(.55)
      motion.step(1 / 60)
      const offset = bloom.position.clone().sub(home)
      if (offset.length() < .015 || offset.length() > .2) throw Error('Missing or excessive turn lag')
      let crossed = false
      for (let i = 0; i < 180; i++) {
        motion.step(1 / 60)
        if (bloom.position.clone().sub(home).dot(offset) < 0) crossed = true
        for (let k = 0; k < pos.count; k++)
          if (original[3*k+1] < 0 && [0,1,2].some(j => pos.array[3*k+j] !== original[3*k+j]))
            throw Error('Stem base moved during turn')
      }
      leaves.visible = true
      if (!crossed || motion.step(1 / 60) || bloom.position.distanceTo(home) > 1e-6 ||
          !original.every((v,i) => v === pos.array[i]) ||
          !leafRest.every((v,i) => v === leaves.geometry.attributes.position.array[i]))
        throw Error('Bouquet failed to spring back')
      motion.turn(-2)
      motion.step(.15)
      motion.reset()
      if (bloom.position.distanceTo(home) > 1e-6 || JSON.stringify(data) !== saved)
        throw Error('Turn changed the arrangement')
      const shelf = fill(vase, data, 1)
      if (shelf.children[1].getObjectByName('stem-foliage').visible) throw Error('Shelf lost trim')
      release(vase)
    }
    const walk = await live('/src/core/walk.ts')
    const { accessible, feet, frame, inputs } = walk
    const blocked = [
      [toolsOrigin.x, toolsOrigin.z + 0.28],
      [wellX, wellZ],
      [-wrappingCabinet.x, shopZ(wrappingCabinet.z)],
      ...flowerStands.map(s => [-s.x, shopZ(s.z)]),
      [troughPose.x, troughPose.z],
      [5.05, shopZ(4.35)],
      [3.15, shopZ(2.05)],
      [0, shopZ(2.38)],
      [gate.x, gate.z],
      [4.75, rotunda.cz],
      [0, shopZ(-0.95)],
      [outdoorBench.x, outdoorBench.z],
      [outdoorBench.x + outdoorBench.chairOffset.x, outdoorBench.z + outdoorBench.chairOffset.z],
      ...treeSpots.map((t) => [t.x, t.z]),
      ...stoneDiscs.map((t) => [t.x, t.z]),
    ]
    for (const r of ruins) {
      const u = r.kind === 'waystone' ? 0 : 1.32
      if (u && !accessible(r.x, r.z)) throw Error('Blocked arch')
      blocked.push([r.x + Math.cos(r.rot) * u, r.z - Math.sin(r.rot) * u])
    }
    for (const [label, x, z] of [
      ['foyer', 0, shopZ(5.5)],
      ['front arch', 0, -0.95],
      ['garden gate', gate.x, gate.z + 1],
      ['back Moon-Gate', -1.6, shopZ(0)],
      ['back Moon-Gate exit', -1.6, shopZ(-0.45)],
      ['old well site', 0, -6.32],
      ['garden entrance', 0, -4.1],
      ['water collection', wellX, wellZ + 1.42],
      ['west side arch', -4.75, shopZ(4.4)],
      ['outdoor bench approach', outdoorBench.x, outdoorBench.z + outdoorBench.d * 0.5 + 0.65],
    ]) {
      if (!accessible(x, z)) throw Error('Blocked ' + label + ' ' + [x, z])
    }
    for (const [x, z] of blocked) if (accessible(x, z)) throw Error('Missing collision ' + [x, z])
    walk.go('SHOP_VIEW', true)
    inputs(
      () => {},
      () => false,
      () => {},
    )
    await load()
    const s = fresh(),
      names = new Set(),
      points = new Set(),
      meshes = new Set()
    for (const [i, f] of flowers.entries()) {
      const q = plots[i]
      if (
        !accessible(q.x, q.z) ||
        !Number.isFinite(ground(q.x, q.z)) ||
        !accessible(q.x, q.z + 1.42) ||
        q.id !== f.id
      )
        throw Error('Unreachable ' + f.id)
      points.add(q.x + ',' + q.z)
      names.add(f.id)
      for (const level of [0, 1, 2]) {
        const mesh = head(f.id, level)
        const leaf = plotLeaves(f.id, level)
        const stalk = fieldStem(f.id, level, leaf)
        checkStem(stalk, f.id, level)
        const uv = stalk.attributes.uv
        for (const t of leaf.userData.stemNodes) {
          let attached = false
          for (let k = 0; k < uv.count; k++) if (Math.abs(uv.getY(k) - t) < 0.00051) attached = true
          if (!attached) throw Error(f.id + ' missing leaf node at ' + t)
        }
        const end = V(-0.38, 0.87, 0.21)
        const branch = florist(vase, f.id, end, level, i * 0.5, i)
        const stem = branch.children.find((o) => o.material === stemMaterial)
        checkStem(stem.geometry, f.id, level)
        const flower = branch.children.find((o) => o.geometry === mesh)
        if (flower.getWorldPosition(V()).distanceTo(end) > 1e-5)
          throw Error('Displaced bouquet flower ' + f.id)
        release(vase)
        for (const part of [mesh, leaves(f.id, level), leaf]) {
          for (const attr of ['position', 'normal', 'uv', 'color', 'aMeta', 'aBrush']) {
            const a = part.attributes[attr]
            if (!a || a.count !== part.attributes.position.count || !a.array.every(Number.isFinite))
              throw Error(f.id + ' ' + attr + ' LOD ' + level)
          }
          if (!part.index || !part.index.array.every((idx) => idx < part.attributes.position.count))
            throw Error(f.id + ' invalid index')
          const brush = part.attributes.aBrush
          if (!brush.normalized || brush.itemSize !== 1) throw Error(f.id + ' brush format')
          const triangles = part.index.array
          for (let j = 0; j < triangles.length; j += 3) {
            const start = brush.array[triangles[j]]
            if (start !== brush.array[triangles[j + 1]] || start !== brush.array[triangles[j + 2]])
              throw Error(f.id + ' brush changes inside a triangle at LOD ' + level)
          }
        }
        const pos = mesh.attributes.position
        if (
          pos.count < 10 ||
          !pos.array.every((x) => Number.isFinite(x)) ||
          !mesh.attributes.normal.array.every((x) => Number.isFinite(x))
        )
          throw Error('Invalid ' + f.id)
        meshes.add(mesh)
      }
      const start = s.stock[f.id]
      for (let i = 0; i < 5; i++) tend(s, f.id, 'cut')
      if (s.stock[f.id] !== start + 5 || s.beds[f.id].left !== 0) throw Error(f.id)
      s.water = 1
      tend(s, f.id, 'water')
      if (!s.beds[f.id].ready) throw Error('Water ' + f.id)
      s.beds[f.id].ready = Date.now() - 100
      regrow(s)
      if (s.beds[f.id].left !== 5 || place([], f.id).length <= 0) throw Error(f.id)
      if (f.form !== 'classic') {
        delete s.beds[f.id]
        delete s.stock[f.id]
      }
    }
    const patch = { g: vase, alive: [true, true, true, true], h: 0.75 }
    // Start with disposable mesh handles, then swap real stems repeatedly.
    const { bush } = await live('/src/flowers/plant.ts')
    patch.flowers = bush(vase, 'rose', 4, 0.92, 0.75, 2, true)
    patch.foliage = patch.flowers.userData.foliage
    patch.stems = patch.flowers.userData.stems
    for (const id of ['lav', 'sun', 'tulip']) {
      respawnWild(patch, id, plots[0].x, plots[0].z)
      if (vase.children.length !== 3 || patch.stems.geometry !== fieldStem(id, 2, leaves(id, 2)))
        throw Error('Stale wild stem ' + id)
      if (!patch.baseL.every((m, i) => m.equals(patch.baseS[i])))
        throw Error('Detached wild leaves ' + id)
      const origin = Math.min(...patch.poses.map((pose) => pose.start))
      const sockets = patch.baseS.map((stem, k) =>
        V(0, 1, 0).applyMatrix4(stem).applyMatrix4(patch.baseF[k].clone().invert()),
      )
      const stem = patch.baseS[0].clone(), bloom = stem.clone(), leaf = stem.clone()
      const check = (t) => {
        sway(patch, origin + t)
        patch.bases.forEach((root, k) => {
          patch.stems.getMatrixAt(k, stem)
          patch.flowers.getMatrixAt(k, bloom)
          patch.foliage.getMatrixAt(k, leaf)
          if (!stem.equals(leaf) || V().setFromMatrixPosition(stem).distanceTo(root) > 1e-5)
            throw Error('Root or foliage drift ' + id)
          const tip = V(0, 1, 0).applyMatrix4(stem)
          if (tip.distanceTo(sockets[k].clone().applyMatrix4(bloom)) > 1e-5)
            throw Error('Moving flower separated from stem ' + id)
          if (V().setFromMatrixPosition(bloom).distanceTo(patch.heads[k]) > 1e-5)
            throw Error('Stale harvest target ' + id)
        })
      }
      check(0)
      if (patch.heads.some((v, k) => v.distanceTo(patch.bases[k]) > .065))
        throw Error('Regrowth did not start at soil ' + id)
      for (const t of [.4, .85, 1.3, 2.3]) check(t)
      const previous = patch.heads.map((v) => v.clone())
      const excursion = patch.heads.map(() => 0)
      for (let i = 0; i < 40; i++) {
        check(2.4 + i * .125)
        patch.heads.forEach((v, k) => {
          excursion[k] = Math.max(excursion[k], v.distanceTo(previous[k]))
        })
      }
      if (excursion.some((distance) => distance < .022)) throw Error('No sway ' + id)
      const oldTurn = patch.poses[0].turn
      sprout(patch.poses[0], origin + 8)
      if (oldTurn === patch.poses[0].turn) throw Error('Repeated growing posture ' + id)
      check(9)
      patch.alive[0] = false
      syncBush(patch)
      sway(patch, origin + 10)
      for (const mesh of [patch.flowers, patch.stems, patch.foliage]) {
        mesh.getMatrixAt(0, stem)
        if (stem.getMaxScaleOnAxis() !== 0) throw Error('Cut stem returned in wind ' + id)
      }
    }
    for (const mesh of vase.children) mesh.dispose()
    vase.removeFromParent()
    s.gold = 711
    s.shelf = [structuredClone(s.draft)]
    s.stock.rose = 13
    save(s)
    const upgraded = await load()
    if (
      upgraded.gold !== 711 ||
      upgraded.stock.rose !== 13 ||
      upgraded.shelf.length !== 1 ||
      upgraded.stock.asparagus !== 0 ||
      !upgraded.beds.bird
    )
      throw Error(
        'Old save ' +
          JSON.stringify([
            upgraded.gold,
            upgraded.stock.rose,
            upgraded.shelf.length,
            upgraded.stock.asparagus,
            upgraded.beds.bird,
          ]),
      )
    const startTime = performance.now() + 2000
    const step = (code, n) => {
      document.dispatchEvent(new KeyboardEvent('keydown', { code }))
      for (let i = 0; i < n; i++) frame(startTime + time++ * 20)
      document.dispatchEvent(new KeyboardEvent('keyup', { code }))
    }
    let time = 0
    step('KeyW', 64)
    if (shopZ(feet.z) < 3.25 || shopZ(feet.z) > 3.4) throw Error('Counter collision ' + feet.z)
    step('KeyD', 34)
    step('KeyW', 68)
    if (shopZ(feet.z) >= 0) throw Error('Cannot use the back door ' + feet.toArray())
    step('ArrowLeft', 10)
    if (walk.yaw < Math.PI + 0.2) throw Error('Turn')
    step('ArrowRight', 10)
    step('KeyS', 32)
    if (shopZ(feet.z) <= 0) throw Error('Cannot return to shop')
    walk.go('SHOP_VIEW', true)
    step('KeyS', 72)
    if (feet.z > -2) throw Error('Cannot leave via main entrance')
    step('KeyW', 72)
    if (!inRotunda(feet.x, feet.z)) throw Error('Cannot enter from garden')
    return [names.size, points.size, meshes.size]
  })
  assert.deepEqual(stats, [80, 80, 240])
  console.log(
    'Passed all 32 recipes, shop clearances, grass detail levels, 688 plant placements, rocks, collisions, 80 species, 240 field and 240 bouquet stem variants, wild respawns, wind, harvest, regrowth, migration and movement.',
  )
} finally {
  await browser.close()
}
