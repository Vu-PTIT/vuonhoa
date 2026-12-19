import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1000, height: 660 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(90000)
  await p.goto(process.env.GAME_URL || 'http://localhost:5173/', { waitUntil: 'networkidle' })
  const ready = () => p.waitForSelector('#start', { state: 'detached' })
  const act = (key) =>
    p
      .locator('[data-act="' + key + '"]:visible')
      .first()
      .click()
  const aim = (name) =>
    p.waitForFunction((name) => document.querySelector('#hint')?.textContent.includes(name), name)
  await ready()
  await aim('Chị Mận')
  await p.keyboard.press('e')
  await act('takeErrand')
  await act('find:rose')
  await aim('Hồng')
  await p.keyboard.press('e')
  await p.waitForSelector('#quests :text("1/2")')
  await p.reload({ waitUntil: 'networkidle' })
  await ready()
  await p.waitForSelector('#quests :text("1/2")')
  await act('errand')
  await act('find:rose')
  await aim('Hồng')
  await p.keyboard.press('e')
  await p.waitForSelector('#quests :text("Nhận thưởng")')
  await act('errand')
  await act('meet')
  await aim('Chị Mận')
  await p.keyboard.press('e')
  await act('reward')
  assert.equal(await p.locator('#funds button').first().innerText(), '100')
  await aim('Ông Lâm')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.locator('.marker.guest').click()
  await act('takeErrand')
  assert.match(await p.locator('#panel').innerText(), /Tưới hoa/)
  console.log('Passed quest acceptance, harvest, reload, claim, next NPC and narrow viewport.')
  const stats = await p.evaluate(async () => {
    const live = (path) =>
      import(performance.getEntriesByType('resource').find((r) => r.name.includes(path)).name)
    const { createAnimals } = await live('/src/world/animals.ts')
    const { scene, camera } = await live('/src/rendering/engine.ts')
    const { solidAt, ground, rotunda } = await live('/src/world/plan.ts')
    const { newErrand, currentErrand, recordAction, claimReward } =
      await live('/src/gameplay/errands.ts')
    const e = newErrand()
    for (let i = 0; i < 6; i++) {
      const task = currentErrand(e)
      if (recordAction(e, task.action, task.flower)) throw Error('Inactive progress')
      e.active = true
      if (claimReward(e) || recordAction(e, 'invalid')) throw Error('Early reward or invalid action')
      if (task.flower && recordAction(e, 'cut', 'wrong')) throw Error('Wrong cut')
      for (let k = 0; k < task.goal; k++) recordAction(e, task.action, task.flower)
      if (claimReward(e) !== task.reward || claimReward(e)) throw Error('Invalid reward')
    }
    let seed = 73
    const group = scene.getObjectByName('Animals').parent.clone(false)
    const world = createAnimals(
      group,
      () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    )
    const counts = {},
      actions = {},
      traveled = world.animals.map(() => 0)
    const player = camera.position.clone().set(0, 0, -9.45)
    for (const a of world.animals) counts[a.kind] = (counts[a.kind] ?? 0) + 1
    for (let n = 0; n < 1000; n++) {
      world.update(0.1, player)
      for (const [i, a] of world.animals.entries()) {
        const { p, kind, action } = a
        ;(actions[kind] ??= new Set()).add(action)
        traveled[i] = Math.max(traveled[i], p.distanceTo(a.home))
        if (
          !Number.isFinite(p.y) ||
          Math.abs(p.y - ground(p.x, p.z)) > 0.001 ||
          solidAt(p.x, p.z, 0.23) ||
          Math.hypot(p.x, p.z - rotunda.cz) < rotunda.outerR
        )
          throw Error('Invalid location ' + [i, kind, action, p.x, p.z])
      }
    }
    for (const [i, a] of world.animals.entries()) {
      if (traveled[i] < 0.5) throw Error('Stuck ' + [i, a.kind, a.home.x, a.home.z])
      if (a.action !== 'fly' && !world.greet(i, a.p)) throw Error('Missing greeting')
    }
    for (const m of group.children)
      if (!m.instanceMatrix.array.every(Number.isFinite)) throw Error('Invalid animal mesh')
    return { counts, actions: Object.fromEntries(Object.entries(actions).map(([k, v]) => [k, [...v]])) }
  })
  for (const [key, action] of Object.entries({ dog: 'wag', cat: 'wash', rabbit: 'hop', bird: 'fly' })) {
    assert(stats.counts[key] > 1)
    assert(stats.actions[key].includes(action))
    assert(stats.actions[key].length >= 4)
  }
  assert.deepEqual(errors, [])
  console.log('Passed 100 simulated seconds of roaming and all quest objectives.', stats)
} finally {
  await browser.close()
}
