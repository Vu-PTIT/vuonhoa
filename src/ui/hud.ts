import type { CameraViewMode } from '../contracts/types'
import { plots, quarters, rotunda, wellZ } from '../world/plan'
import { feet, yaw } from '../core/walk'
import { species, flowers, fold } from '../flowers/catalog'
import { orders, requirements, type Game } from '../gameplay/state'
import { currentErrand, type ErrandState } from '../gameplay/errands'
import { containers } from '../world/shop'
import { icon } from './icons'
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
export function drawHud(s: Game, mode: CameraViewMode, tool: string, chosen: string) {
  const garden = mode === 'GARDEN_VIEW',
    bench = mode === 'WORKBENCH_VIEW'
  const day = ['Sáng', 'Chiều', 'Tối'][s.phase]
  const [customer] = orders[s.order % orders.length]
  const { goal } = currentErrand(s.errand)
  const done = s.errand.progress >= goal
  const scroll = document.querySelector('.items')
  const left = scroll?.scrollLeft ?? 0,
    top = scroll?.scrollTop ?? 0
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
    'nav',
    btn('shop', 'Tiệm hoa', 'shop', !garden && !bench ? 'active' : '') +
      btn('garden', 'Đồng hoa', 'garden', garden ? 'active' : '') +
      btn('work', 'Bàn cắm', 'work', bench ? 'active' : ''),
  )
  if (!bench)
    html += bar(
      'quests',
      btn(
        'errand',
        done
          ? 'Nhận thưởng'
          : s.errand.active
            ? 'Việc vườn · ' + s.errand.progress + '/' + goal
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
  if (!bench) html += '<div id="reticle"></div><button id="hint" data-act="use"></button>'
  if (bench) {
    const sel = s.draft.stems.find((c) => c.instanceUid === chosen)
    html +=
      '<section id="basket" class="paper"><h3>Giỏ hoa</h3><input type="search" id="basketSearch" placeholder="Tìm trong giỏ…" aria-label="Tìm trong giỏ"><div class="items">' +
      flowers
        .slice()
        .sort((a, b) => Number(s.stock[b.id] > 0) - Number(s.stock[a.id] > 0))
        .map(
          (f) =>
            `<button data-flower="${f.id}" title="${f.nameVi}" aria-label="${f.nameVi}, còn ${s.stock[f.id]} cành" ${s.stock[f.id] ? '' : 'disabled'}>${tile(f.id)}<span>${f.nameVi}</span><b>${s.stock[f.id]}</b></button>`,
        )
        .join('') +
      '</div></section>'
    html +=
      '<section class="paper" id="arrange"><h3>' +
      (sel ? species(sel.speciesId).nameVi : 'Bàn cắm') +
      '</h3><small>' +
      s.draft.stems.length +
      ' / 60 cành</small>'
    html +=
      '<select aria-label="Bình và giấy gói" id="container">' +
      containers
        .map(
          (label, i) =>
            '<option ' +
            (Number(s.draft.containerId) === i ? 'selected' : '') +
            ' value="' +
            i +
            '">' +
            label +
            '</option>',
        )
        .join('') +
      '</select>'
    if (sel)
      html += btn(
        'trim',
        sel.leavesRemoved ? 'Gắn lại lá' : 'Bỏ lá',
        sel.leavesRemoved ? 'sprig' : 'cut',
        'trim',
      )
    else if (s.draft.stems.length)
      html += '<p class="stem-guide">Chọn một cành để chỉnh dáng hoặc bỏ lá.</p>'
    if (sel)
      html += `<label>Độ dài<input type="range" id="length" min=".4" max="1.58" step=".01" value="${sel.length}"></label><label>Hướng hoa<input type="range" id="twist" min="-3.15" max="3.15" step=".01" value="${sel.twistRad}"></label>`
    html +=
      '<div class="actions">' +
      btn('undo', 'Rút cành', 'undo') +
      btn('clear', 'Cất hết', 'close') +
      '</div>' +
      btn('order', s.accepted ? 'Giao hoa' : 'Đơn hoa', 'mail') +
      btn('place', 'Trưng kệ', 'shelf', 'active') +
      btn('photo', 'Lưu ảnh', 'photo') +
      '</section>'
    html +=
      '<div id="hint">Kéo nền để xoay bình · Kéo hoa để đổi vị trí · Cuộn để thu phóng · Nhấp đúp để đặt lại</div>'
  }
  hud.innerHTML = html
  if (bench) {
    const input = $('#basketSearch') as HTMLInputElement
    const filter = () => {
      document
        .querySelectorAll<HTMLElement>('[data-flower]')
        .forEach(
          (b) =>
            (b.hidden = !searchData[species(b.dataset.flower!).no - 1].includes(
              fold(basketQuery).trim(),
            )),
        )
    }
    input.value = basketQuery
    input.oninput = () => {
      basketQuery = input.value
      filter()
    }
    filter()
    $('.items').scrollTo(left, top)
  }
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
  else buttons = btn('garden', 'Ra đồng hoa', 'garden', 'active')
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
  modal(
    'Thư của ' + who,
    '<blockquote>“' +
      story +
      '”</blockquote>' +
      requirements(s)
        .map(
          ({ id, n, have }) =>
            `<div class="row">${tile(id)}${species(id).nameVi}<b>${have} / ${n} cành</b></div>`,
        )
        .join('') +
      '<p>Khách luôn nhận hoa và tặng thêm 30 xu khi đủ các cành trên.</p>' +
      (!s.accepted
        ? btn('accept', 'Nhận đơn', 'mail', 'active')
        : btn('work', 'Bàn cắm', 'work') +
          (s.draft.stems.length ? btn('deliver', 'Giao bình hiện tại', 'mail', 'active') : '')),
  )
}
const searchData = flowers.map((f) =>
  fold(
    [f.no, f.nameVi, f.full, f.latin, f.nameEn, quarters[Math.floor((f.no - 1) / 20)]].join(' '),
  ),
)
let filter = '',
  section = -1,
  basketQuery = ''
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
      btn('shop', 'Tiệm hoa', 'shop'),
  )
  let minX = -32,
    maxX = 32,
    minZ = -35,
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
    `<span title="Tiệm hoa tròn" style="position:absolute;left:${toX(rotunda.cx)}%;top:${toY(rotunda.cz)}%;transform:translate(-50%,-50%);width:34px;height:34px;border-radius:50%;background:#f7e4bc;border:2px solid #7d4f2d;color:#4f2e17;font:700 10px/30px sans-serif;text-align:center;pointer-events:none;box-shadow:0 2px 6px #3a231044">Tiệm</span>` +
    `<span title="Giếng đá" style="position:absolute;left:${toX(0)}%;top:${toY(wellZ)}%;transform:translate(-50%,-50%);width:20px;height:20px;border-radius:50%;background:#6eb3c4;border:2px solid #285666;color:#fff;font:700 9px/16px sans-serif;text-align:center;pointer-events:none">G</span>`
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
