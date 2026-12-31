// Outline of the generated scene, solid surfaces and foliage separately.
import { gzipSync } from 'node:zlib'
import { run, shared } from './worker.mjs'
import { COLUMNS, NEAR, writeLandscapeOutline } from '../landscape-outline.mjs'

export async function landscapeOutlineFile(triangles, meshes, jobs = 32) {
  const solid = [],
    leaves = []
  for (const { material, first, count } of meshes) {
    const list = material.alphaTest || material.transparent ? leaves : solid
    for (let t = first; t < first + count; t++) list.push(t)
  }
  const closer = (t) => {
    for (let k = t * 9; k < t * 9 + 9; k += 3)
      if (Math.hypot(triangles[k], triangles[k + 1], triangles[k + 2]) < NEAR) return true
    return false
  }
  const layers = []
  // Foliage only dims the sky, so its gaps of a few arc minutes are closed. The
  // foreground is only drawn, so 4 arc minutes (8 equal columns) are enough.
  for (const [items, gap, step = 1] of [
    [solid, undefined],
    [leaves, 0.1],
    [solid.filter(closer), undefined, 8],
  ]) {
    const columns = Array.from({ length: jobs }, (_, i) => ({
      first: Math.floor((COLUMNS * i) / jobs),
      last: Math.floor((COLUMNS * (i + 1)) / jobs),
    }))
    const parts = await run('landscapeOutline', { triangles, items: shared(Uint32Array.from(items)), gap }, columns)
    layers.push(parts.flat(1).map((spans, c, all) => all[c - (c % step)]))
  }
  return gzipSync(writeLandscapeOutline(layers), { level: 9 })
}
