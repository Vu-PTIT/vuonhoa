import * as T from 'three'

const tau = 2 * Math.PI
type Brush = CanvasRenderingContext2D

function surface(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}

function texture(ctx: Brush) {
  const map = new T.CanvasTexture(ctx.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.wrapS = T.RepeatWrapping
  return map
}

// Seed surface variation independently of garden generation.
function grain(ctx: Brush, amount: number, fibres: boolean) {
  const { width, height } = ctx.canvas
  let seed = 2879
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  for (let i = 0; i < amount; i++) {
    ctx.fillStyle = i % 2 ? '#fffbed46' : '#27132330'
    const x = random() * width,
      y = random() * height
    if (fibres && i % 3 === 0) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(random() * Math.PI)
      ctx.fillRect(0, 0, 2 + random() * 16, 0.8)
      ctx.restore()
    } else ctx.fillRect(x, y, random() * 3, 1 + random())
  }
}

function leaf(ctx: Brush, x: number, y: number, a: number, size: number, ink: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(a)
  ctx.scale(size, size)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(-23, -27, -13, -44, 5, -67)
  ctx.bezierCurveTo(9, -46, 28, -22, 0, 0)
  ctx.fillStyle = ink
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(-5, -19, 4, -56)
  ctx.stroke()
  ctx.restore()
}

function blossom(ctx: Brush, x: number, y: number, r: number, petals: number, colors: string[]) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r / 100, r / 100)
  for (let layer = 0; layer < colors.length; layer++) {
    ctx.fillStyle = colors[layer]
    ctx.rotate(0.28)
    for (let j = 0; j < petals; j++) {
      ctx.rotate(tau / petals)
      const w = 330 / petals
      ctx.beginPath()
      ctx.moveTo(0, -5)
      ctx.bezierCurveTo(-w, -32, -w, -92, -w * 0.36, -97)
      ctx.quadraticCurveTo(0, -91, w * 0.39, -99)
      ctx.bezierCurveTo(w, -94, w, -33, 0, -5)
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-5, -22)
      ctx.quadraticCurveTo(2, -62, 0, -85)
      ctx.stroke()
    }
    ctx.scale(0.73, 0.73)
  }
  ctx.fillStyle = ctx.strokeStyle
  ctx.beginPath()
  ctx.arc(0, 0, 29, 0, tau)
  ctx.fill()
  ctx.restore()
}

function border(ctx: Brush, y: number, n: number, ink: string, clay: boolean) {
  ctx.save()
  ctx.translate(0, y)
  ctx.strokeStyle = ctx.fillStyle = ink
  ctx.lineWidth = 3
  for (const d of [-1, 1]) {
    ctx.fillRect(0, d * 32, 2048, 6)
    ctx.fillRect(0, d * 43, 2048, 2)
  }
  const w = 2048 / n
  for (let j = 0; j < n; j++) {
    const x = j * w
    ctx.beginPath()
    ctx.moveTo(x, 24)
    if (clay) {
      ctx.lineTo(x + w / 2, -24)
      ctx.lineTo(x + w, 24)
    } else {
      ctx.quadraticCurveTo(x + w / 2, -58, x + w, 24)
      ctx.quadraticCurveTo(x + w / 2, 7, x, 24)
    }
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x + w / 2, 3, 5, 0, tau)
    ctx.fill()
  }
  ctx.restore()
}

export function paintGlaze(ctx: Brush, k: number) {
  const ink = ['#f8d998', '#1d497f', '#f2cc8b'][k]
  const clay = k === 2
  const colors = [
    ['#277f78', '#8cc4a2', '#925634'],
    ['#92bace', '#5183b0', '#c2d7db'],
    ['#ac4b2d', '#552c25'],
  ][k]
  grain(ctx, clay ? 43000 : 9500, false)
  ctx.strokeStyle = ctx.fillStyle = ink
  ctx.lineWidth = 3.1
  ctx.lineCap = 'round'
  for (const y of [34, 53, 82, 231, 814, 924, 945]) ctx.fillRect(0, y, 2048, y % 2 ? 4 : 7)
  border(ctx, 170, clay ? 24 : 32, ink, clay)
  border(ctx, 865, clay ? 32 : 40, ink, clay)
  const n = k === 1 ? 4 : 6,
    w = 2048 / n
  for (let j = 0; j <= n; j++) {
    ctx.save()
    ctx.translate(j * w, 535)
    if (clay) {
      ctx.fillStyle = '#69332a'
      ctx.beginPath()
      ctx.arc(0, 0, 148, 0, tau)
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(0, 0, 133, 0, tau)
      ctx.stroke()
      blossom(ctx, 0, 0, 110, 8, colors)
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.scale(1, side)
        for (let t = -2; t <= 2; t++) leaf(ctx, t * 39, -162, t * 0.41, 1.08, ink)
        ctx.restore()
      }
    } else {
      const cobalt = k === 1
      ctx.beginPath()
      ctx.moveTo(-w / 2, 225)
      ctx.bezierCurveTo(w / 2, 188, -w / 2, -45, 78, -212)
      ctx.bezierCurveTo(168, -268, 158, -135, 101, -183)
      ctx.stroke()
      for (let t = 0; t < 5; t++) {
        const x = -w * 0.5 + 33 * t,
          y = 217 - 18 * t - 4 * t * t
        leaf(ctx, x, y, t % 2 ? 1.83 : -0.74, 1.18, colors[t % 2])
        leaf(ctx, 16 + t * 20, -134 - t * 14, t % 2 ? 1.56 : -0.7, 0.88, colors[1])
      }
      blossom(ctx, 0, -31, cobalt ? 158 : 117, cobalt ? 7 : 13, colors)
      blossom(ctx, w * 0.39, 109, cobalt ? 71 : 43, 6, colors.slice(1))
      for (let t = 0; t < 10; t++) {
        ctx.beginPath()
        ctx.arc(-118 + 19 * Math.sin(t), -108 - t * 11, 3 + (t % 4), 0, tau)
        ctx.fill()
      }
    }
    ctx.restore()
  }
}

// Each sheet uses its own UVs, so the printing and the hem follow every crease.
const stocks = new Map<number, T.CanvasTexture>()
export function wrappingStock(id: number) {
  if (stocks.has(id)) return stocks.get(id)!
  const c = surface(768, 768)
  const satin = id === 5
  const ivory = id === 3
  const edge = ivory ? '#b18546' : satin ? '#fff0c2' : '#ffebb3'
  const wash = c.createLinearGradient(0, 0, 0, 768)
  wash.addColorStop(0, ivory ? '#fff2ce' : satin ? '#ffc5cc' : '#deb280')
  wash.addColorStop(0.53, ivory ? '#f5e0ba' : satin ? '#ed8c9e' : '#c18a55')
  wash.addColorStop(0.73, ivory ? '#b59975' : satin ? '#b45970' : '#885430')
  wash.addColorStop(1, ivory ? '#ffeac7' : satin ? '#ef9aa7' : '#cb9a63')
  c.fillStyle = wash
  c.fillRect(0, 0, 768, 768)
  grain(c, satin ? 4100 : 19000, !satin)
  c.strokeStyle = c.fillStyle = edge
  c.lineWidth = 2
  for (const inset of [3, 14]) {
    c.lineWidth = inset === 3 ? 6 : 2
    c.strokeRect(inset, inset, 768 - 2 * inset, 768 - 2 * inset)
  }
  for (let j = 0; j < 16; j++) {
    c.save()
    c.translate(24 + 48 * j, 32)
    c.rotate(Math.PI / 4)
    c.fillRect(-4, -4, 8, 8)
    c.restore()
  }
  for (let row = 0; row < 4; row++)
    for (let j = 0; j < 5; j++) {
      c.save()
      c.translate(66 + j * 140 + (row % 2) * 50, 105 + row * 117)
      c.rotate(j % 2 ? 0.5 : -0.51)
      c.globalAlpha = 0.64
      if (satin) blossom(c, 0, 0, 16, 5, ['#ffe7df'])
      else {
        c.beginPath()
        c.moveTo(0, 42)
        c.quadraticCurveTo(-5, 0, 1, -24)
        c.stroke()
        for (let t = 0; t < 4; t++) leaf(c, -2, 30 - t * 13, t % 2 ? -0.89 : 0.91, 0.4, edge)
        leaf(c, 0, -15, 0.17, 0.43, edge)
      }
      c.restore()
    }
  const map = texture(c)
  stocks.set(id, map)
  return map
}

let silk: T.CanvasTexture
export function ribbonWeave() {
  if (silk) return silk
  const c = surface(256, 128)
  c.fillStyle = '#fcf9f4'
  c.fillRect(0, 0, 256, 128)
  for (let j = 0; j < 128; j += 2) {
    c.fillStyle = j % 4 ? '#aa978638' : '#fffefc77'
    c.fillRect(0, j, 256, 1)
  }
  for (const y of [5, 119]) {
    c.fillStyle = '#897062'
    c.fillRect(0, y, 256, 4)
  }
  return (silk = texture(c))
}
