import source from '../../docs/cac-loai-hoa-pho-bien-toan-cau.md?raw'
import type { FlowerSpecies3DSpec } from '../contracts/types'

// One profile per catalogue number. Columns are stable save key, growth form,
// whorl or cluster count, two pigments, radius in cm and suggested mood.
const traits = `
rose classic 62 e62653 ff8994 24 Tình yêu
mum double 51 f7a70b fff495 21 Trường thọ
tulip classic 10 ea4070 ffb689 16 Lời thương
lily lily 6 ffb28f fff9e2 26 Thanh khiết
pink classic 48 fd6782 ffc9b0 21 Kính yêu
gerbera ray 34 e52b28 ff8458 21 Vui tươi
moth orchid 4 f6a3bd fff9fc 24 Thanh nhã
lis classic 32 9260c4 f4c7ff 21 May mắn
baby classic 5 fff0dc ffffff 20 Thuần khiết
hydra classic 6 4662cf 9fddff 29 Biết ơn
peony double 39 e34883 ffd4de 27 Phú quý
ranunculus double 45 f47142 ffd886 19 Duyên dáng
anemone ray 8 963b92 edb7ff 19 Mong chờ
austin double 37 e98055 ffdcba 23 Lãng mạn
dahlia double 42 a81541 ff6490 25 Kiêu hãnh
calla spathe 1 f0ce72 fffde3 21 Tinh khôi
valley bell 7 e7dbb8 fffef6 20 Hạnh phúc
pea sweet 5 ad419b ffb2cf 19 Tạm biệt
lilac spire 16 74308e dba1fe 24 Hồi ức
dancing orchid 7 ff9320 fff63e 22 Rộn ràng
cymbidium orchid 5 bbbb34 fcf49c 25 Sang trọng
mokara orchid 6 ef3311 ffab33 22 Nồng nhiệt
dendro orchid 6 932087 f8c4fc 24 Đồng hành
vanda orchid 3 3c2da3 ad9cff 26 Tự do
gardenia double 14 f1c475 fffff6 21 Dịu dàng
sun classic 33 ef7408 ffdc24 26 Vững tin
narcissus trumpet 6 ffa114 fff572 17 Khởi đầu
amaryllis lily 6 a71c31 fe5a42 27 Tự hào
iris iris 6 442b99 a99aff 24 Hy vọng
hyacinth spire 15 213aab 8fbcff 22 Chân thành
freesia bell 6 e89417 fff999 21 Tình bạn
peru lily 6 f79431 ffb5bc 18 Gắn bó
daisy classic 22 ffe6bc fffef6 16 Trong trẻo
aster ray 24 7542a5 c896ff 16 Kiên nhẫn
straw double 31 f15b17 ffc548 17 Bền bỉ
zinnia double 26 d42259 ff82a0 20 Nhớ nhung
cosmos ray 8 bb1151 ff9fbd 17 Hài hòa
marigold double 49 f36b0b ffc427 19 Sung túc
cornflower ray 16 3523b7 629dff 15 Tin yêu
poppy ray 5 e65325 ffb244 21 An nhiên
delphinium spire 9 2535be 719dff 25 Phóng khoáng
snapdragon spire 10 e0444e ffac88 24 Can đảm
gladiolus bell 7 bf1238 ff7451 29 Chính trực
stock spire 13 973897 ffb4ed 23 Thủy chung
wax spray 10 c84061 ffacc6 23 Nhẫn nại
spirea spray 15 ffcfaf fffdf5 23 Mùa xuân
foxglove bell 9 c22c74 ffc0d5 25 Quyến rũ
astilbe plume 9 c93556 ffa3c6 26 Mơ mộng
ireland bell 8 409c43 cfe984 25 Thịnh vượng
liatris spire 17 8f1d97 f292ff 24 Mừng vui
veronica spire 19 5646ac 9999ff 21 Tin cậy
tuberose bell 9 d9d584 fffff5 23 Ngát hương
stat classic 5 73369c dc98ff 21 Bền lâu
caspia spray 19 6769c1 dbcaff 24 Nhẹ nhàng
solidago plume 7 e49906 ffe142 24 Cổ vũ
hypericum berries 9 ac1a26 ff6047 21 Bình an
billy globe 58 e29208 ffe11a 13 Hân hoan
holly globe 37 21478d 75baff 19 Độc lập
thistle globe 75 413d9e a695ef 18 Mạnh mẽ
scabiosa ray 18 61225b d283d5 19 Tương tư
ammi umbel 18 d7d791 fffff2 24 Nâng niu
yarrow umbel 14 ef9615 ffd642 21 Chữa lành
lav classic 6 7332ae b68aff 21 Bình yên
celosia fan 8 a00e2b ff4166 22 Thắm thiết
anthurium spathe 1 9f0b2e ff3541 23 Hiếu khách
bird bird 5 ff6b02 ffcb30 27 Bay cao
heliconia beak 6 b90612 ffbc0e 26 Phiêu lưu
ginger cone 21 b80c38 ff6362 24 Nhiệt huyết
king crown 22 ab3351 ffafbb 30 Uy nghi
pin globe 61 f53810 ffba1a 23 Sáng tạo
agapanthus umbel 13 3945ae 9ebaff 27 Chung tình
magnolia lily 9 e98eaa fff8ef 25 Cao quý
winterberry berries 16 ab0d16 ff431f 27 Đoàn viên
forsythia spray 12 f6a213 fff43d 26 Hứng khởi
silver classic 0 376e61 9fc5a5 25 Chở che
fern classic 0 26623c 9fc854 25 Sức sống
ruscus branch 11 174f32 6da544 26 Bền vững
monstera split 8 105a43 52a75f 33 Phát triển
olive branch 16 44604e b4c59a 26 Hòa bình
asparagus branch 18 4c853e aedf71 24 Mềm mại
`
  .trim()
  .split('\n')
const FORM_CURVATURE: Record<string, number> = {
  classic: 0.062,
  double: 0.058,
  ray: 0.072,
  lily: 0.056,
  orchid: 0.094,
  spathe: 0.086,
  bell: 0.088,
  sweet: 0.106,
  spire: 0.044,
  trumpet: 0.066,
  iris: 0.048,
  spray: 0.076,
  plume: 0.074,
  berries: 0.062,
  globe: 0.038,
  umbel: 0.064,
  fan: 0.046,
  bird: 0.038,
  beak: 0.042,
  cone: 0.032,
  crown: 0.034,
  branch: 0.088,
  split: 0.078,
}
const SPECIES_CURVATURE: Record<string, number> = {
  rose: 0.078,
  tulip: 0.118,
  pink: 0.074,
  lis: 0.098,
  baby: 0.088,
  hydra: 0.064,
  sun: 0.056,
  daisy: 0.088,
  stat: 0.074,
  lav: 0.084,
  silver: 0.106,
  fern: 0.112,
  poppy: 0.114,
  cosmos: 0.096,
  anemone: 0.086,
  ranunculus: 0.084,
  austin: 0.072,
  peony: 0.064,
  calla: 0.098,
  anthurium: 0.07,
  valley: 0.112,
  freesia: 0.104,
  gladiolus: 0.036,
  amaryllis: 0.03,
  hyacinth: 0.032,
  liatris: 0.03,
  delphinium: 0.038,
  lilac: 0.072,
  spirea: 0.102,
  moth: 0.108,
  dancing: 0.102,
  billy: 0.032,
  scabiosa: 0.088,
}
const FORM_SSS: Record<string, number> = {
  classic: 0.58,
  double: 0.62,
  ray: 0.64,
  lily: 0.62,
  orchid: 0.64,
  spathe: 0.48,
  bell: 0.66,
  sweet: 0.8,
  spire: 0.54,
  trumpet: 0.68,
  iris: 0.66,
  spray: 0.58,
  plume: 0.56,
  berries: 0.36,
  globe: 0.34,
  umbel: 0.62,
  fan: 0.42,
  bird: 0.44,
  beak: 0.4,
  cone: 0.38,
  crown: 0.42,
  branch: 0.32,
  split: 0.3,
}
const SPECIES_SSS: Record<string, number> = {
  rose: 0.68,
  tulip: 0.74,
  pink: 0.66,
  lis: 0.82,
  baby: 0.76,
  hydra: 0.68,
  sun: 0.54,
  daisy: 0.66,
  stat: 0.44,
  lav: 0.48,
  silver: 0.34,
  fern: 0.38,
  poppy: 0.82,
  cosmos: 0.78,
  ranunculus: 0.74,
  anemone: 0.72,
  peony: 0.7,
  austin: 0.68,
  valley: 0.74,
  freesia: 0.72,
  moth: 0.68,
  calla: 0.54,
  anthurium: 0.38,
  straw: 0.34,
}
const rows = source.split(/\r?\n/).filter((l) => /^\|\s*\d+\s*\|/.test(l))
if (rows.length !== 80 || traits.length !== 80) throw Error('Cần đủ 80 mục trong danh mục hoa')
export const flowers = traits.map((line, i) => {
  const [id, form, num, primary, secondary, cm, ...text] = line.split(' ')
  const [, number, name, en, latin, category] = rows[i]
    .split('|')
    .map((x) => x.replaceAll('*', '').trim())
  if (+number !== i + 1) throw Error('Sai số danh mục ' + number)
  const role: FlowerSpecies3DSpec['role'] =
    i >= 74
      ? 'foliage'
      : category.includes('chính')
        ? 'focal'
        : category.includes('tạo dáng')
          ? 'line'
          : category.includes('khối')
            ? 'mass'
            : 'filler'
  const nameVi = name.replace(/^Hoa /, '').split(/ \(| \//)[0]
  return {
    id,
    form,
    role,
    no: i + 1,
    nameVi,
    full: name,
    nameEn: en,
    latin,
    category,
    meaning: text.join(' '),
    petalLayers: +num,
    primaryColorHex: '#' + primary,
    secondaryGradientHex: '#' + secondary,
    radius: +cm / 100,
    stemCurvature: SPECIES_CURVATURE[id] ?? FORM_CURVATURE[form] ?? 0.06,
    subsurfaceStrength: SPECIES_SSS[id] ?? FORM_SSS[form] ?? 0.45,
    regrowSecondsWithWater: 22 + 2 * (i % 12),
  }
})
const lookup = new Map(flowers.map((f) => [f.id, f]))
export const species = (id: string) => lookup.get(id)!
export function upright(id: string) {
  return (
    ['lav', 'silver', 'fern'].includes(id) ||
    !['classic', 'double', 'ray', 'lily', 'trumpet', 'iris', 'globe', 'crown'].includes(
      species(id).form,
    )
  )
}
export const fold = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
