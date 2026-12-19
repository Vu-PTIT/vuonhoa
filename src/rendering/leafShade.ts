import { CanvasTexture, RepeatWrapping } from 'three'

// A tile of overlapping sprays for the fine penumbra beneath the canopy.
// Draw once, in linear light. Mip levels give softer edges at longer distances.
export function leafShade() {
  const canvas = document.createElement('canvas')
  const size = 1024
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = ctx.strokeStyle = 'black'
  let seed = 883
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 146; i++) {
    const group = new Path2D()
    const twigs = new Path2D()
    const x = random() * size,
      y = random() * size
    const yaw = -0.68 + 1.76 * random()
    for (let j = -2; j <= 2; j++) {
      const a = yaw + j * 0.61
      const length = 52 + random() * 82
      const dx = Math.cos(a),
        dy = Math.sin(a)
      twigs.moveTo(0, 0)
      twigs.quadraticCurveTo(dx * length * 0.65, dy * length * 0.33, dx * length, dy * length)
      for (let k = 0; k < 9; k++) {
        const t = 0.23 + k * 0.095
        const cx = dx * length * t * (1.3 - 0.3 * t)
        const cy = dy * length * t * (0.66 + 0.34 * t)
        const angle = a + (k % 2 ? 1 : -1) * (0.4 + random())
        const r = 12 + 24 * random()
        const u = r * Math.cos(angle),
          v = r * Math.sin(angle)
        group.moveTo(cx, cy)
        group.quadraticCurveTo(cx + 0.4 * u - 0.42 * v, cy + 0.4 * v + 0.42 * u, cx + u, cy + v)
        group.quadraticCurveTo(cx + 0.5 * u + 0.34 * v, cy + 0.5 * v - 0.34 * u, cx, cy)
      }
    }
    for (let u = x - size; u < size + 180; u += size) {
      for (let v = y - size; v < size + 180; v += size) {
        if (u < -180 || v < -180) continue
        ctx.setTransform(1, 0, 0, 1, u, v)
        ctx.fill(group)
        ctx.stroke(twigs)
      }
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}
