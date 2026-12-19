import * as T from 'three'
import { mat, TAU } from './shapes'

// Tapered tiles are laid in staggered courses. Each leading edge projects
// beyond its bed and returns downwards, casting a shadow on the next course.
export function slateRoof(top: number, bottom: number, height: number) {
  const pos: number[] = [],
    uv: number[] = [],
    rgb: number[] = [],
    idx: number[] = []
  const courses = 19
  const palette = [
    '#455354',
    '#5c6966',
    '#4a575a',
    '#4c6060',
    '#556363',
    '#536162',
    '#526260',
    '#475556',
  ].map((c) => new T.Color(c))
  for (let row = 0; row < courses; row++) {
    const count = Math.round((TAU * (top + ((bottom - top) * (row + 0.5)) / courses)) / 0.197)
    const pitch = TAU / count
    for (let i = 0; i < count; i++) {
      const seed = row * 618 + i * 167
      const tint = palette[Math.floor((0.5 + 0.499 * Math.sin(seed * 3.7)) * palette.length)]
      const theta = pitch * (i + row * 0.5)
      const lap = 0.14 + 0.028 * Math.sin(seed)
      const start = pos.length / 3
      for (let j = 0; j < 5; j++) {
        const along = [0, 0.31, 0.95, 1 + lap, 1 + lap][j]
        for (let k = 0; k <= 6; k++) {
          const u = k / 6
          const s = (row + along - 0.088 * Math.pow(2 * u - 1, 6) * along) / courses
          const angle = theta + (u - 0.5) * pitch * 0.986
          const radius = top + (bottom - top) * s
          const edge = k === 0 || k === 6
          const lift =
            0.029 +
            0.05 * along +
            0.008 * Math.sin(seed) +
            0.019 * Math.cos(TAU * u) -
            (edge ? 0.012 : 0)
          const y = -s * height + lift - (j === 4 ? 0.052 : 0)
          pos.push(radius * Math.sin(angle), y, radius * Math.cos(angle))
          uv.push(u + i * 0.31, along * 0.88 + row * 0.41)
          const shade = (edge ? 0.56 : 1) * [0.4, 0.97, 1.16, 1.64, 0.31][j]
          // Worn, chalky front lips catch the light above the dark overlap.
          const wear = j === 3 ? 0.028 + 0.017 * Math.sin(seed + u * 3) : 0
          rgb.push(
            tint.r * shade * 1.22 + wear,
            tint.g * shade * 1.06 + wear,
            tint.b * shade * 0.91 + wear * 0.78,
          )
          if (k && j) {
            const n = start + 7 * j + k
            idx.push(n - 8, n - 1, n, n - 8, n, n - 7)
          }
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const slate = mat('s#ffffff').clone() as T.MeshStandardMaterial
  slate.vertexColors = true
  slate.roughness = 0.73
  slate.side = T.DoubleSide
  return new T.Mesh(g, slate)
}
