// Turn the PLATEAU triangle soup into the arrays used by the viewer. Shared by
// the build step (Tokyo) and by regions generated in the browser (Akashi).
import { facadeGrid } from './facade-grid.mjs'
import { replacementRows } from './placements.mjs'
import { landscapeDepth } from './visibility.mjs'

export function prepareCity(source, runs, buildings) {
  const total = source.length / 11
  let end = 0
  for (const [count, kind] of runs) {
    if (!Number.isInteger(count) || count < 1 || !Number.isInteger(kind) || kind < 1 || kind > 8)
      throw Error('用途データの形式を確認してください')
    end += count
  }
  if (end !== total) throw Error('街区と用途データの版が一致しません')
  const replaced = buildings ? replacementRows(source, runs, buildings) : new Set()
  const grids = facadeGrid(source, runs)
  const bin = new Int32Array(source.length),
    kinds = new Uint8Array(total)
  let used = 0,
    row = 0
  end = runs[0][0]
  // The flat PLATEAU blocks of the Budokan and Kudan Kaikan have their own models.
  const flat = (j, base, top, x, y, r) =>
    source[j + 9] === base && source[j + 10] === top && Math.hypot(source[j] / 8 - x, source[j + 1] / 8 - y) < r
  for (let i = 0; i < total; i++) {
    const j = i * 11
    while (i >= end) end += runs[++row][0]
    if (buildings && (flat(j, -300, 390, -150, 300, 100) || flat(j, -149, 10, -290, 200, 80))) continue
    if (replaced.has(row)) continue
    kinds[used] = runs[row][1]
    if (used !== i) grids.copyWithin(used * 9, i * 9, i * 9 + 9)
    bin.set(source.subarray(j, j + 11), used * 11)
    used++
  }
  return { bin: bin.slice(0, used * 11), grids: grids.slice(0, used * 9), kinds: kinds.slice(0, used) }
}

function select({ bin, grids, kinds }, keep) {
  const ids = []
  for (let i = 0; i < kinds.length; i++) if (keep(i)) ids.push(i)
  const out = {
    bin: new Int32Array(ids.length * 11),
    grids: new Float32Array(ids.length * 9),
    kinds: new Uint8Array(ids.length),
  }
  ids.forEach((i, k) => {
    out.bin.set(bin.subarray(i * 11, i * 11 + 11), k * 11)
    out.grids.set(grids.subarray(i * 9, i * 9 + 9), k * 9)
    out.kinds[k] = kinds[i]
  })
  return out
}

// Nothing in the city casts into the shadow maps, so triangles hidden from the
// fixed eye by other city blocks never need to be downloaded.
export function visibleCity(city, [ex, ey, ez]) {
  const depth = landscapeDepth(),
    { bin } = city
  const corners = (i) => {
    const out = []
    for (let k = i * 11; k < i * 11 + 9; k += 3)
      out.push(bin[k] / 8 - ex, bin[k + 2] / 8 - ey, -bin[k + 1] / 8 - ez)
    return out
  }
  for (let i = 0; i < city.kinds.length; i++) depth(true, ...corners(i))
  return select(city, (i) => !depth(false, ...corners(i)))
}

// Every triangle which can carry equipment or parapets, in the original order,
// since the placement consumes a seeded random sequence.
export function roofPlates(city) {
  const { bin } = city
  return select(city, (n) => {
    const i = n * 11,
      top = bin[i + 10]
    const level = [2, 5, 8].filter((k) => bin[i + k] === top).length
    if (level === 2) return top - bin[i + 9] >= 96 && Math.hypot(bin[i], bin[i + 1]) <= 235 * 8
    if (level !== 3 || top < 48) return false
    const area = Math.abs(
      (bin[i + 3] - bin[i]) * (bin[i + 7] - bin[i + 1]) - (bin[i + 6] - bin[i]) * (bin[i + 4] - bin[i + 1]),
    )
    return area >= 155 * 128
  })
}

// Column order with differences between rows compresses far better than structs.
export function packCity(parts) {
  const chunks = [new Uint8Array(new Uint32Array([parts.length, ...parts.map((p) => p.kinds.length)]).buffer)]
  for (const { bin, grids, kinds } of parts) {
    const n = kinds.length
    const ints = new Int32Array(n * 11),
      floats = new Float32Array(n * 9)
    for (let c = 0; c < 11; c++) for (let i = 0; i < n; i++) ints[c * n + i] = bin[i * 11 + c] - (i ? bin[i * 11 + c - 11] : 0)
    for (let c = 0; c < 9; c++) for (let i = 0; i < n; i++) floats[c * n + i] = grids[i * 9 + c]
    const pad = new Uint8Array(Math.ceil(n / 4) * 4)
    pad.set(kinds)
    chunks.push(new Uint8Array(ints.buffer), new Uint8Array(floats.buffer), pad)
  }
  return Buffer.concat(chunks)
}
export function unpackCity(buffer) {
  const [count] = new Uint32Array(buffer, 0, 1)
  const sizes = new Uint32Array(buffer, 4, count)
  let offset = 4 * (count + 1)
  const parts = [...sizes].map((n) => {
    const ints = new Int32Array(buffer, offset, n * 11),
      floats = new Float32Array(buffer, offset + n * 44, n * 9)
    const kinds = new Uint8Array(buffer, offset + n * 80, n)
    offset += n * 80 + Math.ceil(n / 4) * 4
    const bin = new Int32Array(n * 11),
      grids = new Float32Array(n * 9)
    for (let c = 0; c < 11; c++) for (let i = 0, v = 0; i < n; i++) bin[i * 11 + c] = v += ints[c * n + i]
    for (let c = 0; c < 9; c++) for (let i = 0; i < n; i++) grids[i * 9 + c] = floats[c * n + i]
    return { bin, grids, kinds }
  })
  return { ...parts[0], roofs: parts[1] }
}
