import * as T from 'three'
import { ivy } from './craft'
import { wrappingCabinet } from './plan'
import {
  PI,
  V,
  bar,
  box,
  brass,
  cyl,
  dark,
  group,
  oak,
  obj,
  orb,
  ring,
  tube,
  walnut,
} from './shapes'

const teal = 'w#38635a'

function shopSign(p: T.Group) {
  for (const x of [-0.39, 0.39]) {
    cyl(p, brass, x, 2.89, 0, 0.009, 0.32)
    ring(p, brass, x, 2.75, 0, 0.034, 0.008).rotation.x = 0
  }
  const g = group(p, 0, 2.61)
  const oval = cyl(g, dark, 0, 0, 0, 0.725, 0.08, 0.725, 64)
  oval.rotation.x = PI / 2
  oval.scale.z = 0.242
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 352
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#174439'
  ctx.fillRect(0, 0, 1024, 352)
  ctx.fillStyle = ctx.strokeStyle = '#ffe4a1'
  for (const pad of [10, 26]) {
    ctx.lineWidth = pad === 10 ? 9 : 3
    ctx.beginPath()
    ctx.ellipse(512, 176, 512 - pad, 176 - pad, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.font = 'italic bold 142px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText('FlowerLy', 512, 219, 650)
  for (const x of [135, 889]) {
    ctx.beginPath()
    ctx.moveTo(x, 146)
    ctx.lineTo(x + 15, 176)
    ctx.lineTo(x, 206)
    ctx.lineTo(x - 15, 176)
    ctx.fill()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const face = obj(g, new T.CircleGeometry(1, 64), new T.MeshBasicMaterial({ map }), 0, 0, 0.042)
  face.scale.set(0.705, 0.235, 1)
  face.castShadow = false
}

export function counterArch(p: T.Group) {
  const g = group(p, 0, 0, 2.07)
  for (const side of [-1, 1]) {
    const post = group(g, side * 1.59, 1)
    box(post, walnut, 0, 0.97, 0, 0.15, 1.94, 0.18, true)
    box(post, teal, 0, 0.76, 0.092, 0.09, 1.17, 0.014, true)
    for (const h of [0.08, 1.36]) {
      box(post, dark, 0, h, 0, 0.2, 0.15, 0.22, true)
      box(post, brass, 0, h, 0, 0.21, 0.019, 0.23, true)
    }
    for (const offset of [-0.055, 0.055]) box(post, brass, offset, 0.72, 0.092, 0.007, 1.12, 0.008)
    ivy(post, side * 0.02, 2.23, 0.13, side === 1 ? 0.98 : 0.77, 5)
  }
  const arch = new T.Shape()
  arch.moveTo(-1.68, 3.23)
  arch.lineTo(-1.68, 2.39)
  arch.absellipse(0, 2.39, 1.52, 0.63, PI, 0, true, 0)
  arch.lineTo(1.68, 2.39)
  arch.lineTo(1.68, 3.23)
  arch.closePath()
  obj(g, new T.ExtrudeGeometry(arch, { depth: 0.18, bevelEnabled: false }), teal, 0, 0, -0.09)
  for (const [y, color, radius] of [
    [2.39, walnut, 0.046],
    [2.46, brass, 0.01],
  ] as const) {
    tube(
      g,
      color,
      Array.from({ length: 25 }, (_, i) => {
        const t = (i * PI) / 24
        return [1.52 * Math.cos(t), y + 0.63 * Math.sin(t), 0.093]
      }),
      radius,
    )
  }
  box(g, dark, 0, 3.24, 0, 3.62, 0.12, 0.31, true)
  box(g, brass, 0, 3.18, 0, 3.54, 0.018, 0.27)
  for (const x of [-1.27, 1.27]) {
    const flower = group(g, x, 3, 0.099)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      orb(flower, brass, 0.08 * Math.cos(a), 0.08 * Math.sin(a), 0, 0.059, 0.02, 0.011).rotation.z =
        a
    }
    orb(flower, brass, 0, 0, 0, 0.025)
  }
  shopSign(g)
}

export function ribbonTools(g: T.Group) {
  box(g, '#456858', 0, 0.006, 0, 0.53, 0.012, 0.39, true)
  for (const [i, color] of ['#bd5564', '#f6bc73', '#648b95'].entries()) {
    const x = (i - 1) * 0.158
    const height = i === 1 ? 0.22 : 0.15
    cyl(g, color, x, height / 2 + 0.02, -0.08, 0.064, height)
    for (const y of [0.019, height + 0.02]) cyl(g, oak, x, y, -0.08, 0.076, 0.014)
    cyl(g, dark, x, height + 0.028, -0.08, 0.02, 0.004)
  }
  const scissors = group(g, 0, 0.027, 0.1)
  for (const s of [-1, 1]) {
    ring(scissors, brass, 0.109, 0, s * 0.044, 0.037, 0.007)
    bar(scissors, '@#bfcac6', V(0.084, 0, s * 0.021), V(-0.175, 0, -s * 0.031), 0.012, 0.002)
  }
  cyl(scissors, brass, 0, 0, 0, 0.013, 0.029)
}

export function wrappingStation(p: T.Group) {
  const { x, z, yaw, width, depth } = wrappingCabinet
  const g = group(p, x, 0, z)
  g.rotation.y = yaw
  box(g, teal, 0, 0.5, 0, width - 0.09, 0.87, depth - 0.09, true)
  for (const y of [0.08, 0.95]) box(g, walnut, 0, y, 0, width, 0.1, depth, true)
  box(g, brass, 0, 0.9, 0, width - 0.05, 0.018, depth - 0.05)
  for (let i = -2; i <= 2; i++) {
    for (let j = 0; j < 3; j++) {
      const drawer = group(g, i * 0.38, 0.25 + j * 0.25, 0.28)
      box(drawer, oak, 0, 0, 0, 0.354, 0.218, 0.041, true)
      box(drawer, brass, 0, 0.041, 0.025, 0.152, 0.066, 0.012)
      box(drawer, '#ffedbd', 0, 0.041, 0.033, 0.131, 0.046, 0.005)
      orb(drawer, brass, 0, -0.036, 0.05, 0.031)
    }
  }
  const top = group(g, 0, 1)
  for (let i = 0; i < 2; i++) {
    const gift = group(top, -0.11, 0.104 + i * 0.21)
    gift.rotation.y = i ? -0.23 : 0.08
    const w = 0.62 - i * 0.13
    const ribbon = i ? '#ad4757' : '#f7c578'
    box(gift, i ? '#f8d3aa' : '#537773', 0, 0, 0, w, 0.2, 0.38, true)
    box(gift, ribbon, 0, 0, 0, w + 0.006, 0.205, 0.044)
    box(gift, ribbon, 0, 0, 0, 0.048, 0.208, 0.387)
    if (i)
      for (const side of [-1, 1]) {
        const loop = ring(gift, ribbon, side * 0.067, 0.149, 0, 0.062, 0.011)
        loop.rotation.set(0, 0, side * 0.41)
        loop.scale.y *= 0.51
      }
  }
  return top
}
