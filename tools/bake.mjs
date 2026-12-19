import { build } from '../src/flowers/heritage.mjs'
import { writeFileSync } from 'node:fs'
let g = build(),
  p = g.attributes.position.array,
  idx = g.index.array,
  N = p.length / 3
let buf = new Float32Array(N * 3),
  X = new Float32Array(N),
  Y = new Float32Array(N),
  Z = new Float32Array(N)
const W = 1350,
  S = W / 9.4,
  depth = new Float32Array(W * W),
  count = Number(process.argv[2] || 72)
let A = 0,
  B = 0,
  D = 0
function sample(j) {
  let h = ((j + 0.5) * 2) / count - 1,
    a = j * 2.39996323,
    d = Math.sqrt(1 - h * h),
    s = Math.sin(a),
    c = Math.cos(a)
  let x = d * c,
    y = h,
    z = d * s
  let sky = 0.61 + 0.36 * y + 0.2 * z,
    key = Math.max(0, -0.57 * x + 0.708 * y + 0.415 * z) ** 5,
    rim = Math.max(0, 0.54 * x + 0.41 * y - 0.74 * z) ** 7
  A += sky
  B += key
  D += rim
  for (let i = 0, t = 0; i < N; i++, t += 3) {
    let u = p[t],
      v = p[t + 1],
      w = p[t + 2]
    X[i] = (s * u - c * w) * S + W * 0.5
    Y[i] = (-h * c * u + d * v - h * s * w) * S + W * 0.5
    Z[i] = x * u + y * v + z * w
  }
  depth.fill(-50)
  for (let f = 0; f < idx.length; f += 3) {
    let i = idx[f],
      b = idx[f + 1],
      q = idx[f + 2]
    let x0 = X[i],
      x1 = X[b],
      x2 = X[q],
      y0 = Y[i],
      y1 = Y[b],
      y2 = Y[q]
    let l = Math.ceil(Math.min(x0, x1, x2)),
      r = Math.max(x0, x1, x2) | 0,
      t = Math.ceil(Math.min(y0, y1, y2)),
      m = Math.max(y0, y1, y2) | 0
    if (l > r || t > m) continue
    let dx = x1 - x0,
      dy = y1 - y0,
      du = x2 - x0,
      dv = y2 - y0,
      iv = 1 / (dx * dv - dy * du)
    let ux = dv * iv,
      uy = -du * iv,
      vx = -dy * iv,
      vy = dx * iv,
      z0 = Z[i],
      dz = Z[b] - z0,
      dw = Z[q] - z0
    for (let iy = t; iy <= m; iy++) {
      let u = (l - x0) * ux + (iy - y0) * uy,
        v = (l - x0) * vx + (iy - y0) * vy,
        k = iy * W + l
      for (let ix = l; ix <= r; ix++, u += ux, v += vx, k++) {
        if (u >= 0 && v >= 0 && u + v <= 1) {
          let val = z0 + dz * u + dw * v
          if (val > depth[k]) depth[k] = val
        }
      }
    }
  }
  for (let i = 0, t = 0; i < N; i++, t += 3) {
    let delta = depth[Math.round(Y[i]) * W + Math.round(X[i])] - Z[i]
    let f = delta < 0.012 ? 1 : 0.025 / (delta + 0.013)
    buf[t] += sky * f
    buf[t + 1] += key * f
    buf[t + 2] += rim * f
  }
}
console.time('Light')
for (let j = 0; j < count; j++) sample(j)
let data = Buffer.alloc(buf.length)
for (let j = 0; j < buf.length; j += 3) {
  data[j] = Math.round((255 * buf[j]) / A)
  data[j + 1] = Math.round((255 * buf[j + 1]) / B)
  data[j + 2] = Math.round((255 * buf[j + 2]) / D)
}
writeFileSync('public/rose.bin', data)
console.timeEnd('Light')
