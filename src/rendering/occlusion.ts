import * as T from 'three'
import { stones, treeSpots, wellX, wellZ, ground } from '../world/plan'

// Store contact, canopy shade, and terrain height in a single world-space field.
// This keeps the shadows coherent across the custom foliage and stone shaders.
export function occlusionField() {
  const n = 1024
  const rgba = new Uint8Array(n * n * 4)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / 16 - 32,
        z = (j + 0.5) / 16 - 40
      const at = (i + j * n) * 4
      rgba[at + 2] = Math.round((ground(x, z) + 1.5) * 28)
      rgba[at + 3] = 255
    }
  function occlude(x: number, z: number, r: number, channel: number, strength: number) {
    const cx = (x + 32) * 16,
      cz = (z + 40) * 16,
      w = r * 16
    for (let j = Math.max(0, Math.floor(cz - w)); j <= Math.min(n - 1, cz + w); j++) {
      for (let i = Math.max(0, Math.floor(cx - w)); i <= Math.min(n - 1, cx + w); i++) {
        const t = ((i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2) / (w * w)
        const k = (i + j * n) * 4 + channel
        rgba[k] = Math.max(rgba[k], Math.round(255 * strength * Math.max(0, 1 - t) ** 2))
      }
    }
  }
  for (const { x, z, scale } of treeSpots) {
    occlude(x, z, 3 * scale, 0, 0.86)
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4
      occlude(x - 2.56 + Math.cos(a) * 3.25, z + 2.7 + Math.sin(a) * 3.25, 4.65 * scale, 1, 0.85)
    }
  }
  for (const [x, z, r] of stones) occlude(x - 0.15 * r, z + 0.18 * r, r * 1.98, 0, 0.89)
  occlude(wellX, wellZ, 2.55, 0, 0.89)
  const texture = new T.DataTexture(rgba, n, n)
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}
