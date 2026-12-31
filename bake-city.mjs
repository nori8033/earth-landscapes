// Build step: per-viewpoint city meshes, and compressed copies of shared data.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { packCity, prepareCity, roofPlates, visibleCity } from './city-data.mjs'

const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
const load = (path, Type) => {
  const b = readFileSync(path)
  return new Type(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
}
const zip = (path, data) => writeFileSync(path + '.gz', gzipSync(data, { level: 9 }))
const catalog = json('asset/catalog.json'),
  tokyo = 'asset/region/R000001/'
const near = load(tokyo + 'city.bin', Int16Array),
  far = load(tokyo + 'extra.bin', Int32Array)
const all = new Int32Array(near.length + far.length)
all.set(near)
all.set(far, near.length)
const city = prepareCity(all, json(tokyo + 'uses.json'), catalog.filter((o) => o.landscape === 'L000002'))
for (const site of catalog.filter((o) => o.id.startsWith('L') && o.region === 'R000001')) {
  const layout = json(site.path + '/layout.json')
  const parts = [visibleCity(city, layout.eye ?? [0, 0, 0])]
  // Rooftop equipment is only modelled around the museum.
  if (site.id === 'L000001') parts.push(roofPlates(city))
  zip(site.path + '/city.bin', packCity(parts))
  console.log(site.id, parts.map((p) => p.kinds.length).join(' + '), 'of', city.kinds.length, 'triangles')
}
for (const region of ['R000001', 'R000003']) {
  const folder = 'asset/region/' + region + '/'
  for (const name of readdirSync(folder))
    if (/^(city|extra|dem|height)\.bin$|^(uses|park|placements|streets)\.json$/.test(name))
      zip(folder + name, readFileSync(folder + name))
}
const museum = catalog.find((o) => o.id === 'L000001').path + '/'
for (const name of ['far.bin', 'lights.json']) if (existsSync(museum + name)) zip(museum + name, readFileSync(museum + name))
