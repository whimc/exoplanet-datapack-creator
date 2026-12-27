import { width as N, ceiling as H } from './terrain.js'

// Orthographic, opaque voxel renderer. Prepare just the exposed cubes. A
// directional shadow ray and local occlusion are independent of camera angle.
export function surface(blocks) {
  const sample = (x, y, z) =>
    x < 0 || z < 0 || x >= N || z >= N || y < 0 || y >= H ? 0 : blocks[(x * N + z) * H + y]
  const cells = []
  for (let x = 0; x < N; x++)
    for (let z = 0; z < N; z++)
      for (let y = 0; y < H; y++) {
        const color = sample(x, y, z)
        if (!color) continue
        const mask =
          (!sample(x, y + 1, z) ? 1 : 0) |
          (!sample(x + 1, y, z) ? 2 : 0) |
          (!sample(x, y, z + 1) ? 4 : 0) |
          (!sample(x - 1, y, z) ? 8 : 0) |
          (!sample(x, y, z - 1) ? 16 : 0)
        if (!mask) continue
        let light = 1
        for (let j = 2; j < 28; j++) {
          if (sample(x - Math.floor(j * 0.64), y + j, z + Math.floor(j * 0.32))) {
            light = 0.66 + j * 0.004
            break
          }
        }
        const neighbors = [
          [0, 1],
          [1, 0],
          [0, -1],
          [-1, 0],
        ].filter(([a, b]) => sample(x + a, y + 1, z + b)).length
        const sky = light * (1 - 0.065 * neighbors)
        cells.push({ x: x - N / 2, z: z - N / 2, y, color, mask, sky, light })
      }
  return cells
}

const clamp = (v) => Math.min(255, v | 0)
function shade(c, n) {
  const cool = Math.max(0, 1 - n)
  return (
    0xff000000 |
    (clamp((c & 255) * n + cool * 30) << 16) |
    (clamp(((c >> 8) & 255) * n + cool * 10) << 8) |
    clamp((c >> 16) * n + cool * 4)
  )
}

// Horizontal spans have shared, rounded boundaries to keep voxel faces
// watertight at every rotation, including on high-DPI screens.
export function paint(canvas, cells, angle, { elevation = 0.45, span = N } = {}) {
  const W = canvas.width,
    height = canvas.height
  const ctx = canvas.getContext('2d')
  const frame = ctx.createImageData(W, height)
  const pixels = new Uint32Array(frame.data.buffer)
  const a = Math.cos(angle),
    b = Math.sin(angle)
  const sx = b < 0 ? -1 : 1,
    sz = a < 0 ? -1 : 1
  const up = Math.sqrt(1 - elevation ** 2)
  const mx = sx > 0 ? 2 : 8,
    mz = sz > 0 ? 4 : 16
  const lightX = sx > 0 ? 0.68 : 0.9,
    lightZ = sz > 0 ? 0.91 : 0.71
  let top = 100
  for (const c of cells) {
    c.depth = (c.x + 0.5) * b + (c.z + 0.5) * a
    top = Math.min(top, c.depth * elevation - (c.y + 1) * up)
  }
  cells.sort((p, q) => p.depth - q.depth || p.y - q.y)
  const base = span * 0.5 * (Math.abs(a) + Math.abs(b)) * elevation
  const scale = Math.min(W / (span * 1.43), height / (base - top + 2))
  const mid = (height - (base + top) * scale) * 0.5
  const ax = scale * a * sx,
    ay = scale * b * sx * elevation
  const bx = -scale * b * sz,
    by = scale * a * sz * elevation
  const dy = up * scale

  function side(x, y, dx, v, color) {
    const left = Math.max(0, Math.round(Math.min(x, x + dx)))
    const right = Math.min(W, Math.round(Math.max(x, x + dx)))
    for (let i = left; i < right; i++) {
      const h = y + ((i + 0.5 - x) * v) / dx
      const end = Math.min(height, Math.round(h + dy))
      for (let j = Math.max(0, Math.round(h)); j < end; j++) pixels[j * W + i] = color
    }
  }
  function roof(x, y, color) {
    const start = Math.max(0, Math.round(y - ay - by)),
      end = Math.min(height, Math.round(y))
    const invA = ax / (ay || 1e-10),
      invB = bx / (by || 1e-10)
    for (let j = start; j < end; j++) {
      const d = y - j - 0.5
      const u = d < ay ? d * invA : ax + (d - ay) * invB
      const v = d < by ? d * invB : bx + (d - by) * invA
      const left = Math.max(0, Math.round(x - Math.max(u, v)))
      const right = Math.min(W, Math.round(x - Math.min(u, v)))
      pixels.fill(color, j * W + left, j * W + right)
    }
  }
  for (const c of cells) {
    const X = W * 0.5 + scale * ((c.x + 0.5) * a - (c.z + 0.5) * b) + (ax + bx) / 2
    const Y = mid + scale * (c.depth * elevation - (c.y + 1) * up) + (ay + by) / 2
    if (c.mask & mx) side(X, Y, -bx, -by, shade(c.color, lightX * c.light))
    if (c.mask & mz) side(X, Y, -ax, -ay, shade(c.color, lightZ * c.light))
    if (c.mask & 1) roof(X, Y, shade(c.color, 1.09 * c.sky))
  }
  ctx.putImageData(frame, 0, 0)
}
