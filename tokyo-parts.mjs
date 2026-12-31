// The Tokyo kit is exported in metres as flat, non-indexed GLB triangles.
// Read just the geometry in both Node and the live viewer. The static site
// path gets the static triangles from the visibility pack, never from this list.
import * as T from 'three/webgpu'

export const kits = {
  L000001: 'guard deckEdge air roofRun airCap star ginkgo camphor zelkova sugi pine maple cherry',
  L000002: 'lamp post chain grate signal pedHead canopy skylight camphor bench',
}

const cache = new Map()
export function decodePart(buffer) {
  const v = new DataView(buffer)
  if (v.getUint32(0, true) !== 0x46546c67 || v.getUint32(4, true) !== 2) throw Error('Expected GLB 2')
  const length = v.getUint32(12, true)
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)))
  function attr(index, size) {
    const a = doc.accessors[index],
      view = doc.bufferViews[a.bufferView]
    if (
      a.componentType !== 5126 ||
      a.type !== 'VEC' + size ||
      (view.byteStride && view.byteStride !== size * 4) ||
      a.sparse
    )
      throw Error('Expected tightly packed float attributes')
    const offset = 28 + length + (view.byteOffset ?? 0) + (a.byteOffset ?? 0)
    return new T.BufferAttribute(new Float32Array(buffer, offset, a.count * size), size)
  }
  if (doc.nodes.some((n) => n.translation || n.rotation || n.scale || n.matrix))
    throw Error('Bake node transforms first')
  return doc.meshes.map(({ primitives }) => {
    const [p] = primitives
    if (primitives.length !== 1 || p.indices != null || (p.mode ?? 4) !== 4) throw Error('Expected flat triangles')
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', attr(p.attributes.POSITION, 3))
    geo.setAttribute('normal', attr(p.attributes.NORMAL, 3))
    const name = doc.materials[p.material].name
    if (name === 'foliage') geo.setAttribute('uv', attr(p.attributes.TEXCOORD_0, 2))
    return [name.replace(/^finish_/, ''), geo]
  })
}

async function read(path) {
  const response = await fetch(path)
  if (!response.ok) throw Error('Missing Tokyo part ' + path)
  return response.arrayBuffer()
}
export async function loadKit(id, get = read) {
  if (!kits[id]) return
  await Promise.all(
    kits[id].split(' ').map(async (key) => {
      if (!cache.has(key)) cache.set(key, get('asset/tokyo/models/' + key + '.glb').then(decodePart))
      loaded.set(key, await cache.get(key))
    }),
  )
}
const loaded = new Map()
export function placePart(shape, key, x, y, z, finishes = {}, w = 1, h = 1, d = 1, turn = 0) {
  for (const [name, geo] of loaded.get(key)) {
    const paint = finishes[name] ?? (name === 'diffuser' ? 'lamp' : name === 'pane' ? 'glass' : name)
    shape(paint, geo, x, y, z, w, h, d, turn)
  }
}
