// Binary layout of the prebaked view packs, shared by the bake and the viewer.
// A pack is a JSON header followed by byte-plane columns, which gzip well.

// Steps per unit of the fixed point columns. Positions choose theirs per unit,
// from the distance to the eye.
const FRACTION = 4096
const TYPES = { pos: Int32Array, fix: Int32Array, i16: Int16Array, u16: Uint16Array, f32: Float32Array }

const pad = (n) => (n + 3) & ~3

// Split 32 or 16 bit words into byte planes.
function planes(words) {
  const width = words.BYTES_PER_ELEMENT,
    n = words.length
  const bytes = new Uint8Array(words.buffer, words.byteOffset, n * width)
  const out = new Uint8Array(pad(n * width))
  for (let b = 0; b < width; b++) for (let i = 0; i < n; i++) out[b * n + i] = bytes[i * width + b]
  return out
}
function words(Type, source, offset, n) {
  const width = Type.BYTES_PER_ELEMENT
  const out = new Type(n),
    bytes = new Uint8Array(out.buffer)
  for (let b = 0; b < width; b++) for (let i = 0; i < n; i++) bytes[i * width + b] = source[offset + b * n + i]
  return [out, offset + pad(n * width)]
}
const differences = (values) => {
  const out = new Int32Array(values.length)
  for (let i = 0, last = 0; i < values.length; i++) {
    out[i] = values[i] - last
    last = values[i]
  }
  return out
}
const sums = (values) => {
  for (let i = 1; i < values.length; i++) values[i] += values[i - 1]
  return values
}
export const quantize = (value, type, scale) =>
  Math.round(value * (type === 'pos' ? scale : type === 'fix' ? FRACTION : type === 'i16' ? 32767 : 65535))

// unit: { count, index, attributes: [{ size, data: Int32 | Int16 | Uint16 | Float32 array }] }
export function encodeUnit({ count, index, attributes }) {
  const chunks = []
  for (const { size, data } of attributes)
    for (let c = 0; c < size; c++) {
      const column = new data.constructor(count)
      for (let i = 0; i < count; i++) column[i] = data[i * size + c]
      chunks.push(planes(data instanceof Int32Array ? differences(column) : column))
    }
  chunks.push(planes(differences(index)))
  return chunks
}

// Face normals of an indexed unit whose vertices are never shared across faces
// of different direction.
export function flatNormals(position, index, out = new Float32Array(position.length)) {
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3,
      b = index[i + 1] * 3,
      c = index[i + 2] * 3
    const x = position[c] - position[b],
      y = position[c + 1] - position[b + 1],
      z = position[c + 2] - position[b + 2]
    const u = position[a] - position[b],
      v = position[a + 1] - position[b + 1],
      w = position[a + 2] - position[b + 2]
    let nx = y * w - z * v,
      ny = z * u - x * w,
      nz = x * v - y * u
    const length = Math.hypot(nx, ny, nz)
    if (!length) continue
    nx /= length
    ny /= length
    nz /= length
    for (const o of [a, b, c]) {
      out[o] = nx
      out[o + 1] = ny
      out[o + 2] = nz
    }
  }
  return out
}

// Vertex columns arrive as floats, whatever their stored precision. A unit is
// { n: vertices, t: triangle classes, s: position steps per metre, f: flat }.
export function decodeUnit(unit, layout, source, offset) {
  const attributes = {}
  for (const [name, size, type] of layout) {
    if (unit.f && name === 'normal') continue
    const data = new Float32Array(unit.n * size)
    const scale =
      type === 'pos' ? 1 / unit.s : type === 'fix' ? 1 / FRACTION : type === 'i16' ? 1 / 32767 : type === 'u16' ? 1 / 65535 : 1
    for (let c = 0; c < size; c++) {
      let column
      ;[column, offset] = words(TYPES[type], source, offset, unit.n)
      if (type === 'pos' || type === 'fix') sums(column)
      for (let i = 0; i < unit.n; i++) data[i * size + c] = column[i] * scale
    }
    attributes[name] = [data, size]
  }
  const triangles = unit.t[0] + unit.t[1] + unit.t[2] + unit.t[3]
  let index
  ;[index, offset] = words(Int32Array, source, offset, triangles * 3)
  sums(index)
  if (unit.f && layout.some(([name]) => name === 'normal'))
    attributes.normal = [flatNormals(attributes.position[0], index), 3]
  return { attributes, index: new (unit.n > 65535 ? Uint32Array : Uint16Array)(index), offset }
}

export function writePack(header, chunks) {
  const json = new TextEncoder().encode(JSON.stringify(header))
  const length = 4 + pad(json.length) + chunks.reduce((n, c) => n + pad(c.byteLength), 0)
  const out = new Uint8Array(length)
  new Uint32Array(out.buffer, 0, 1)[0] = json.length
  out.set(json, 4)
  let offset = 4 + pad(json.length)
  for (const c of chunks) {
    out.set(new Uint8Array(c.buffer, c.byteOffset, c.byteLength), offset)
    offset += pad(c.byteLength)
  }
  return out
}
export function readPack(buffer) {
  const [length] = new Uint32Array(buffer, 0, 1)
  const bytes = new Uint8Array(buffer)
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)))
  return { header, bytes, offset: 4 + pad(length) }
}

// Vertex range [start, count] in index entries of each pass over a unit. The
// index is ordered: visible slender, visible bulky, hidden bulky, hidden slender.
export function ranges([vs, vb, hb, hs]) {
  return {
    visible: [0, (vs + vb) * 3],
    hidden: [(vs + vb) * 3, (hb + hs) * 3],
    all: [0, (vs + vb + hb + hs) * 3],
    bulky: [vs * 3, (vb + hb) * 3],
    // Railings and mullions are below the resolution of the wide shadow map.
    slender: vb + hb < (vs + vb + hb + hs) * 0.8,
  }
}
