import type { BufferGeometry } from 'three'

// Bake the six axial visibility samples into the existing per-vertex cavity
// channel. Each cached bloom pays for this once, independent of how many
// times it's planted. Two-sided sheets need both the nearest and farthest
// surface along each axis, not a backface-culled shadow.
export function shadeFolds(g: BufferGeometry) {
  const p = g.getAttribute('position').array
  const n = g.getAttribute('normal').array
  const meta = g.getAttribute('aMeta').array
  const index = g.index!.array
  const count = p.length / 3
  const size = 96
  const bounds = [Infinity, Infinity, Infinity],
    extent = [-Infinity, -Infinity, -Infinity]
  for (let j = 0; j < p.length; j++) {
    const k = j % 3
    bounds[k] = Math.min(bounds[k], p[j])
    extent[k] = Math.max(extent[k], p[j])
  }
  const scale = (size - 2) / Math.max(0.001, ...extent.map((v, k) => v - bounds[k]))
  const mapped = new Float32Array(p.length)
  for (let i = 0; i < p.length; i++) mapped[i] = 0.5 + (p[i] - bounds[i % 3]) * scale
  const near = new Float32Array(size * size),
    far = new Float32Array(size * size)
  for (let z = 0; z < 3; z++) {
    const x = (z + 1) % 3,
      y = (z + 2) % 3
    near.fill(Infinity)
    far.fill(-Infinity)
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * 3,
        b = index[i + 1] * 3,
        c = index[i + 2] * 3
      const ax = mapped[a + x],
        ay = mapped[a + y],
        az = mapped[a + z]
      const bx = mapped[b + x],
        by = mapped[b + y],
        cx = mapped[c + x],
        cy = mapped[c + y]
      const dx = bx - ax,
        dy = by - ay,
        ex = cx - ax,
        ey = cy - ay
      const det = dx * ey - dy * ex
      if (Math.abs(det) < 1e-5) continue
      const right = Math.max(ax, bx, cx),
        bottom = Math.max(ay, by, cy)
      const left = Math.ceil(Math.min(ax, bx, cx))
      for (let row = Math.ceil(Math.min(ay, by, cy)); row <= bottom; row++) {
        for (let col = left; col <= right; col++) {
          const u = ((col - ax) * ey - (row - ay) * ex) / det
          const v = ((row - ay) * dx - (col - ax) * dy) / det
          if (u < 0 || v < 0 || u + v > 1) continue
          const depth = az + u * (mapped[b + z] - az) + v * (mapped[c + z] - az)
          const pixel = row * size + col
          near[pixel] = Math.min(near[pixel], depth)
          far[pixel] = Math.max(far[pixel], depth)
        }
      }
    }
    for (let i = 0; i < count; i++) {
      const j = i * 3,
        k = i * 2 + 1
      if (meta[k - 1] > 3.5) continue
      const dot = Math.abs(n[j + z])
      const pixel = Math.round(mapped[j + x]) + size * Math.round(mapped[j + y])
      const depth = mapped[j + z]
      // Avoid grazing self-shadowing from a sloped surface within one texel.
      const bias = 0.62 / Math.max(0.16, dot)
      const above = Math.min(1, Math.max(0, (far[pixel] - depth - bias) * 0.46))
      const below = Math.min(1, Math.max(0, (depth - near[pixel] - bias) * 0.46))
      const blocked = (above + below) * (0.06 + 0.21 * dot * dot) * (meta[k - 1] > 2.5 ? 0.55 : 1)
      meta[k] = Math.min(0.85, meta[k] + blocked * (1 - meta[k]))
    }
  }
  return g
}
