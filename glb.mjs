// Building models are GLB files (asset/building/.../model.glb). A material name
// chooses the finish drawn by the viewer; a GLB made elsewhere may use any
// other name, and is then drawn in the material's base colour.
import * as T from 'three/webgpu'
import { palette } from './surface-palette.mjs'
import { panes } from './asset/building/JP/13101/facade.mjs'

const version = typeof __DATA_VERSION__ === 'undefined' ? '' : '?v=' + __DATA_VERSION__
// Finishes with their own shader, besides the named colours and window panes.
const SPECIAL = 'cloudGate botany water thames hills flag rampart fieldstone grass paving lamp glass'.split(' ')
const finishes = new Set([...Object.keys(palette), ...Object.keys(panes), ...SPECIAL])

const TYPES = { 5121: [Uint8Array, 255], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] }
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }

function finishName(material, ours) {
  const name = material?.name?.replace(/\.\d{3}$/, '')
  if (name && (ours || finishes.has(name) || /^[0-9a-f]{6}$/.test(name))) return name
  const rgb = material?.pbrMetallicRoughness?.baseColorFactor
  if (!rgb) return 'cccccc'
  const color = new T.Color(rgb[0], rgb[1], rgb[2]).convertLinearToSRGB()
  return [color.r, color.g, color.b]
    .map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0'))
    .join('')
}

// Flat triangle lists per finish, in the model's own metres with Y up:
// { meshes: [{ name, position, uv, pane, bulky, normal }], beacons }.
export function decodeModel(buffer) {
  const view = new DataView(buffer)
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) throw Error('Expected GLB 2')
  const length = view.getUint32(12, true)
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)))
  const bin = 28 + length
  function accessor(index) {
    const a = doc.accessors[index],
      from = doc.bufferViews[a.bufferView]
    if (a.sparse || !from || !TYPES[a.componentType]) throw Error('Unsupported GLB accessor')
    const [Type, max] = TYPES[a.componentType]
    const size = SIZES[a.type],
      bytes = Type.BYTES_PER_ELEMENT
    const step = (from.byteStride ?? size * bytes) / bytes
    const start = bin + (from.byteOffset ?? 0) + (a.byteOffset ?? 0)
    const data = new Type(buffer.slice(start, start + (step * (a.count - 1) + size) * bytes))
    const out = new (Type === Float32Array || a.normalized ? Float32Array : Uint32Array)(a.count * size)
    for (let i = 0; i < a.count; i++)
      for (let c = 0; c < size; c++) out[i * size + c] = a.normalized ? data[i * step + c] / max : data[i * step + c]
    return out
  }
  const ours = doc.asset?.generator === 'earth-landscapes'
  const scene = doc.scenes[doc.scene ?? 0]
  const meshes = []
  function visit(index, parent) {
    const node = doc.nodes[index]
    const local = new T.Matrix4()
    if (node.matrix) local.fromArray(node.matrix)
    else
      local.compose(
        new T.Vector3(...(node.translation ?? [0, 0, 0])),
        new T.Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
        new T.Vector3(...(node.scale ?? [1, 1, 1])),
      )
    const world = parent.clone().multiply(local)
    const moved = !world.equals(new T.Matrix4())
    const turn = new T.Matrix3().getNormalMatrix(world)
    const mirrored = world.determinant() < 0
    for (const primitive of doc.meshes[node.mesh]?.primitives ?? []) {
      if ((primitive.mode ?? 4) !== 4) throw Error('Expected triangles')
      const source = {}
      for (const [name, i] of Object.entries(primitive.attributes)) source[name] = accessor(i)
      const order =
        primitive.indices == null
          ? Uint32Array.from({ length: source.POSITION.length / 3 }, (_, i) => i)
          : accessor(primitive.indices)
      // A mirrored node turns its faces inside out.
      const corner = (i) => (mirrored && i % 3 ? order[i + (i % 3 === 1 ? 1 : -1)] : order[i])
      const flat = (values, size) => {
        if (!values) return null
        const out = new Float32Array(order.length * size)
        for (let i = 0; i < order.length; i++)
          for (let c = 0, v = corner(i); c < size; c++) out[i * size + c] = values[v * size + c]
        return out
      }
      const position = flat(source.POSITION, 3),
        normal = flat(source.NORMAL, 3)
      if (moved) {
        const p = new T.Vector3()
        for (let i = 0; i < position.length; i += 3) {
          p.fromArray(position, i).applyMatrix4(world).toArray(position, i)
          if (normal) p.fromArray(normal, i).applyMatrix3(turn).normalize().toArray(normal, i)
        }
      }
      // Without the runs, every part is taken to cast a shadow far away.
      let bulky = null
      if (primitive.extras?.thick) {
        bulky = new Uint8Array(order.length)
        for (const [first, count] of primitive.extras.thick) bulky.fill(1, first, first + count)
      }
      meshes.push({
        name: finishName(doc.materials?.[primitive.material], ours),
        position,
        normal,
        uv: flat(source.TEXCOORD_0, 2),
        pane: flat(source._PANE, 1),
        bulky,
      })
    }
    for (const child of node.children ?? []) visit(child, world)
  }
  for (const node of scene.nodes) visit(node, new T.Matrix4())
  return { meshes, beacons: scene.extras?.beacons ?? [] }
}

const cache = new Map()
async function read(path) {
  const response = await fetch(path + version)
  if (!response.ok) throw Error('Missing model ' + path)
  return response.arrayBuffer()
}
// `path` is the model's folder, as listed in the catalogue.
export function loadModel(path, get = read) {
  let model = cache.get(path)
  if (!model) cache.set(path, (model = get(path + '/model.glb').then(decodeModel)))
  return model
}

// For grounds(): put the whole model into the site's batches.
export const modelOf = (model) => (api) => {
  for (const mesh of model.meshes) api.mesh(mesh.name, mesh)
}

// For the rooftop's own builder, which also takes aviation lights.
export const landmarkOf = (model) => (kit) => {
  for (const { name, position } of model.meshes)
    for (let i = 0; i < position.length; i += 9)
      kit.face(name, ...[0, 3, 6].map((o) => [position[i + o], position[i + o + 1], position[i + o + 2]]))
  for (const [point, type, phase] of model.beacons) kit.beacon(point, type, phase)
  kit.finish()
}
