// The top-down height map of occlusion.mjs, rasterized without a GPU.

// Heights of the highest surface, as half floats, on the grid the shader
// samples: column from world x, row from world z, both over [-extent, extent].
export function coverMap(triangles, extent, size = 512) {
  const height = new Float32Array(size * size).fill(-Infinity)
  const scale = size / (2 * extent)
  const count = triangles.length / 9
  for (let t = 0; t < count; t++) {
    const b = t * 9
    const ax = (triangles[b] + extent) * scale,
      ay = (triangles[b + 2] + extent) * scale,
      ah = triangles[b + 1],
      bx = (triangles[b + 3] + extent) * scale,
      by = (triangles[b + 5] + extent) * scale,
      bh = triangles[b + 4],
      cx = (triangles[b + 6] + extent) * scale,
      cy = (triangles[b + 8] + extent) * scale,
      ch = triangles[b + 7]
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
      x1 = Math.min(size - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)),
      y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
      y1 = Math.min(size - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
    if (x0 > x1 || y0 > y1) continue
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (!area) continue
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5,
          py = y + 0.5
        const u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area,
          v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area,
          w = 1 - u - v
        if (u < 0 || v < 0 || w < 0) continue
        const h = u * ah + v * bh + w * ch
        // The depth range of the camera which used to render this map.
        if (h > 420 || h < -280) continue
        const i = y * size + x
        if (h > height[i]) height[i] = h
      }
  }
  const data = new Uint16Array(size * size)
  for (let i = 0; i < data.length; i++) data[i] = half(height[i] === -Infinity ? -60 : height[i])
  return { data, size, extent }
}

const float = new Float32Array(1),
  int = new Uint32Array(float.buffer)
export function half(value) {
  float[0] = value
  const x = int[0]
  const sign = (x >>> 16) & 0x8000
  const exponent = ((x >>> 23) & 0xff) - 112
  if (exponent <= 0) return sign
  if (exponent >= 31) return sign | 0x7bff
  return sign | (exponent << 10) | ((x >>> 13) & 0x3ff)
}
