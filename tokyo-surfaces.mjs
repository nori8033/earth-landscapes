import * as T from 'three/webgpu'
import { abs, dot, mix, normalWorld, positionLocal, smoothstep, texture, vec2, vec3 } from 'three/tsl'
import sheets from './asset/tokyo/data/surfaces.json'

// One download for the Tokyo materials. Extract only the maps used by visible
// batches, with separate repeat wrapping and mip levels to avoid tile bleed.
const maps = new Map()
let sheet
export function loadSwatches() {
  return new T.TextureLoader().loadAsync('asset/tokyo/materials.webp').then((t) => {
    sheet = t.image
  })
}
function tile(index) {
  if (!maps.has(index)) {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    c.getContext('2d').drawImage(sheet, (index % 9) * 256, Math.floor(index / 9) * 256, 256, 256, 0, 0, 256, 256)
    const t = new T.CanvasTexture(c)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
    maps.set(index, t)
  }
  return maps.get(index)
}

export const finishes = {
  brick: 'brick',
  e0cdb6: 'ashlar',
  374053: 'slate',
  paving: 'plaza',
  grass: 'grass',
  deck: 'deck',
  roofFelt: 'felt',
  paths: 'gravel',
  glass: 'blueGlass',
  535658: 'asphalt',
  585959: 'asphalt',
  515663: 'asphalt',
  555960: 'asphalt',
  e1e0da: 'mark',
  d6a331: 'dot',
  dfac38: 'bar',
  eeeef0: 'mark',
  b2ab9e: 'walk',
  dad7cc: 'tile',
  '939fa5': 'steel',
  c9c5b8: 'concrete',
  c3c9c9: 'cladding',
  916044: 'wood',
  485158: 'seal',
  '99aaac': 'storeGlass',
  c7c6be: 'whiteFin',
  725650: 'bronze',
  d1c8b6: 'cream',
  564335: 'cedar',
}

export function textured(key, base, sun) {
  const name = finishes[key]
  if (!sheet || !name) return base
  const [i, w, h] = sheets[name]
  const p = positionLocal
  const wall = vec2(p.x.add(p.z), p.y)
  const st = mix(wall, p.xz, smoothstep(0.55, 0.85, abs(normalWorld.y))).div(vec2(w, h))
  const colour = texture(tile(3 * i), st).rgb
  const slope = texture(tile(3 * i + 1), st).rg.sub(0.5)
  const orm = texture(tile(3 * i + 2), st).rgb
  const rake = dot(slope, vec2(sun.x.add(sun.z), sun.y)).mul(0.32)
  const relief = orm.r
    .mul(0.24)
    .add(0.76)
    .add(rake.mul(vec3(1.1).sub(orm.g)))
  return mix(base, colour, key === 'glass' ? 0.14 : 0.39).mul(relief)
}
