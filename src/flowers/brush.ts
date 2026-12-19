import { CanvasTexture, RepeatWrapping } from 'three'

// A tile of tapered washes, split into finer bristles as the brush lifts.
// Every petal uses a different window into this strip, from root to tip.
export function brushStrip() {
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 1024)
  const h = (canvas.height = 512)
  const ctx = canvas.getContext('2d')!
  let seed = 725
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, w, h)
  function pass(count: number, width: number, reach: number, opacity: number) {
    for (let i = 0; i < count; i++) {
      const x = w * rand(),
        y = h * rand()
      const length = reach * (0.38 + rand()) * (rand() < 0.5 ? -1 : 1)
      const bend = (rand() - 0.5) * length * 0.11
      const r = width * (0.42 + rand())
      ctx.fillStyle = rand() > 0.49 ? '#fff' : '#000'
      const brush = new Path2D(),
        fibres = new Path2D()
      const mark = (path: Path2D, u: number, v: number, b: number, len: number) => {
        path.moveTo(u, v)
        path.bezierCurveTo(
          u - b,
          v + len * 0.15,
          u - b + bend,
          v + len * 0.56,
          u + bend * 0.82,
          v + len,
        )
        path.bezierCurveTo(u + b * 0.4 + bend, v + len * 0.59, u + b, v + len * 0.27, u, v)
      }
      mark(brush, x, y, r, length)
      for (let k = 0; k < 7; k++)
        mark(
          fibres,
          x + (rand() - 0.5) * r * 1.72,
          y + length * rand() * 0.17,
          0.55 + r * rand() * 0.1,
          length * (0.49 + 0.62 * rand()),
        )
      const alpha = opacity * (0.44 + 0.55 * rand())
      for (const offset of [0, x < w / 2 ? w : -w]) {
        if (offset && Math.min(x, w - x) > 2 * r + Math.abs(bend)) continue
        ctx.setTransform(1, 0, 0, 1, offset, 0)
        ctx.globalAlpha = alpha
        ctx.fill(brush)
        ctx.globalAlpha = opacity * 0.78
        ctx.fill(fibres)
      }
    }
  }
  pass(100, 62, 326, 0.48)
  pass(310, 17, 157, 0.45)
  pass(790, 4, 84, 0.38)
  const map = new CanvasTexture(canvas)
  map.wrapS = RepeatWrapping
  return map
}
