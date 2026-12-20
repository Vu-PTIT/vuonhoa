import type { Bouquet3DData, PlacedStem3D, QualityTier } from '../contracts/types'
import { flowers, species } from '../flowers/catalog'
import { size } from '../flowers/plant'
import { V } from '../world/shapes'
import { Vector3, MathUtils } from 'three'
import { newErrand, type ErrandState } from './errands'
type Order = [string, string, Record<string, number>]
export const orders: Order[] = [
  [
    'Cô Mai',
    'Hôm nay là kỷ niệm ngày cưới của cô. Cho cô một bó hồng đỏ điểm vài cành baby nhé.',
    { rose: 3, baby: 2 },
  ],
  [
    'Bác Tư',
    'Cháu gái bác mai đi thi. Bác muốn tặng cháu chút nắng và niềm tin.',
    { sun: 3, silver: 1 },
  ],
  [
    'Chị Hạ',
    'Phòng đọc mới mở cần một bình hoa thật dịu, như mây và trời xanh.',
    { hydra: 2, daisy: 3 },
  ],
  [
    'Anh Sơn',
    'Mẹ anh thích cẩm chướng hồng. Thêm vài ngọn dương xỉ nữa nhé.',
    { pink: 4, fern: 2 },
  ],
  [
    'Cô Liên',
    'Mình gửi bạn cũ một chút hương đồng sau bao năm xa làng.',
    { lav: 3, stat: 2, daisy: 2 },
  ],
  ['Bà Sen', 'Bà muốn chúc đôi trẻ thật nhiều may mắn.', { lis: 3, baby: 3 }],
  ['Chú An', 'Mang mùa xuân vào nhà giúp chú với, có tulip thì tuyệt.', { tulip: 5, silver: 2 }],
  ['Chị Vân', 'Góc học của con chị cần một chút sắc tím yên bình.', { lav: 2, lis: 2, stat: 2 }],
  [
    'Thầy Nam',
    'Lũ học trò cũ sắp ghé thăm. Giúp thầy cắm một bình nắng vàng nhé.',
    { sun: 2, daisy: 4, fern: 1 },
  ],
  ['Chị Thảo', 'Chị cần một bó hoa cảm ơn cô y tá chăm mẹ.', { hydra: 2, pink: 2, baby: 1 }],
  ['Bác Nghĩa', 'Tặng bác gái chút rực rỡ của ngày mới nào.', { rose: 2, tulip: 3, silver: 2 }],
  ['Em Linh', 'Em sẽ mang hoa đi dự lễ tốt nghiệp cùng các bạn.', { rose: 3, sun: 1, stat: 3 }],
]
// Keep the original twelve requests in their existing order for old saves.
for (let i = 0; i < flowers.length; i += 4) {
  const [a, b, c, d] = flowers.slice(i, i + 4)
  const guest = ['Cô Cúc', 'Chú Bình', 'Chị Hạnh', 'Bác Đào', 'Anh Minh'][(i / 4) % 5]
  orders.push([
    guest,
    'Cho mình một bình có ' +
      a.nameVi.toLowerCase() +
      ' làm điểm nhấn. Kết hợp với ba loại này nhé.',
    { [a.id]: 2, [b.id]: 1, [c.id]: 1, [d.id]: 1 },
  ])
}
export type Bed = { left: number; ready: number }
interface Game {
  day: number
  phase: number
  phaseSeconds: number
  gold: number
  water: number
  food: number
  order: number
  accepted: boolean
  guide: boolean
  errand: ErrandState
  stock: Record<string, number>
  beds: Record<string, Bed>
  draft: Bouquet3DData
  shelf: Bouquet3DData[]
  music: boolean
  tier: QualityTier
  angle: number
}
export function empty(): Bouquet3DData {
  return { id: crypto.randomUUID(), stems: [], containerId: '0', wrapId: null, mode: 'freeform' }
}
export function endpoint(s: PlacedStem3D) {
  return V(...s.direction).multiplyScalar(s.length)
}
export function place(stems: PlacedStem3D[], id: string, desired?: Vector3, uid?: string) {
  const i = stems.length
  const role = species(id).role
  const a = i * 2.399963
  const baseR = Math.min(0.76, 0.132 * Math.sqrt(i + 0.55))
  const r = role === 'foliage' ? Math.min(0.84, baseR * 1.12 + 0.08) : baseR
  const domeY =
    role === 'line' || role === 'filler'
      ? 1.05 - r * 0.34
      : role === 'foliage'
        ? 0.78 - r * 0.44
        : 0.92 - r * 0.45
  const q = desired?.clone() ?? V(r * Math.cos(a), domeY, r * Math.sin(a))
  const limit = () => {
    q.y = MathUtils.clamp(q.y, 0.3, 1.46)
    q.x = MathUtils.clamp(q.x, -0.94, 0.94)
    q.z = MathUtils.clamp(q.z, -0.88, 0.88)
  }
  limit()
  // Gently tighten inter-stem nesting as bouquet density scales up to 60 stems
  const density =
    stems.length > 22 ? MathUtils.lerp(0.8, 0.54, Math.min(1, (stems.length - 22) / 38)) : 0.8
  for (let round = 0; round < 12; round++) {
    for (const c of stems) {
      if (c.instanceUid === uid) continue
      const d = q.clone().sub(endpoint(c)),
        gap = (size(id) + size(c.speciesId)) * density
      if (d.length() < gap) {
        if (d.length() < 0.0001) d.set(Math.cos(i * 2.4), 0.14, Math.sin(i * 2.4))
        q.addScaledVector(d.normalize(), (gap - q.distanceTo(endpoint(c))) * 0.78)
        limit()
      }
    }
  }
  const stem: PlacedStem3D = {
    instanceUid: uid ?? crypto.randomUUID(),
    speciesId: id,
    length: q.length(),
    direction: q.normalize().toArray(),
    twistRad: Math.atan2(q.x, Math.max(0.27, q.z)) * 0.46,
  }
  return stem
}
export function fresh(): Game {
  const draft = empty()
  for (const [id, x, y, z] of [
    ['rose', 0, 0.86, 0.26],
    ['pink', -0.39, 0.78, 0.1],
    ['hydra', 0.414, 0.67, 0.123],
    ['rose', 0.218, 1.04, -0.14],
    ['daisy', -0.234, 1.07, -0.085],
    ['tulip', -0.53, 0.934, -0.162],
    ['baby', -0.211, 0.584, 0.383],
    ['baby', 0.3, 0.812, 0.4],
    ['silver', -0.61, 0.54, -0.09],
    ['silver', 0.51, 0.79, -0.243],
    ['lav', -0.14, 0.889, -0.42],
    ['fern', 0.451, 0.41, 0.371],
    ['rose', -0.017, 0.58, -0.39],
    ['rose', 0.05, 0.536, 0.44],
    ['daisy', -0.54, 0.539, 0.296],
    ['pink', 0.405, 0.383, 0.37],
    ['baby', 0.58, 0.726, -0.048],
    ['daisy', -0.167, 0.812, 0.455],
  ] as [string, number, number, number][])
    draft.stems.push(place(draft.stems, id, V(x, y, z)))
  return {
    day: 1,
    phase: 0,
    phaseSeconds: 0,
    gold: 80,
    water: 0,
    food: 3,
    angle: 0,
    order: 0,
    accepted: false,
    guide: true,
    errand: newErrand(),
    draft,
    shelf: [],
    music: true,
    tier: innerWidth < 800 ? 'BALANCED' : 'HIGH',
    stock: Object.fromEntries(flowers.map((f) => [f.id, f.form === 'classic' ? 2 : 0])),
    beds: Object.fromEntries(flowers.map((f) => [f.id, { left: 5, ready: 0 }])),
  }
}
let db: IDBDatabase | undefined
function upgrade(s: Game): Game {
  s.phaseSeconds ??= 0
  s.errand ??= newErrand()
  s.guide ??= s.order === 0
  for (const f of flowers) {
    s.stock[f.id] ??= 0
    s.beds[f.id] ??= { left: 5, ready: 0 }
  }
  return s
}
export async function load(): Promise<Game> {
  try {
    db = await new Promise<IDBDatabase>((yes, no) => {
      let o = indexedDB.open('tiem-hoa-som-mai', 1)
      o.onupgradeneeded = () => o.result.createObjectStore('game')
      o.onsuccess = () => yes(o.result)
      o.onerror = no
    })
    return await new Promise<Game>((yes, no) => {
      const r = db!.transaction('game').objectStore('game').get('save')
      r.onsuccess = () => yes(upgrade(r.result ?? fresh()))
      r.onerror = no
    })
  } catch {
    return upgrade(JSON.parse(localStorage.getItem('sommai') ?? 'null') ?? fresh())
  }
}
export function save(s: Game) {
  if (!db) {
    localStorage.setItem('sommai', JSON.stringify(s))
    return
  }
  const tx = db.transaction('game', 'readwrite')
  tx.objectStore('game').put(s, 'save')
  tx.onabort = () => window.dispatchEvent(new Event('save-error'))
  // Begin committing immediately, even when a navigation follows the action.
  tx.commit?.()
}
export function orderProgress(s: Game) {
  const need = orders[s.order % orders.length][2]
  const counts = new Map<string, number>()
  for (const { speciesId } of s.draft.stems) counts.set(speciesId, (counts.get(speciesId) ?? 0) + 1)
  const items = Object.entries(need).map(([id, n]) => ({
    id,
    n,
    have: counts.get(id) ?? 0,
  }))
  const total = items.reduce((sum, item) => sum + item.n, 0)
  const matched = items.reduce((sum, item) => sum + Math.min(item.have, item.n), 0)
  const extra = s.draft.stems.length - matched
  const missing = items.find(({ id, n, have }) => have + s.stock[id] < n)
  const other = [...counts].filter(([id]) => !need[id])
  const reward = 42 + Math.min(24, total * 2)
  return { items, total, missing, extra, other, reward, ready: matched === total && !extra }
}
export function deliver(s: Game) {
  const { ready, reward } = orderProgress(s)
  if (!s.accepted || !ready) return 0
  s.gold += reward
  s.guide = false
  s.accepted = false
  s.order++
  s.draft = empty()
  s.angle = 0
  return reward
}
export function regrow(s: Game) {
  let changed = false
  for (const b of Object.values(s.beds))
    if (b.ready && Date.now() >= b.ready) {
      b.ready = 0
      b.left = 5
      changed = true
    }
  return changed
}
export function tend(s: Game, id: string, tool: string) {
  const b = s.beds[id],
    f = species(id)
  if (tool === 'cut') {
    if (!b.left) return b.ready ? 'Khóm đang dưỡng nụ' : 'Hãy tưới nước để hoa nở lại'
    if (b.ready) return 'Khóm đang dưỡng nụ'
    b.left--
    s.stock[id]++
    return '+1 ' + f.nameVi.toLowerCase() + ' vào giỏ'
  }
  if (b.left >= 5) return 'Khóm đã nở rộ'
  if (tool === 'water') {
    if (b.ready) return 'Đã tưới khóm này'
    if (!s.water) return 'Chạm giếng đá để lấy nước'
    s.water--
    b.ready = Date.now() + f.regrowSecondsWithWater * 1000
    return 'Đã tưới · ' + f.regrowSecondsWithWater + ' giây nữa nở lại'
  }
  if (!b.ready) return 'Tưới nước trước khi bón phân'
  if (!s.food) return 'Chạm bao phân phía trên để mua thêm'
  s.food--
  b.left = 6
  b.ready = 0
  return 'Nở rộ · Thêm một cành thưởng'
}
export type { Game }
