// The broad key is cheap to check before launching a site's generator. When
// shared JS changes, compare the actual inputs to the expensive bake instead.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function siteKey(common, folder) {
  const hash = common.copy()
  for (const name of readdirSync(folder).sort())
    if (/\.(bin|json|glb)$/.test(name)) hash.update(name).update(readFileSync(join(folder, name)))
  return hash.digest('hex')
}

// No Three.js UUIDs, runtime lighting or compiled shader text. Keep the order
// and the full precision of geometry, including moving objects and casters.
export function sceneKey(algorithm, { site, extent, view, heights }, manifest, meshes, moving) {
  const hash = createHash('sha256')
  const json = (value) => hash.update(JSON.stringify(value)).update('\n')
  const attribute = (name, a) => {
    const bytes = a.isInterleavedBufferAttribute ? a.data.array : a.array
    json([name, bytes.constructor.name, bytes.byteLength, a.itemSize, a.normalized, a.offset, a.data?.stride])
    hash.update(bytes)
  }
  json([algorithm, site, extent, view?.angle, view?.pitch, view?.fov, view?.lat, manifest])
  json(heights?.byteLength ?? 0)
  if (heights) hash.update(heights)
  for (const list of [meshes, moving]) {
    json(list.length)
    for (const { mesh, material, kind } of list) {
      const { geometry, userData, parent } = mesh
      json([
        kind,
        mesh.matrixWorld.elements,
        mesh.name,
        mesh.castShadow,
        userData.ink,
        userData.modelId ?? parent.userData.modelId,
        userData.occluder || parent.userData.occluder,
        material.userData.recipe,
        material.userData.lamp,
        material.alphaTest,
        material.transparent,
        geometry.userData.bulky,
      ])
      if (geometry.index) attribute('index', geometry.index)
      for (const name of Object.keys(geometry.attributes).sort()) attribute(name, geometry.attributes[name])
    }
  }
  return hash.digest('hex')
}

const outputs = ['pack0.bin.gz', 'pack1.bin.gz', 'landscape-outline.bin.gz']
const checksums = (dir) =>
  outputs.map((name) =>
    createHash('sha256')
      .update(readFileSync(join(dir, name)))
      .digest('hex'),
  )

export function savedBake(dir, site) {
  try {
    const record = JSON.parse(readFileSync(join(dir, 'bake.json'), 'utf8'))
    if (record.site !== site || !record.scene || !record.sha256) return null
    return checksums(dir).every((sum, i) => record.sha256[i] === sum) ? record : null
  } catch {
    // A missing, incomplete or corrupt entry is a cache miss.
    return null
  }
}

export function saveBake(dir, record) {
  const path = join(dir, 'bake.json')
  const entry = { ...record, sha256: checksums(dir) }
  writeFileSync(path + '.tmp', JSON.stringify(entry, null, 1))
  renameSync(path + '.tmp', path)
}
