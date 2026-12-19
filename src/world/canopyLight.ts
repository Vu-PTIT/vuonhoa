import * as T from 'three'

// Half-metre voxels spanning the garden, stored X, Z, height. Generated once
// from the actual shoots so gaps in the crown let light reach lower branches.
const width = 128,
  depth = 144,
  layers = 36
const origin = new T.Vector3(-32, -44, -2)
export function bakeCanopyLight(shoots: { m: T.Matrix4 }[]) {
  const density = new Uint8Array(width * depth * layers)
  for (const { m } of shoots) {
    const e = m.elements
    const x = (e[12] - origin.x) * 2 - 0.5
    const z = (e[14] - origin.y) * 2 - 0.5
    const y = (e[13] - origin.z) * 2 - 0.5
    const radius = 1.75 * m.getMaxScaleOnAxis()
    for (let j = Math.max(0, Math.floor(y - radius)); j <= Math.min(layers - 1, y + radius); j++)
      for (let k = Math.max(0, Math.floor(z - radius)); k <= Math.min(depth - 1, z + radius); k++)
        for (let i = Math.max(0, Math.floor(x - radius)); i <= Math.min(width - 1, x + radius); i++) {
          const d = ((x - i) ** 2 + (z - k) ** 2 + 2.2 * (y - j) ** 2) / (radius * radius)
          if (d >= 1) continue
          const index = i + width * (k + depth * j)
          density[index] = Math.min(255, density[index] + 90 * (1 - d) ** 2)
        }
  }
  const map = new T.Data3DTexture(density, width, depth, layers)
  map.format = T.RedFormat
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return { crownDensity: { value: map } }
}

export const canopyLight = `
uniform highp sampler3D crownDensity;
float foliage(vec3 p) {
  return texture(crownDensity, (p.xzy - vec3(${origin.toArray()})) * 2. / vec3(${width},${depth},${layers})).r;
}
float sunlight(vec3 p, vec3 sun) {
  float cover = foliage(p+sun*.34) + foliage(p+sun*.85)
    + foliage(p+sun*1.55) + foliage(p+sun*2.4)
    + foliage(p+sun*3.6) + foliage(p+sun*5.1);
  return exp(-1.65*cover);
}
`
