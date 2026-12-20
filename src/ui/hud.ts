import type { CameraViewMode } from '../contracts/types'
import { gate, plots, quarters, rotunda, wellX, wellZ } from '../world/plan'
import { feet, yaw } from '../core/walk'
import { species, flowers, fold } from '../flowers/catalog'
import { orders, orderProgress, type Game } from '../gameplay/state'
import { currentErrand, type ErrandState } from '../gameplay/errands'
import { containers } from '../world/shop'
import { icon } from './icons'
import { narrowBench } from '../core/benchLayout'
export const $ = (s: string) => document.querySelector<HTMLElement>(s)!
export const panel = $('#panel')
const hud = $('#hud')
let timer = 0
export function say(text: string) {
  const box = $('#toast')
  box.textContent = text
  box.classList.add('show')
  clearTimeout(timer)
  timer = window.setTimeout(() => box.classList.remove('show'), 2450)
}
export const btn = (act: string, label: string, img = '', cls = '', title = label) =>
  `<button type="button" class="${cls}" data-act="${act}" title="${title}" aria-label="${title}">${icon(img)}${label ? '<span>' + label + '</span>' : ''}</button>`
const control = (a: string, n: string, k: string) => btn(a, '', k, 'disc', n)
const tile = (id: string) =>
  `<i class="tile" style="--x:${(species(id).no - 1) % 10};--y:${Math.floor((species(id).no - 1) / 10)}"></i>`
const bar = (id: string, s: string) => '<div id="' + id + '" class="bar">' + s + '</div>'

function guide(s: Game, progress: ReturnType<typeof orderProgress>) {
  if (!s.guide) return ''
  const { ready, extra, missing } = progress
  let step = 1,
    action = 'order',
    title = 'Nhận đơn hoa'
  let detail = 'Mở thư của ' + orders[s.order % orders.length][0] + ' và chọn Nhận đơn.'
  if (s.accepted) {
    if (ready) {
      step = 3
      title = 'Giao hoa'
      detail = 'Đã đúng đơn. Mở thư và chọn Giao bình hiện tại để nhận xu.'
    } else if (missing) {
      step = 2
      action = 'find:' + missing.id
      title = 'Tìm ' + species(missing.id).nameVi
      detail =
        'Chạm khóm hoa hoặc nhấn E để cắt thêm ' +
        (missing.n - missing.have - s.stock[missing.id]) +
        ' cành.'
    } else {
      step = 2
      action = 'work'
      title = 'Đến bàn cắm'
      detail = extra
        ? 'Dùng Cất hết để trả hoa về giỏ, rồi chọn từng cành theo đơn.'
        : 'Chạm hoa trong giỏ để cắm. Đủ số cành từng loại thì chọn Giao hoa.'
    }
  }
  return `<aside id="guide"><button data-act="${action}"><b>${step}/3 · ${title}</b><span>${detail}</span></button>${control('skipGuide', 'Bỏ qua hướng dẫn', 'close')}</aside>`
}

function orderNote(s: Game, progress: ReturnType<typeof orderProgress>) {
  const { items, total, extra, ready } = progress
  const matched = s.draft.stems.length - extra
  const meter = 100 * matched / total
  const rows = items
    .map(
      ({ id, n, have }) =>
        `<span class="${have === n ? 'met' : have > n ? 'over' : ''}">${species(id).nameVi} <b>${have}/${n}${have === n ? ' ✓' : ''}</b></span>`,
    )
    .join('')
  return `<button id="orderNote" data-act="order" aria-live="polite">
    <strong>${icon('mail')}${orders[s.order % orders.length][0]} <b>${ready ? 'Giao hoa ✓' : matched + '/' + total}</b></strong>
    <i class="orderMeter" style="--progress:${meter}%"></i>
    ${rows}${extra ? `<span class="over">Thừa ${extra} cành</span>` : ''}
  </button>`
}

let basketPage = 0,
  byOrder = false,
  basketOrder = -1

function setupBasket(s: Game, progress: ReturnType<typeof orderProgress>) {
  const items = $('#basket .items')
  const tabs = $('#basket .filters')
  const page = $('#basket .pages')
  const tray = $('#basket')
  const foldTray = $('#foldTray')
  foldTray.onclick = () => {
    const folded = tray.classList.toggle('folded')
    foldTray.setAttribute('aria-expanded', String(!folded))
    foldTray.setAttribute('aria-label', folded ? 'Mở giỏ hoa' : 'Thu gọn giỏ hoa')
  }
  const requested = new Set(progress.items.map(({ id }) => id))
  const render = () => {
    const available = flowers.filter(f => byOrder ? requested.has(f.id) : s.stock[f.id] > 0)
    const limit = narrowBench.matches ? 4 : 6
    const pages = Math.max(1, Math.ceil(available.length / limit))
    basketPage = Math.min(pages - 1, Math.max(0, basketPage))
    const start = basketPage * limit
    items.innerHTML =
      available
        .slice(start, start + limit)
        .map((f) => {
          const count = s.stock[f.id]
          return `<button data-flower="${f.id}" title="${f.nameVi}" aria-label="${f.nameVi}, còn ${count} cành" ${count ? '' : 'disabled'}>${tile(f.id)}<span>${f.nameVi}</span><b>${count}</b></button>`
        })
        .join('') ||
      '<p>Giỏ trống. Hãy hái thêm hoa ngoài vườn.</p>'
    tabs
      .querySelectorAll('button')
      .forEach((b) =>
        b.setAttribute('aria-pressed', String((b.dataset.filter === 'order') === byOrder)),
      )
    page.hidden = pages === 1
    page.querySelector('span')!.textContent = basketPage + 1 + ' / ' + pages
    page
      .querySelectorAll('button')
      .forEach((b, i) => (b.disabled = i ? basketPage === pages - 1 : !basketPage))
  }
  tabs.onclick = (e) => {
    const button = (e.target as Element).closest('button')
    if (!button) return
    byOrder = button.dataset.filter === 'order'
    basketPage = 0
    render()
  }
  page.onclick = (e) => {
    const button = (e.target as Element).closest('button')
    if (!button) return
    basketPage += Number(button.dataset.step)
    render()
  }
  render()
}

function drawBench(s: Game, chosen: string, progress: ReturnType<typeof orderProgress>) {
  const order = s.accepted ? s.order : -1
  if (!$('#basket') || basketOrder !== order) {
    basketOrder = order
    byOrder = s.accepted
    basketPage = 0
  }
  const sel = s.draft.stems.find((c) => c.instanceUid === chosen)
  const ready = s.accepted && progress.ready
  const length = s.draft.stems.length
  const mobile = narrowBench.matches
  hud.dataset.bench = mobile ? 'phone' : 'desktop'
  const editing = mobile && !!$('#adjust[aria-expanded="true"]')
  const folded = mobile && !!$('#basket.folded')
  const stemTools =
    btn('undo', mobile ? 'Rút' : 'Rút cành', 'undo', '', 'Rút cành') +
    btn('clear', 'Cất hết', 'basket')
  const options = containers
    .map(
      (label, i) =>
        `<option value="${i}" ${i === Number(s.draft.containerId) ? 'selected' : ''}>${label}</option>`,
    )
    .join('')
  hud.innerHTML = `
    <header class="bar" id="studioBar">
      <button id="adjust" aria-controls="arrange" aria-expanded="${editing}" title="Chỉnh bình và cành">${icon('settings')}<span>Chỉnh</span></button>
      ${mobile ? stemTools : ''}
      ${btn('photo', 'Lưu ảnh', 'photo')}
      ${btn('place', 'Trưng kệ', 'shelf')}
      ${btn('order', ready ? 'Giao hoa' : 'Đơn hoa', 'mail', ready ? 'active' : '')}
    </header>
    ${btn('exitBench', '', 'close', 'exitBench', 'Thoát bàn cắm (Esc)')}
    <section id="basket" class="${folded ? 'folded' : ''}">
      ${s.accepted ? orderNote(s, progress) : ''}
      <div class="filters">${s.accepted ? '<button data-filter="order">Theo đơn</button><button data-filter="stock">Trong giỏ</button>' : '<strong>Giỏ hoa</strong>'}</div>
      <div class="browse">
        <div class="pages"><button data-step="-1" aria-label="Trang trước">${icon('next')}</button><span></span><button data-step="1" aria-label="Trang sau">${icon('next')}</button></div>
      </div>
      <button id="foldTray" aria-label="${folded ? 'Mở giỏ hoa' : 'Thu gọn giỏ hoa'}" aria-expanded="${!folded}">${icon('next')}<span>Giỏ hoa</span></button>
      <div class="items"></div>
    </section>
    <section class="paper" id="arrange" ${mobile && !editing ? 'hidden' : ''}>
      <div class="vessel"><label for="container">Bình hoa</label><small>${length} / 60 cành</small><button id="doneAdjust" aria-label="Đóng chỉnh sửa">${icon('close')}</button></div>
      <select aria-label="Bình và giấy gói" id="container">${options}</select>
      ${mobile ? '' : '<div class="stemTools">' + stemTools + '</div>'}
      ${
        sel
          ? `<div class="tuning"><strong>${species(sel.speciesId).nameVi}</strong>
        <label>Độ dài<input type="range" id="length" min=".4" max="1.58" step=".01" value="${sel.length}"></label>
        <label>Góc xoay<input type="range" id="twist" min="-3.15" max="3.15" step=".01" value="${sel.twistRad}"></label>
        ${btn('trim', sel.leavesRemoved ? 'Gắn lại lá' : 'Bỏ lá', sel.leavesRemoved ? 'sprig' : 'cut', 'trim')}
      </div>`
          : ''
      }
    </section>`
  setupBasket(s, progress)
  if (!mobile) return
  const adjust = $('#adjust')
  const toggleEdit = () => {
    const controls = $('#arrange')
    controls.hidden = !controls.hidden
    adjust.setAttribute('aria-expanded', String(!controls.hidden))
  }
  adjust.onclick = toggleEdit
  $('#doneAdjust').onclick = toggleEdit
}

export function drawHud(s: Game, mode: CameraViewMode, tool: string, chosen: string) {
  const garden = mode === 'GARDEN_VIEW',
    bench = mode === 'WORKBENCH_VIEW'
  const day = ['Sáng', 'Chiều', 'Tối'][s.phase]
  const [customer] = orders[s.order % orders.length]
  const progress = orderProgress(s)
  if (bench) return drawBench(s, chosen, progress)
  delete hud.dataset.bench
  const { goal } = currentErrand(s.errand)
  const done = s.errand.progress >= goal
  let html = bar(
    'time',
    btn(
      'time',
      'Ngày ' + s.day + ' · ' + day,
      ['sun', 'dusk', 'moon'][s.phase],
      '',
      'Sang buổi tiếp theo',
    ) + icon('next'),
  )
  html +=
    bar(
      'funds',
      btn('market', String(s.gold), 'coin', '', 'Mua phân bón') +
        btn('well', s.water + '/3', 'water', '', 'Đến giếng nước') +
        btn('market', String(s.food), 'feed', '', 'Kho phân bón'),
    ) +
    bar(
      'sound',
      control('sound', s.music ? 'Tắt âm thanh' : 'Mở âm thanh', s.music ? 'sound' : 'mute') +
        control('settings', 'Cài đặt', 'settings'),
    )
  html += bar(
    'quests',
    btn(
      'errand',
      done
        ? 'Nhận thưởng'
        : s.errand.active
          ? 'Việc ' + s.errand.progress + '/' + goal
          : 'Nhiệm vụ',
      'errand',
      !s.errand.active || done ? 'new' : '',
    ) +
      btn('order', s.accepted ? customer : 'Đơn hoa', 'mail', s.accepted ? '' : 'new') +
      btn('book', 'Sổ tay', 'book') +
      btn('shelf', 'Kệ hoa', 'shelf') +
      btn('map', 'Bản đồ', 'map'),
  )
  if (garden) {
    html += bar(
      'tools',
      btn('cut', 'Cắt', 'cut', tool === 'cut' ? 'active' : '') +
        btn('water', 'Tưới', 'water', tool === 'water' ? 'active' : '') +
        btn('feed', 'Bón', 'feed', tool === 'feed' ? 'active' : '') +
        btn('well', 'Múc nước', 'well'),
    )
    html += '<div id="zone"></div>'
  }
  html += '<div id="reticle"></div><button id="hint" data-act="use"></button>' + guide(s, progress)
  hud.innerHTML = html
}
export function modal(title: string, body: string) {
  panel.className = 'open'
  panel.innerHTML =
    '<section class="paper" role="dialog" aria-modal="true" aria-label="' +
    title +
    '">' +
    control('hide', 'Đóng', 'close') +
    '<h2>' +
    title +
    '</h2>' +
    body +
    '</section>'
}
export function hide() {
  panel.className = ''
  panel.replaceChildren()
}
export function errandUI(e: ErrandState, nearby: boolean) {
  const { who, request, action, flower, goal, reward } = currentErrand(e)
  const done = e.progress >= goal
  const label = flower
    ? 'Cắt ' + species(flower).nameVi
    : action === 'water'
      ? 'Tưới hoa'
      : action === 'feed'
        ? 'Bón phân'
        : 'Chào một con vật'
  const advice = flower
    ? 'Cành vừa cắt sẽ vào giỏ của bạn.'
    : action === 'water'
      ? 'Múc nước ở giếng, chọn Tưới rồi chạm vào khóm đã cắt.'
      : action === 'feed'
        ? 'Chọn Bón và chạm vào khóm đang được tưới.'
        : 'Chạm vào mèo, chó, thỏ hoặc chim dưới đất, hoặc hướng tâm ngắm vào chúng và nhấn E.'
  let buttons = ''
  if (!nearby && (!e.active || done)) buttons = btn('meet', 'Gặp ' + who, 'map', 'active')
  else if (!e.active) buttons = btn('takeErrand', 'Nhận nhiệm vụ', 'errand', 'active')
  else if (done) buttons = btn('reward', 'Nhận thưởng', 'coin', 'active')
  else if (flower) buttons = btn('find:' + flower, 'Đến khóm hoa', 'garden', 'active')
  else if (action === 'water') buttons = btn('well', 'Đến giếng', 'well', 'active')
  else buttons = btn('hide', 'Tiếp tục', 'garden', 'active')
  modal(
    who,
    '<blockquote>“' +
      (done ? 'Cảm ơn bạn đã giúp mình nhé. Đây là phần thưởng của bạn!' : request) +
      '”</blockquote><div class="row">' +
      (flower ? tile(flower) : icon(action === 'greet' ? 'errand' : action)) +
      label +
      '<b>' +
      e.progress +
      ' / ' +
      goal +
      '</b></div><p>' +
      (done ? '' : advice + ' ') +
      'Thưởng ' +
      reward +
      ' xu.</p>' +
      buttons,
  )
}
export function orderUI(s: Game) {
  const [who, story] = orders[s.order % orders.length]
  const { items, total, extra, other, ready, reward, missing } = orderProgress(s)
  const surplus = other.map(([id, count]) => count + ' ' + species(id).nameVi)
  const status = ready
    ? 'Bình đã đúng đơn.'
    : (extra ? 'Rút ' + extra + ' cành thừa. ' : '') +
      (surplus.length ? 'Ngoài đơn có ' + surplus.join(', ') + '. ' : '') +
      (missing
        ? 'Cần hái thêm ' +
          (missing.n - missing.have - s.stock[missing.id]) +
          ' cành ' +
          species(missing.id).nameVi +
          '.'
        : '')
  modal(
    'Thư của ' + who,
    '<blockquote>“' +
      story +
      '”</blockquote>' +
      `<p>Cắm đúng <b>${total} cành</b> theo danh sách, không thêm loại khác. Thưởng <b>${reward} xu</b>.</p><small>Trong bình / Khách cần</small>` +
      items
        .map(
          ({ id, n, have }) =>
            `<div class="row order-row">${tile(id)}<span>${species(id).nameVi}<small>Trong giỏ · ${s.stock[id]}</small></span><b class="${have > n ? 'over' : ''}">${have} / ${n} cành<small>${have === n ? 'Đủ ✓' : have > n ? 'Thừa ' + (have - n) : 'Thiếu ' + (n - have)}</small></b></div>`,
        )
        .join('') +
      (status ? '<p>' + status + '</p>' : '') +
      (!s.accepted
        ? btn('accept', 'Nhận đơn', 'mail', 'active')
        : ready
          ? btn('deliver', 'Giao bình hiện tại', 'mail', 'active')
          : btn('work', 'Bàn cắm', 'work', 'active') +
            (missing
              ? btn('find:' + missing.id, 'Tìm ' + species(missing.id).nameVi, 'garden')
              : '')),
  )
}
const searchData = flowers.map((f) =>
  fold(
    [f.no, f.nameVi, f.full, f.latin, f.nameEn, quarters[Math.floor((f.no - 1) / 20)]].join(' '),
  ),
)
let filter = '',
  section = -1
export function bookUI(s: Game) {
  modal(
    'Sổ tay mùa hoa',
    '<div class="directory"><input id="lookup" type="search" aria-label="Tìm trong sổ tay" placeholder="Tìm tên hoa, tên khoa học hoặc số…" autocomplete="off"><div class="regions"></div><small id="total"></small></div><div id="results"></div>',
  )
  const input = $('#lookup') as HTMLInputElement
  input.value = filter
  const list = () => {
    const shown = flowers.filter(
      (f, i) =>
        (section === -1 || Math.floor(i / 20) === section) &&
        searchData[i].includes(fold(filter).trim()),
    )
    $('#total').textContent = shown.length + ' / 80 loài · Chọn để đến gần hoa'
    $('#results').innerHTML =
      shown
        .map(
          (f) =>
            `<button class="row" data-act="find:${f.id}">${tile(f.id)}<span><strong>${f.no}. ${f.full}</strong><small>${f.nameEn} · ${f.meaning}</small></span><b>× ${s.stock[f.id]}</b></button>`,
        )
        .join('') || '<p>Không tìm thấy. Thử chọn tất cả khu hoặc gõ tên ngắn hơn.</p>'
  }
  function tabs() {
    $('.regions').innerHTML = ['Tất cả', ...quarters]
      .map(
        (n, i) =>
          '<button class="' +
          (i === section + 1 ? 'active' : '') +
          '" data-section="' +
          (i - 1) +
          '">' +
          n +
          '</button>',
      )
      .join('')
  }
  tabs()
  list()
  $('.regions').onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-section]')
    if (!b) return
    section = Number(b.dataset.section)
    tabs()
    list()
  }
  input.oninput = () => {
    filter = input.value
    list()
  }
}
export function mapUI() {
  modal(
    'Bản đồ vườn',
    '<p>80 loài hoa mọc tự nhiên khắp đồng cỏ 360° quanh tiệm. Chọn số loài hoa để tới gần.</p><div id="atlas" style="display:block;position:relative;height:360px;border-radius:16px;background:radial-gradient(circle at 50% 56%, #dcecc4 0%, #c6dfad 58%, #aed098 100%);border:1px solid #b5955d;overflow:hidden;margin:8px 0 10px"></div>' +
      btn('well', 'Giếng nước', 'well') +
      btn('gate', 'Cổng vườn', 'map') +
      btn('work', 'Bàn cắm', 'work'),
  )
  let minX = -32,
    maxX = 32,
    minZ = gate.z - 3,
    maxZ = 25
  for (const p of plots) {
    if (p.x - 2 < minX) minX = p.x - 2
    if (p.x + 2 > maxX) maxX = p.x + 2
    if (p.z - 2 < minZ) minZ = p.z - 2
    if (p.z + 2 > maxZ) maxZ = p.z + 2
  }
  const toX = (x: number) => Math.max(4, Math.min(96, ((x - minX) / (maxX - minX)) * 100))
  const toY = (z: number) => Math.max(4, Math.min(96, ((z - minZ) / (maxZ - minZ)) * 100))
  const landmarks =
    `<span style="position:absolute;left:${toX(gate.x)}%;top:${toY(gate.z)}%;transform:translate(-50%,-50%);background:#314353;color:#ffe0a1;font-size:11px;padding:2px 6px">Cổng</span>` +
    `<span title="Tiệm hoa FlowerLy" style="position:absolute;left:${toX(rotunda.cx)}%;top:${toY(rotunda.cz)}%;transform:translate(-50%,-50%);width:56px;height:34px;border-radius:18px;background:#f7e4bc;border:2px solid #7d4f2d;color:#4f2e17;font:700 10px/30px sans-serif;text-align:center;pointer-events:none;box-shadow:0 2px 6px #3a231044">FlowerLy</span>` +
    `<span title="Giếng đá" style="position:absolute;left:${toX(wellX)}%;top:${toY(wellZ)}%;transform:translate(-50%,-50%);width:20px;height:20px;border-radius:50%;background:#6eb3c4;border:2px solid #285666;color:#fff;font:700 9px/16px sans-serif;text-align:center;pointer-events:none">G</span>`
  const pins = plots
    .map(
      (p, i) =>
        `<button title="${i + 1}. ${species(p.id).nameVi}" data-act="find:${p.id}" style="position:absolute;left:${toX(p.x).toFixed(2)}%;top:${toY(p.z).toFixed(2)}%;transform:translate(-50%,-50%);width:22px;height:22px;padding:0;border-radius:50%;font-size:10px;line-height:20px;text-align:center;--pigment:${species(p.id).secondaryGradientHex}">${i + 1}</button>`,
    )
    .join('')
  $('#atlas').innerHTML =
    landmarks +
    pins +
    `<i id="you" style="left:${toX(feet.x).toFixed(2)}%;top:${toY(feet.z).toFixed(2)}%;transform:translate(-50%,-50%) rotate(${-yaw}rad)">▲</i>`
}

export function shelfUI(s: Game) {
  modal(
    'Kệ trưng bày',
    s.shelf
      .map(
        (a, i) =>
          `<h3>${containers[+a.containerId]} · ${a.stems.length} cành</h3><div class="row">${a.stems
            .slice(0, 6)
            .map((c) => tile(c.speciesId))
            .join('')}</div>` +
          btn('edit:' + i, 'Đổi với bàn', 'work') +
          btn('sell:' + i, 'Bán · ' + (a.stems.length * 3 + 8) + ' xu', 'coin', 'active'),
      )
      .join('') ||
      '<p>Kệ còn hai chỗ trống. Cắm một bình hoa rồi chọn “Trưng kệ” để bày tác phẩm ở đây.</p>' +
        btn('work', 'Tới bàn cắm', 'work', 'active'),
  )
}
