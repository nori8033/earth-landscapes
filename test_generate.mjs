import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { clip, decodePng, joinRings, toItems, write } from './generate.mjs'
import { localFrame } from './listed.mjs'

const frame = localFrame({ lat: 35, lon: 136 })
const node = (x, z) => {
  const [lat, lon] = frame.degrees(x, z)
  return { lat, lon }
}
const loop = (x, z, side) =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j]) => node(x + (i * side) / 2, z + (j * side) / 2))
const way = (id, tags, geometry) => ({ type: 'way', id, tags, geometry })
const reach = { radius: 600, water: 2400 }

test('Heights come from tags or a typical value, and parts replace their outline', () => {
  const { items, notes } = toItems(
    [
      way(1, { building: 'yes', 'building:levels': '5', name: 'A' }, loop(0, -50, 20)),
      way(2, { building: 'house' }, loop(100, 0, 10)),
      way(3, { building: 'castle', height: '30' }, loop(0, -200, 40)),
      way(4, { 'building:part': 'yes', height: '18' }, loop(0, -200, 20)),
      way(5, { building: 'yes' }, loop(0, 0, 30)),
      { type: 'area', id: 6, tags: { leisure: 'park' } },
    ],
    frame,
    reach,
  )
  const byId = Object.fromEntries(items.map((i) => [i.id, i]))
  assert.deepEqual(Object.keys(byId).sort(), ['osm:way/1', 'osm:way/2', 'osm:way/4'])
  assert.equal(byId['osm:way/1'].height, 17)
  assert.equal(byId['osm:way/1'].az, 0)
  assert.equal(byId['osm:way/1'].m, 50)
  assert.ok(byId['osm:way/2'].guessedHeight)
  assert.equal(notes.length, 1, 'The building around the viewpoint is reported')
})

test('A relation given in pieces becomes rings with their holes', () => {
  const outer = loop(0, -80, 40)
  const relation = {
    type: 'relation',
    id: 9,
    tags: { building: 'yes', height: '12' },
    members: [
      { role: 'outer', geometry: outer.slice(0, 3) },
      { role: 'outer', geometry: outer.slice(2).reverse() },
      { role: 'inner', geometry: loop(0, -80, 10) },
    ],
  }
  const [item] = toItems([relation], frame, reach).items
  assert.equal(item.footprint.length, 4)
  assert.equal(item.holes.length, 1)
  assert.equal(joinRings([outer.slice(0, 3)]).length, 0, 'An outline left open is dropped')
})

test('Wide areas are cut to the reach', () => {
  const ring = clip([[-5000, -100], [5000, -100], [5000, 100], [-5000, 100]], 600)
  assert.deepEqual([Math.min(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[0]))].map(Math.round), [-600, 600])
  assert.equal(clip([[700, 700], [800, 700], [800, 800]], 600), null)
})

test('Elevation tiles are read with every PNG row filter', () => {
  const pixels = Array.from({ length: 5 }, (_, y) => Array.from({ length: 4 * 3 }, (_, x) => (x * 37 + y * 101) % 256))
  const rows = pixels.map((row, y) => {
    const filtered = row.map((value, x) => {
      const a = x >= 3 ? row[x - 3] : 0,
        b = y ? pixels[y - 1][x] : 0,
        c = y && x >= 3 ? pixels[y - 1][x - 3] : 0
      const p = a + b - c
      const [pa, pb, pc] = [a, b, c].map((v) => Math.abs(p - v))
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      return (value - [0, a, b, (a + b) >> 1, paeth][y] + 256) % 256
    })
    return [y, ...filtered]
  })
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length)
    out.writeUInt32BE(data.length, 0)
    out.write(type, 4)
    data.copy(out, 8)
    return out
  }
  const header = Buffer.from([0, 0, 0, 4, 0, 0, 0, 5, 8, 2, 0, 0, 0])
  const file = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.from(rows.flat()))),
    chunk('IEND', Buffer.alloc(0)),
  ])
  assert.deepEqual([...decodePng(file).data], pixels.flat())
})

test('The written list is one object to a line', () => {
  const data = { terrain: [{ bounds: [0, 0, 1, 1], rows: [[1, null], [2, 3]] }], items: [{ id: 'a' }, { id: 'b' }] }
  const text = write(data)
  assert.deepEqual(JSON.parse(text), data)
  assert.ok(text.split('\n').includes('{"id":"a"},'))
})
