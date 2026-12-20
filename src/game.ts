import * as T from 'three'
import type { CameraViewMode, QualityTier } from './contracts/types'
import {
  canvas,
  scene,
  camera,
  quality,
  render,
  lighting,
  resize,
  shade,
  setBenchAnchor,
  warmBench,
} from './rendering/engine'
import { garden } from './world/garden'
import { shop } from './world/shop'
import { V, group } from './world/shapes'
import { species, flowers } from './flowers/catalog'
import { chime } from './core/audio'
import { go, pan, frame, magnify, stop, feet, inputs, faceGate, faceGuest, resumeWalk } from './core/walk'
import { studioCamera, OUTDOOR_BENCH_CENTER } from './core/camera'
import { narrowBench } from './core/benchLayout'
import { head, leaves, plotLeaves, size } from './flowers/plant'
import { fieldStem } from './flowers/stems'
import { sprout, sway } from './flowers/sway'
import { plots, quarters, wellX, wellZ, toolsOrigin, inRotunda, outdoorBench, randomMeadowSpot, gate, shopZ } from './world/plan'
import { createSpatialPortal } from './world/portal'
import { createVisitorSystem } from './world/visitors'
import { gardenGuests } from './world/gardenGuests'
import { createAnimals } from './world/animals'
import { claimReward, currentErrand, recordAction } from './gameplay/errands'
import { load, save, empty, place, deliver, tend, regrow } from './gameplay/state'
import { cast, point, photo, thumbnails, fill } from './gameplay/studio'
import { bouquetMotion } from './gameplay/bouquetMotion'
import { GardenVFX } from './gameplay/vfx'
import {
  $,
  btn,
  drawHud,
  modal,
  hide,
  say,
  panel,
  orderUI,
  bookUI,
  mapUI,
  shelfUI,
  errandUI,
} from './ui/hud'
import './ui/game.css'
import './ui/walk.css'
import './ui/atelier.css'
import './ui/orders.css'

export async function game() {
  const [s, shop3] = await Promise.all([load(), shop(scene)])
  const yard = garden(scene)
  const scenery: T.LOD[] = []
  yard.landscape.traverse((o) => {
    if (o instanceof T.LOD && o.autoUpdate) scenery.push(o)
  })
  function setStudioView(active: boolean) {
    document.body.classList.toggle('bench', active)
    shop3.interior.visible = !active
    // The lens blurs the landscape behind the table. Only the vase needs close-up detail.
    for (const lod of scenery) {
      lod.autoUpdate = !active
      if (active) {
        const far = lod.levels.at(-1)?.object
        for (const { object } of lod.levels) object.visible = object === far
      }
    }
  }
  const portal = createSpatialPortal(scene)
  const guests = gardenGuests(yard.landscape, s.errand, portal)
  const animals = createAnimals(yard.landscape)
  const guestTag = document.createElement('button')
  guestTag.className = 'marker guest'
  guestTag.hidden = true
  guestTag.dataset.act = 'guest'
  document.body.append(guestTag)
  const customerTag = document.createElement('button')
  customerTag.className = 'marker customer'
  customerTag.dataset.act = 'customer'
  customerTag.hidden = true
  document.body.append(customerTag)
  const tagPoint = V()
  function nearbyGuest() {
    const pos = guests.center()
    return outside() && Math.hypot(pos.x - feet.x, pos.z - feet.z) < 4.2
  }
  function showTag(tag: HTMLButtonElement, pos: T.Vector3 | null, label: string) {
    tag.hidden = true
    if (bench() || !pos || outside() === inRotunda(pos.x, pos.z) || blocked()) return
    if (Math.hypot(feet.x - pos.x, feet.z - pos.z) > 9) return
    tagPoint.copy(pos)
    tagPoint.y += 1.01
    tagPoint.project(camera)
    if (Math.abs(tagPoint.z) > 1 || Math.abs(tagPoint.x) > 0.86 || Math.abs(tagPoint.y) > 0.85) return
    tag.hidden = false
    tag.style.left = (tagPoint.x + 1) * 50 + '%'
    tag.style.top = (1 - tagPoint.y) * 50 + '%'
    if (tag.textContent !== label) tag.textContent = label
  }
  function guestMarker() {
    const { who, goal } = currentErrand(s.errand)
    const label =
      who +
      ' · ' +
      (!s.errand.active
        ? 'Nhiệm vụ'
        : s.errand.progress >= goal
          ? 'Nhận thưởng'
          : s.errand.progress + '/' + goal)
    showTag(guestTag, guests.center(), label)
    showTag(customerTag, visitors.getHitCenter(), visitors.currentName() + (s.accepted ? ' · Đã nhận đơn' : ' · Đơn hoa'))
  }
  const visitors = createVisitorSystem(scene, portal)
  visitors.syncOrder(s.order, s.accepted)
  const studio = group(scene, outdoorBench.x, outdoorBench.tableY, outdoorBench.z),
    tip = $('#tip')
  let mark = '',
    markUntil = 0
  const markers = flowers.map((f) => {
    const node = document.createElement('button')
    node.className = 'marker'
    node.hidden = true
    node.dataset.act = 'care:' + f.id
    document.body.append(node)
    return node
  })
  let mode: CameraViewMode = 'SHOP_VIEW',
    tool = 'cut',
    chosen = '',
    drawing = true,
    benchElev = 0,
    benchZoom = 1
  let neck: T.Group,
    motion: ReturnType<typeof bouquetMotion>,
    wellTime = -5000
  const bench = () => mode === 'WORKBENCH_VIEW',
    outside = () => mode === 'GARDEN_VIEW'
  const selected = () => s.draft.stems.find((c) => c.instanceUid === chosen)
  const ui = () => drawHud(s, mode, tool, chosen)
  const commit = () => {
    save(s)
    ui()
  }
  const sound = (k: string) => chime(k, s.music)
  const rebuild = () => {
    neck = fill(studio, s.draft, 0)
    motion = bouquetMotion(neck)
    studio.rotation.y = s.angle
    shade()
  }
  function shelves() {
    shop3.display.forEach((o, i) => {
      const data = s.shelf[i]
      o.visible = !!data
      if (data) fill(o, data, 1)
    })
    shade()
  }
  function beds(init = false) {
    yard.clusters.forEach((cluster, i) => {
      const b = s.beds[flowers[i].id]
      const want = Math.min(b.left, cluster.alive.length)
      if (want <= 0) {
        cluster.alive.fill(false)
      } else {
        let cur = cluster.alive.filter(Boolean).length
        if (init || cur < want) {
          for (let k = 0; k < cluster.alive.length; k++) {
            if (init) cluster.alive[k] = k < want
            else if (!cluster.alive[k] && cur < want) {
              cluster.alive[k] = true
              sprout(cluster.poses[k], performance.now() * .001)
              cur++
            }
          }
        } else if (cur > want) {
          for (let k = cluster.alive.length - 1; k >= 0 && cur > want; k--) {
            if (cluster.alive[k]) {
              cluster.alive[k] = false
              cur--
            }
          }
        }
      }
      yard.syncBush(cluster)
    })
    shade()
  }
  function benchBackground() {
    // The studio camera always looks north. Keep only nearby, defocused garden beds.
    const radius = s.tier === 'BALANCED' ? 13 : 19
    const visible = (x: number, z: number) =>
      z < outdoorBench.z + 1.5 && (x - outdoorBench.x) ** 2 + (z - outdoorBench.z) ** 2 < radius ** 2
    for (const { g } of yard.clusters) g.visible = visible(g.position.x, g.position.z)
    for (const w of yard.wilds) w.g.visible = w.left > 0 && visible(w.x, w.z)
  }
  function exitBench() {
    if (!bench()) return
    if (down) {
      down = undefined
      document.getElementById('drag')?.remove()
      save(s)
    }
    tip.style.display = 'none'
    setStudioView(false)
    resumeWalk()
    mode = inRotunda(feet.x, feet.z) ? 'SHOP_VIEW' : 'GARDEN_VIEW'
    shade()
    ui()
  }
  function navigate(to: CameraViewMode, instant = false, focus?: T.Vector3) {
    hide()
    if (bench() && to === mode) return
    tip.style.display = 'none'
    if (bench() !== (to === 'WORKBENCH_VIEW')) setStudioView(to === 'WORKBENCH_VIEW')
    mode = to
    go(to, instant, focus)
    if (bench()) {
      document.body.classList.remove('immersive')
      benchElev = 0
      benchZoom = 1
      setBenchAnchor(OUTDOOR_BENCH_CENTER.x, OUTDOOR_BENCH_CENTER.y, OUTDOOR_BENCH_CENTER.z)
      benchBackground()
      $('#toast').classList.remove('show')
    }
    studio.visible = true
    if (!instant) sound(outside() ? 'garden' : 'shop')
    // Changing to the bench camera alone does not change the sun or bouquet.
    if (!bench()) shade()
    ui()
  }
  thumbnails()
  quality(s.tier)
  lighting(s.phase)
  regrow(s)
  beds(true)
  shelves()
  rebuild()
  const fromHash = () =>
    location.hash !== '#shop' && location.hash !== '#work'
      ? 'GARDEN_VIEW'
      : location.hash === '#work'
        ? 'WORKBENCH_VIEW'
        : 'SHOP_VIEW'
  const initialMode = fromHash()
  if (initialMode === 'WORKBENCH_VIEW')
    go('GARDEN_VIEW', true, V(outdoorBench.x, outdoorBench.tableY + 0.45, outdoorBench.z))
  navigate(initialMode, true)
  const vfx = new GardenVFX(scene)
  const recoilTimes = new Float64Array(flowers.length).fill(-5000)
  let wellSplashed = true
  const wellSplashPos = V(wellX, 0.85, wellZ)
  const phaseDuration = 180
  let lastSecond = -1
  function updateClock(elapsed: number) {
    if (blocked() || document.hidden) return
    s.phaseSeconds += elapsed
    if (s.phaseSeconds >= phaseDuration) {
      s.phaseSeconds %= phaseDuration
      advance(true)
    }
    const second = Math.floor(s.phaseSeconds)
    if (second === lastSecond) return
    lastSecond = second
    $('#hud').style.setProperty('--day-progress', (100 * second / phaseDuration) + '%')
    if (second && second % 30 === 0) save(s)
  }
  let raf = 0,
    lastTick = performance.now()
  function tick(t: number) {
    if (!drawing) return
    const worldDt = T.MathUtils.clamp((t - lastTick) * 0.001, 0, 0.15)
    const dt = Math.min(worldDt, 0.05)
    updateClock(Math.max(0, t - lastTick) / 1000)
    lastTick = t
    walkFrame(t)
    portal.update(t * 0.001, dt)
    visitors.update(t * 0.001, worldDt)
    guests.update(blocked() ? 0 : worldDt, bench() ? null : feet)
    animals.update(worldDt, feet)
    guestMarker()
    shop3.cat.scale.y = 1 + 0.033 * Math.sin(t * 0.00214)
    markers.forEach((node, i) => {
      const f = flowers[i],
        bed = s.beds[f.id],
        target = yard.clusters[i]
      const help = mark === f.id && t < markUntil
      node.hidden = !outside() || (!help && bed.left !== 0 && !bed.ready)
      if (node.hidden) return
      const q = target.g.position
        .clone()
        .add(V(0, bed.left ? target.h : 0.5))
        .project(camera)
      if (
        q.z > 1 ||
        q.z < -1 ||
        Math.abs(q.x) > 0.98 ||
        Math.abs(q.y) > 0.98 ||
        target.g.position.distanceTo(feet) > 4.35
      ) {
        node.hidden = true
        return
      }
      node.style.left = (q.x + 1) * 50 + '%'
      node.style.top = (1 - q.y) * 50 + '%'
      const label =
        f.nameVi +
        (bed.ready
          ? ' · ' + Math.max(0, Math.ceil((bed.ready - Date.now()) / 1000)) + 's'
          : bed.left
            ? ''
            : ' · Tưới')
      if (node.textContent !== label) node.textContent = label
    })
    const u = (t - wellTime) / 1450
    yard.ripples.forEach((r, i) => {
      const f = (t * 0.00038 + i * 0.33) % 1
      r.scale.setScalar(0.09 + f * 0.522)
      r.material.opacity = (0.085 + (u < 1 ? 0.43 : 0.0)) * Math.sin(f * Math.PI)
    })
    if (u <= 1) {
      const lift = Math.sin(u * Math.PI) * 0.498
      yard.bucket.position.y = 1.01 - lift
      yard.rope.scale.y = 1 + lift / 0.29
      yard.rope.position.y = 1.732 - lift * 0.5
      if (!wellSplashed && u >= 0.36) {
        wellSplashed = true
        vfx.wellSplash(wellSplashPos)
      }
    } else if (yard.bucket.position.y !== 1.01) {
      yard.bucket.position.y = 1.01
      yard.rope.scale.y = 1
      yard.rope.position.y = 1.732
    }
    vfx.update(t)
    const seconds = t * 0.001
    if (shop3.interior.visible) for (const planter of shop3.planters) sway(planter, seconds)
    yard.clusters.forEach((cluster, i) => {
      const rt = (t - recoilTimes[i]) / 520
      const recoil =
        rt >= 0 && rt < 1 ? 0.14 * Math.sin(rt * Math.PI * 3.5) * Math.exp(-5.2 * rt) : 0
      if (sway(cluster, seconds, recoil)) shade()
    })
    for (const w of yard.wilds) if (sway(w, seconds)) shade()
    if (motion.step(worldDt)) shade()
    render(seconds, mode)
    raf = requestAnimationFrame(tick)
  }

  window.addEventListener('resize', resize)
  narrowBench.addEventListener('change', () => {
    if (bench()) ui()
  })
  document.addEventListener('visibilitychange', () => {
    drawing = !document.hidden
    if (!drawing) save(s)
    if (drawing) {
      lastTick = performance.now()
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(tick)
    }
  })
  window.addEventListener('save-error', () => say('Không thể lưu vào bộ nhớ trình duyệt'))
  setInterval(() => {
    if (regrow(s)) {
      beds()
      save(s)
      say('Hoa vừa nở lại ngoài vườn')
    }
    const now = Date.now()
    let respawned = false
    for (const w of yard.wilds) {
      if (w.respawnAt && now >= w.respawnAt) {
        const next = flowers[Math.floor(Math.random() * flowers.length)]
        const pos = randomMeadowSpot(Math.random() * 1e6)
        yard.respawnWild(w, next.id, pos.x, pos.z)
        respawned = true
      }
    }
    if (respawned) {
      if (bench()) benchBackground()
      shade()
    }
  }, 700)
  function water() {
    if (!outside() || Math.hypot(feet.x - wellX, feet.z - wellZ) > 3.3 || blocked()) {
      navigate('GARDEN_VIEW', true, V(wellX, 1.09, wellZ))
      say('Chạm giếng hoặc nhấn E để lấy nước')
      return
    }
    s.water = 3
    wellTime = performance.now()
    wellSplashed = false
    vfx.wellSplash(wellSplashPos)
    sound('well')
    say('Đầy bình · Có thể tưới 3 khóm')
    commit()
  }
  window.addEventListener('pagehide', () => save(s))
  function advance(automatic = false) {
    if (!automatic) s.phaseSeconds = 0
    lastSecond = -1
    if (++s.phase > 2) {
      s.phase = 0
      s.day++
      Object.values(s.beds).forEach((b) => {
        if (b.ready || b.left === 0) {
          b.left = 5
          b.ready = 0
        }
      })
      beds()
    }
    lighting(s.phase)
    if (bench()) {
      benchBackground()
      save(s)
    } else commit()
    if (automatic) {
      say('Ngày ' + s.day + ' · ' + ['Sáng', 'Chiều', 'Tối'][s.phase])
    } else {
      sound('shop')
      hide()
    }
  }
  function progress(action: string, message: string, id?: string) {
    if (!recordAction(s.errand, action, id)) return say(message)
    const { goal, who } = currentErrand(s.errand)
    const count = s.errand.progress
    say(
      count === goal
        ? 'Hoàn thành · Gặp ' + who + ' để nhận thưởng'
        : message + ' · Nhiệm vụ ' + count + '/' + goal,
    )
  }
  function tendFlower(id: string) {
    let b = s.beds[id],
      was = b.left + b.ready
    const result = tend(s, id, tool)
    if (was !== b.left + b.ready) {
      progress(tool, result, id)
      sound(tool)
      beds()
      commit()
      const sp = species(id),
        idx = flowers.indexOf(sp),
        cluster = yard.clusters[idx]
      if (tool === 'cut') {
        vfx.cut(cluster.g.position, cluster.h, sp.primaryColorHex, sp.secondaryGradientHex)
        recoilTimes[idx] = performance.now()
      } else if (tool === 'water') {
        vfx.water(cluster.g.position, cluster.h)
        recoilTimes[idx] = performance.now()
      } else {
        vfx.feed(cluster.g.position, cluster.h)
      }
    } else say(result)
  }
  function changeStem(id: string, x?: number, y?: number, move = false) {
    const list = s.draft.stems
    if (!move && list.length >= 60) return say('Bình đã đủ 60 cành')
    if (!move && !s.stock[id]) return say('Ra vườn cắt thêm cành này nhé')
    const q = x != null && y != null ? point(x, y, neck) : undefined
    const stem = place(list, id, q, move ? chosen : undefined)
    if (move) {
      let prev = selected()
      if (!prev) return
      stem.twistRad = prev.twistRad
      Object.assign(prev, stem)
    } else {
      chosen = stem.instanceUid
      s.stock[id]--
      list.push(stem)
      sound('cut')
    }
    rebuild()
    commit()
  }
  function clear(all: boolean) {
    const list = s.draft.stems
    if (!list.length) return say('Bình đang trống')
    const id = chosen || list.at(-1)!.instanceUid
    s.draft.stems = list.filter((v) => {
      if (all || v.instanceUid === id) {
        s.stock[v.speciesId]++
        return false
      }
      return true
    })
    chosen = ''
    rebuild()
    commit()
  }
  function resetDesk() {
    s.angle = 0
    chosen = ''
    s.draft = empty()
    s.draft.mode = s.accepted ? 'order' : 'freeform'
  }
  function act(key: string) {
    const [a, arg] = key.split(':')
    switch (a) {
      case 'map':
        mapUI()
        break
      case 'gate':
        navigate('GARDEN_VIEW', true)
        faceGate()
        say('Cổng vườn · Nơi khách đến và rời làng')
        break
      case 'use':
        use()
        break
      case 'hide':
        hide()
        break
      case 'work':
        navigate('WORKBENCH_VIEW')
        break
      case 'exitBench':
        exitBench()
        break
      case 'trim': {
        const stem = selected()
        if (!stem || !bench()) return
        stem.leavesRemoved = !stem.leavesRemoved
        const branch = neck.children[s.draft.stems.indexOf(stem)]
        branch.getObjectByName('stem-foliage')!.visible = !stem.leavesRemoved
        shade()
        sound(stem.leavesRemoved ? 'cut' : 'shop')
        commit()
        break
      }
      case 'time':
        modal(
          'Nhịp ngày',
          '<p>Mỗi buổi kéo dài ' + phaseDuration / 60 + ' phút chơi. Đồng hồ tạm dừng khi mở hộp thoại hoặc ẩn trò chơi.</p>' +
            '<p>Còn ' + Math.ceil(phaseDuration - s.phaseSeconds) + ' giây đến ' +
            ['buổi chiều', 'buổi tối', 'sáng mai'][s.phase] +
            '. Những khóm đã tưới sẽ nở lại chậm nhất vào sáng mai. Đơn đang nhận vẫn được giữ.</p>' +
            btn('next', 'Chuyển buổi', 'next', 'active'),
        )
        break
      case 'next':
        advance()
        break
      case 'well':
        water()
        break
      case 'cut':
      case 'water':
      case 'feed':
        tool = a
        ui()
        say(
          {
            cut: 'Chọn khóm để cắt một cành',
            water: 'Chọn khóm đã cắt để tưới',
            feed: 'Chọn khóm đã tưới để hoa nở ngay',
          }[a],
        )
        break
      case 'market':
        modal(
          'Phân bón hữu cơ',
          '<p>Tưới nước rồi bón một phần phân để khóm nở ngay và cho thêm một cành. Bạn có ' +
            s.gold +
            ' xu.</p>' +
            btn('buy', 'Mua 3 phần · 15 xu', 'feed', 'active'),
        )
        break
      case 'buy':
        if (s.gold < 15) return say('Cần thêm xu từ bán hoa')
        s.gold -= 15
        s.food += 3
        hide()
        commit()
        say('Đã thêm 3 phần phân bón')
        break
      case 'book':
        bookUI(s)
        break
      case 'care':
        if (!s.beds[arg].left && !s.beds[arg].ready) tool = 'water'
        else if (s.beds[arg].ready) tool = 'feed'
        ui()
        tendFlower(arg)
        break
      case 'find': {
        mark = arg
        markUntil = performance.now() + 5100
        const cluster = yard.clusters[flowers.indexOf(species(arg))]
        navigate('GARDEN_VIEW', true, cluster.g.position.clone().add(V(0, cluster.h * 0.86)))
        tool = 'cut'
        ui()
        vfx.sparkle(cluster.g.position.clone().add(V(0, cluster.h)))
        say(species(arg).nameVi + ' · Còn ' + s.beds[arg].left + ' cành')
        break
      }
      case 'customer':
      case 'order':
        orderUI(s)
        break
      case 'guest':
      case 'errand':
        errandUI(s.errand, !!nearbyGuest())
        break
      case 'meet':
        navigate('GARDEN_VIEW', true)
        faceGuest(guests.center())
        say('Chạm vào ' + currentErrand(s.errand).who + ' hoặc nhấn E khi đến gần')
        break
      case 'takeErrand':
        if (!nearbyGuest() || s.errand.active) return
        s.errand.active = true
        commit()
        sound('earn')
        errandUI(s.errand, true)
        break
      case 'reward': {
        if (!nearbyGuest()) return
        const reward = claimReward(s.errand)
        if (!reward) return
        s.gold += reward
        vfx.sparkle(guests.center().clone())
        guests.leave()
        hide()
        commit()
        sound('earn')
        say('Đã nhận thưởng · +' + reward + ' xu')
        break
      }
      case 'animal': {
        const reply = animals.greet(+arg, feet)
        if (!reply) return say('Hãy đến gần hơn để chào')
        progress('greet', reply)
        if (currentErrand(s.errand).action === 'greet' && s.errand.active) commit()
        break
      }
      case 'skipGuide':
      case 'showGuide':
        s.guide = a === 'showGuide'
        hide()
        commit()
        break
      case 'accept':
        s.accepted = true
        s.draft.mode = 'order'
        visitors.syncOrder(s.order, true)
        commit()
        hide()
        sound('earn')
        say(bench() ? 'Đã nhận đơn' : 'Đã nhận đơn · Xem yêu cầu tại bàn cắm')
        break
      case 'deliver': {
        const deliveredBouquet = structuredClone(s.draft)
        const gain = deliver(s)
        if (!gain) return orderUI(s)
        visitors.onDelivered(deliveredBouquet, s.order)
        chosen = ''
        hide()
        rebuild()
        commit()
        navigate('SHOP_VIEW')
        sound('earn')
        vfx.sparkle(V(0, 2.1, shopZ(2.44)))
        say('Khách đã nhận hoa · +' + gain + ' xu')
        break
      }
      case 'place':
        if (!s.draft.stems.length) return say('Hãy thêm vài cành trước')
        if (s.shelf.length >= 2) {
          shelfUI(s)
          return
        }
        s.shelf.push(s.draft)
        resetDesk()
        shelves()
        rebuild()
        commit()
        navigate('SHOP_VIEW')
        say('Tác phẩm đã lên kệ')
        break
      case 'shelf':
        shelfUI(s)
        break
      case 'edit': {
        let item = s.shelf.splice(+arg, 1)[0]
        if (s.draft.stems.length) s.shelf.push(s.draft)
        s.draft = item
        s.draft.mode = s.accepted ? 'order' : 'freeform'
        chosen = ''
        s.angle = 0
        shelves()
        rebuild()
        commit()
        navigate('WORKBENCH_VIEW')
        break
      }
      case 'sell': {
        let gain = s.shelf.splice(+arg, 1)[0].stems.length * 3 + 8
        s.gold += gain
        shelves()
        commit()
        hide()
        sound('earn')
        say('Đã bán · +' + gain + ' xu')
        break
      }
      case 'sound':
        s.music = !s.music
        commit()
        hide()
        sound('shop')
        break
      case 'settings':
        modal(
          'Tùy chỉnh',
          btn('sound', s.music ? 'Tắt âm thanh' : 'Mở âm thanh', s.music ? 'sound' : 'mute') +
          (bench() ? '' : btn('showGuide', 'Hướng dẫn làm đơn hoa', 'book')) +
          '<p>Chất lượng hình ảnh</p>' +
            ['BALANCED', 'HIGH', 'ULTRA_AAA']
              .map((v, i) =>
                btn('quality:' + v, ['Gọn nhẹ', 'Cao', 'Tối đa'][i], '', s.tier === v ? 'active' : ''),
              )
              .join('') +
            '<p>WASD để đi, Shift để chạy, kéo chuột hoặc dùng phím mũi tên để nhìn. F khóa chuột, H ẩn hoặc hiện giao diện, Esc thả chuột, E tương tác. Trên điện thoại, dùng cần bên trái và vuốt để nhìn. Chọn Bản đồ hoặc Sổ tay để tới bất kỳ loài hoa nào. Chạm vào hoa trong vườn để cắt. Tưới khóm sau khi hái và bón phân nếu muốn hoa nở ngay.</p><p>Ở bàn cắm, kéo cành từ giỏ, kéo nền để xoay và chọn bông để chỉnh. Lăn chuột để phóng to. Nhấp đúp trên bàn cắm để đặt lại góc nhìn.</p><small>Tiến trình tự lưu trong trình duyệt này.</small>',
        )
        break
      case 'quality':
        s.tier = arg as QualityTier
        quality(s.tier)
        if (bench()) benchBackground()
        commit()
        hide()
        break
      case 'undo':
        clear(false)
        break
      case 'clear':
        if (s.draft.stems.length)
          modal(
            'Cất hết vào giỏ?',
            '<p>Bạn sẽ nhận lại toàn bộ cành trên bàn.</p>' +
              btn('return', 'Cất vào giỏ', 'undo', 'active'),
          )
        else say('Bình đang trống')
        break
      case 'return':
        clear(true)
        hide()
        break
      case 'photo':
        if (s.draft.stems.length) {
          photo()
          sound('cut')
          say('Đã chụp ảnh có dấu tiệm')
        } else say('Bình đang trống')
        break
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target as Element,
      action = el.closest<HTMLElement>('[data-act]')?.dataset.act
    if (action) {
      tip.style.display = 'none'
      act(action)
      if (blocked()) stop()
    }
    if (el === panel) hide()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!blocked() && bench() && narrowBench.matches && !$('#arrange').hidden && !e.repeat) {
        $('#doneAdjust').click()
        return
      }
      if (!blocked() && bench() && !e.repeat && !document.body.classList.contains('immersive'))
        exitBench()
      hide()
      document.body.classList.remove('immersive')
    }
    if (
      e.code === 'KeyH' &&
      !(e.target instanceof HTMLInputElement) &&
      !blocked() &&
      !e.repeat &&
      !e.ctrlKey &&
      !e.altKey
    )
      document.body.classList.toggle('immersive')
  })
  document.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement,
      c = selected()
    if (el.id === 'container') {
      s.draft.containerId = el.value
      s.draft.wrapId = +el.value > 2 ? el.value : null
    } else if (c && el.id === 'length') c.length = +el.value
    else if (c && el.id === 'twist') c.twistRad = +el.value
    else return
    rebuild()
    save(s)
  })
  // Only nearby beds participate in picking. Use a generous volume around the foliage
  // so stems can still be tended after the final bloom has been harvested.
  function find(x: number, y: number): string {
    const ray = cast(x, y)
    if (bench()) return ray.intersectObjects(neck.children, true).find(hit => hit.object.visible)?.object.userData.uid ?? ''
    const hit = V()
    let distance = outside() ? 3.75 : 5.23,
      id = ''
    function box(key: string, pos: T.Vector3, w: number, h: number, d: number) {
      const point = ray.ray.intersectBox(new T.Box3().setFromCenterAndSize(pos, V(w, h, d)), hit)
      if (!point) return
      const gap = ray.ray.origin.distanceTo(point)
      if (gap < distance) {
        id = key
        distance = gap
      }
    }
    const visitorHit = visitors.getHitCenter()
    if (visitorHit && outside() !== inRotunda(visitorHit.x, visitorHit.z))
      box('order', visitorHit, 0.95, 1.85, 0.95)
    if (outside()) {
      box('errand', guests.center(), 0.78, 1.96, 0.78)
      box('well', V(wellX, 1.16, wellZ), 2.08, 2.53, 1.98)
      box('market', V(toolsOrigin.x + 0.14, 0.32, toolsOrigin.z + 0.28), 1.3, 0.65, 1.09)
      box(
        'work',
        V(outdoorBench.x, 0.9, outdoorBench.z),
        outdoorBench.w + 0.2,
        1.8,
        outdoorBench.d + 0.3,
      )
      const headSphere = new T.Sphere(V(), 0.14)
      const stemSphere = new T.Sphere(V(), 0.13)
      const midPt = V()
      for (let ci = 0; ci < plots.length; ci++) {
        const p = plots[ci]
        if ((p.x - feet.x) ** 2 + (p.z - feet.z) ** 2 > 4.35 ** 2) continue
        const cluster = yard.clusters[ci]
        const origin = cluster.g.position
        const bed = s.beds[p.id]
        const center = origin.clone().add(V(0, p.h * 0.86))
        // The book/map targets the heart of the patch, including cut stems.
        if (
          ray.ray.distanceSqToPoint(center) < 0.0144 &&
          center.distanceTo(camera.position) < Math.min(2.3, distance + 1.32)
        ) {
          if (tool === 'cut' && bed.left > 0) {
            const k0 = cluster.alive[0] ? 0 : cluster.alive.findIndex(Boolean)
            if (k0 >= 0) return 'pick:bed:' + p.id + ':' + k0
          }
          return p.id
        }
        headSphere.radius = Math.max(0.14, size(p.id) * 0.92)
        for (let k = 0; k < cluster.alive.length; k++) {
          if (!cluster.alive[k]) continue
          headSphere.center.copy(cluster.heads[k]).add(origin)
          if (ray.ray.intersectSphere(headSphere, hit)) {
            const gap = ray.ray.origin.distanceTo(hit)
            if (gap < distance) {
              distance = gap
              id = tool === 'cut' ? 'pick:bed:' + p.id + ':' + k : p.id
            }
          }
          midPt.copy(cluster.bases[k]).lerp(cluster.heads[k], 0.55).add(origin)
          stemSphere.center.copy(midPt)
          if (ray.ray.intersectSphere(stemSphere, hit)) {
            const gap = ray.ray.origin.distanceTo(hit)
            if (gap < distance) {
              distance = gap
              id = tool === 'cut' ? 'pick:bed:' + p.id + ':' + k : p.id
            }
          }
        }
        if (!bed.left) box(p.id, V(p.x, origin.y + p.h * 0.4, p.z), 1.42, p.h, 1.42)
      }
      for (let wi = 0; wi < yard.wilds.length; wi++) {
        const w = yard.wilds[wi]
        if (w.left <= 0 || (w.x - feet.x) ** 2 + (w.z - feet.z) ** 2 > 4.35 ** 2) continue
        const origin = w.g.position
        headSphere.radius = Math.max(0.14, size(w.id) * 0.92)
        for (let k = 0; k < w.alive.length; k++) {
          if (!w.alive[k]) continue
          headSphere.center.copy(w.heads[k]).add(origin)
          if (ray.ray.intersectSphere(headSphere, hit)) {
            const gap = ray.ray.origin.distanceTo(hit)
            if (gap < distance) {
              distance = gap
              id = 'pick:wild:' + wi + ':' + k
            }
          }
          midPt.copy(w.bases[k]).lerp(w.heads[k], 0.55).add(origin)
          stemSphere.center.copy(midPt)
          if (ray.ray.intersectSphere(stemSphere, hit)) {
            const gap = ray.ray.origin.distanceTo(hit)
            if (gap < distance) {
              distance = gap
              id = 'pick:wild:' + wi + ':' + k
            }
          }
        }
      }
      return animals.pick(ray.ray, distance) || id
    } else {
      box('book', V(1.13, 1.09, shopZ(2.53)), 0.81, 0.22, 0.69)
      box('shelf', V(2.84, 1.46, shopZ(1.78)), 1.75, 2.84, 0.89)
    }
    return id
  }
  function description(id: string) {
    if (bench()) {
      const stem = s.draft.stems.find(c => c.instanceUid === id)
      return stem ? species(stem.speciesId).nameVi + ' · Chọn cành' : ''
    }
    if (id.startsWith('animal:')) return 'Chào · ' + animals.label(+id.slice(7))
    if (id.startsWith('pick:bed:')) {
      const [, , sp] = id.split(':')
      return 'Hái · ' + species(sp).nameVi + ' (' + s.beds[sp].left + ')'
    }
    if (id.startsWith('pick:wild:')) {
      const [, , wi] = id.split(':')
      const w = yard.wilds[+wi]
      return w && w.left > 0 ? 'Hái · ' + species(w.id).nameVi + ' dại (' + w.left + ')' : ''
    }
    if (outside() && s.beds[id]) {
      const plant = species(id),
        bed = s.beds[id]
      const action = bed.ready
        ? 'Đang dưỡng nụ'
        : !bed.left
          ? 'Cần tưới'
          : tool === 'cut'
            ? 'Cắt'
            : tool === 'water'
              ? 'Tưới'
              : 'Bón'
      return action + ' · ' + plant.nameVi + ' (' + bed.left + ')'
    }
    return (
      (
        {
          well: 'Múc nước giếng',
          market: 'Phân bón',
          work: 'Bàn cắm hoa ngoài vườn',
          shelf: 'Kệ hoa',
          book: 'Sổ tay',
          order: 'Trò chuyện · ' + visitors.currentName(),
          errand: 'Trò chuyện · ' + currentErrand(s.errand).who,
        } as Record<string, string>
      )[id] || ''
    )
  }
  const blocked = () => panel.classList.contains('open')
  function interact(id: string) {
    if (!id || blocked()) return
    if (outside() && id.startsWith('pick:bed:')) {
      const [, , spId, kStr] = id.split(':')
      const k = +kStr
      const b = s.beds[spId]
      const sp = species(spId)
      const idx = flowers.indexOf(sp)
      const cluster = yard.clusters[idx]
      const was = b.left + b.ready
      const result = tend(s, spId, 'cut')
      if (was !== b.left + b.ready) {
        if (cluster && k >= 0 && k < cluster.alive.length) {
          cluster.alive[k] = false
        }
        if (b.left <= 0 && cluster) cluster.alive.fill(false)
        progress('cut', result, spId)
        sound('cut')
        beds()
        commit()
        if (cluster) {
          const localHead = cluster.heads[k] ?? V(0, cluster.h, 0)
          const cutPos = V(
            cluster.g.position.x + localHead.x,
            cluster.g.position.y,
            cluster.g.position.z + localHead.z,
          )
          vfx.cut(cutPos, localHead.y, sp.primaryColorHex, sp.secondaryGradientHex)
          recoilTimes[idx] = performance.now()
        }
      } else say(result)
      return
    }
    if (outside() && id.startsWith('pick:wild:')) {
      const [, , wiStr, kStr] = id.split(':')
      const w = yard.wilds[+wiStr]
      const k = +kStr
      if (!w || w.left <= 0 || !w.alive[k]) return
      w.alive[k] = false
      w.left--
      s.stock[w.id] = (s.stock[w.id] ?? 0) + 1
      sound('cut')
      const sp = species(w.id)
      const localHead = w.heads[k] ?? V(0, w.h, 0)
      const cutPos = V(w.g.position.x + localHead.x, w.g.position.y, w.g.position.z + localHead.z)
      vfx.cut(cutPos, localHead.y, sp.primaryColorHex, sp.secondaryGradientHex)
      progress('cut', '+1 ' + sp.nameVi.toLowerCase() + ' dại vào giỏ', w.id)
      yard.syncBush(w)
      if (w.left <= 0) {
        w.g.visible = false
        w.respawnAt = Date.now() + 9000 + Math.random() * 14000
      }
      commit()
      shade()
      return
    }
    if (outside() && s.beds[id]) tendFlower(id)
    else act(id)
    if (blocked()) stop()
  }
  function use() {
    if (!bench()) interact(find(innerWidth * 0.5, innerHeight * 0.5))
  }
  let lastHint = -100
  function walkFrame(t: number) {
    if (bench()) {
      benchElev = T.MathUtils.clamp(benchElev, -0.3, 1.34)
      studioCamera(benchElev, benchZoom, OUTDOOR_BENCH_CENTER)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      return
    }
    frame(t, blocked())
    const isOut = !inRotunda(feet.x, feet.z)
    if (outside() !== isOut) {
      mode = isOut ? 'GARDEN_VIEW' : 'SHOP_VIEW'
      ui()
      sound(isOut ? 'garden' : 'shop')
      tip.style.display = 'none'
      shade()
    }
    if (t - lastHint < 85 && $('#hint').dataset.checked) return
    lastHint = t
    const hint = $('#hint'),
      id = find(innerWidth * 0.5, innerHeight * 0.5)
    const touch = matchMedia('(pointer: coarse), (max-width: 800px)').matches
    hint.classList.toggle('usable', !!id)
    hint.dataset.checked = '1'
    hint.textContent = id ? (touch ? '' : 'E · ') + description(id) : ''
    $('#reticle').classList.toggle('ready', !!id)
    if (isOut) {
      const area = (feet.x < 0 ? 0 : 1) + (feet.z < -13.9 ? 2 : 0)
      $('#zone').textContent =
        Math.hypot(feet.x - gate.x, feet.z - gate.z) < 7 ? 'Cổng vườn' : feet.z > 7.64
          ? 'Sân trước tiệm'
          : feet.z > 0
            ? 'Quanh hiên tiệm'
            : Math.abs(feet.x) < 1.52
              ? 'Đồng hoa'
              : quarters[area] + ' · ' + (1 + area * 20) + '–' + (20 + area * 20)
    }
    for (let j = 0; j < plots.length; j++) {
      const p = plots[j],
        d = (p.x - feet.x) ** 2 + (p.z - feet.z) ** 2
      const cl = yard.clusters[j]
      const visible = d < (s.tier === 'BALANCED' ? 18 : 34) ** 2
      cl.g.visible = visible
      if (visible) {
        const mesh = cl.flowers
        // A clump extends beyond its centre. Its nearest stems stay detailed in every preset.
        const near = (s.tier === 'BALANCED' ? 2.16 : 2.82) + (mesh.userData.lod === 0 ? 0.35 : 0)
        const middle = (s.tier === 'BALANCED' ? 4.36 : 6.7) + (mesh.userData.lod === 1 ? 0.52 : 0)
        const lod = d < near * near ? 0 : d < middle * middle ? 1 : 2
        if (mesh.userData.lod !== lod) {
          mesh.geometry = head(p.id, lod)
          cl.foliage.geometry = plotLeaves(p.id, lod)
          cl.stems.geometry = fieldStem(p.id, lod, cl.foliage.geometry)
          mesh.userData.lod = lod
        }
      }
    }
    const wildCutoffSq = (s.tier === 'BALANCED' ? 18 : 34) ** 2
    for (let j = 0; j < yard.wilds.length; j++) {
      const w = yard.wilds[j]
      if (w.left <= 0) {
        w.g.visible = false
        continue
      }
      const d = (w.x - feet.x) ** 2 + (w.z - feet.z) ** 2
      const visible = d < wildCutoffSq
      w.g.visible = visible
      if (visible) {
        const mesh = w.flowers
        const near = (s.tier === 'BALANCED' ? 2.16 : 2.82) + (mesh.userData.lod === 0 ? 0.35 : 0)
        const middle = (s.tier === 'BALANCED' ? 4.36 : 6.7) + (mesh.userData.lod === 1 ? 0.52 : 0)
        const lod = d < near * near ? 0 : d < middle * middle ? 1 : 2
        if (mesh.userData.lod !== lod) {
          mesh.geometry = head(w.id, lod)
          w.foliage.geometry = leaves(w.id, lod)
          w.stems.geometry = fieldStem(w.id, lod, w.foliage.geometry)
          mesh.userData.lod = lod
        }
      }
    }
  }

  let down:
      | undefined
      | {
          x: number
          y: number
          lastX: number
          lastY: number
          id: string
          moved: boolean
          stock: boolean
          pointer: number
        },
    hover = 0
  document.addEventListener('pointerdown', (e) => {
    if (bench() && narrowBench.matches && !blocked() && (e.target === canvas || (e.target as Element).closest('#basket'))) {
      if (!$('#arrange').hidden) $('#doneAdjust').click()
    }
    if (document.pointerLockElement === canvas) {
      if (e.button === 0) use()
      return
    }
    if (down || blocked()) return
    const item = (e.target as Element).closest<HTMLElement>('[data-flower]')
    if ((!item && e.target !== canvas) || item?.hasAttribute('disabled')) return
    const x = e.clientX,
      y = e.clientY
    tip.style.display = 'none'
    down = {
      x,
      y,
      lastX: x,
      lastY: y,
      id: item?.dataset.flower || find(x, y) || '',
      moved: false,
      stock: !!item,
      pointer: e.pointerId,
    }
    if (item) {
      const d = document.createElement('div')
      d.id = 'drag'
      d.style.left = x + 'px'
      d.style.top = y + 'px'
      d.append(item.querySelector('i')!.cloneNode(true))
      document.body.append(d)
    }
  })
  document.addEventListener('pointermove', (e) => {
    let x = e.clientX,
      y = e.clientY
    if (document.pointerLockElement === canvas || (down && down.pointer !== e.pointerId)) return
    if (!down) {
      if (e.target !== canvas || e.pointerType === 'touch') {
        tip.style.display = 'none'
        return
      }
      if (performance.now() - hover < 76) return
      hover = performance.now()
      const id = find(x, y)
      const text = description(id)
      canvas.style.cursor = id ? 'pointer' : 'grab'
      tip.style.display = text ? 'block' : 'none'
      if (text) {
        tip.textContent = text
        tip.style.left = Math.min(innerWidth - 231, x + 14) + 'px'
        tip.style.top = Math.max(8, y - 48) + 'px'
      }
      return
    }
    if (Math.hypot(x - down.x, y - down.y) > 6) down.moved = true
    if (!down.moved) return
    if (down.stock) {
      $('#drag').style.left = x + 'px'
      $('#drag').style.top = y + 'px'
    } else if (!bench()) pan((x - down.lastX) / innerWidth, (y - down.lastY) / innerHeight)
    else if (bench()) {
      if (!down.id) {
        const delta = (x - down.lastX) * 0.011
        motion.turn(delta)
        s.angle += delta
        studio.rotation.y = s.angle
        benchElev = T.MathUtils.clamp(benchElev + (y - down.lastY) * 0.0085, -0.3, 1.34)
      } else {
        const c = s.draft.stems.find((o) => o.instanceUid === down?.id)
        if (c) {
          chosen = c.instanceUid
          const q = point(x, y, neck)
          c.length = q.length()
          c.direction = q.normalize().toArray()
          rebuild()
        }
      }
    }
    down.lastX = x
    down.lastY = y
  })
  function drop(e: PointerEvent) {
    if (!down || down.pointer !== e.pointerId) return
    const { stock, moved, id } = down
    down = undefined
    document.getElementById('drag')?.remove()
    const x = e.clientX,
      y = e.clientY
    if (stock) {
      if (!moved) changeStem(id)
      else if (document.elementFromPoint(x, y) === canvas) changeStem(id, x, y)
      return
    }
    if (bench()) {
      if (id) {
        chosen = id
        if (moved && selected()) changeStem(selected()!.speciesId, x, y, true)
        else ui()
      } else {
        shade()
        save(s)
      }
    } else if (!moved && id) {
      interact(id)
    }
  }
  document.addEventListener('pointerup', drop)
  document.addEventListener('pointercancel', (e) => {
    if (down?.pointer !== e.pointerId) return
    down = undefined
    document.getElementById('drag')?.remove()
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (bench()) {
        benchZoom = T.MathUtils.clamp(benchZoom * Math.exp(-e.deltaY * 0.0012), 0.55, 2.85)
      } else if (mode !== 'SHOP_VIEW') {
        magnify(Math.exp(-e.deltaY * 0.001))
      }
    },
    { passive: false },
  )
  canvas.ondblclick = () => {
    if (bench()) {
      s.angle = 0
      studio.rotation.y = 0
      motion.reset()
      shade()
      benchElev = 0
      benchZoom = 1
      save(s)
      go(mode, true)
    }
  }
  inputs(use, blocked, () => say('Kéo trên màn hình để nhìn xung quanh'))
  lastTick = performance.now()
  tick(lastTick)
  if (!bench()) warmBench(studio, yard.gear, yard.well, visitors.group, shop3.interior)
  const splash = $('#start')
  splash.classList.add('ready')
  await Promise.allSettled(splash.getAnimations().map(animation => animation.finished))
  splash.remove()
}
