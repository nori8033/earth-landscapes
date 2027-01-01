// Writes a location's object list from OpenStreetMap and public elevation data.
//
//   node generate.mjs L000033 34.8369 134.6935 "姫路城 三の丸広場"
//
// generated.json is rewritten on every run. layout.json and edits.json are only
// created when missing, so what was adjusted there stays. See docs/sites.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { inflateSync } from 'node:zlib'
import { applyEdits, localFrame } from './listed.mjs'

const AGENT = { 'user-agent': 'earth-landscapes-site-generator' }
const OVERPASS = process.env.OVERPASS_URL
  ? [process.env.OVERPASS_URL]
  : ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

// The busy public servers often ask for another try.
async function request(urls, options) {
  let failure
  for (let attempt = 0; attempt < 8; attempt++) {
    const url = urls[attempt % urls.length]
    try {
      const response = await fetch(url, {
        ...options,
        headers: { ...AGENT, ...options?.headers },
        signal: AbortSignal.timeout(180000),
      })
      if (response.ok || response.status === 404) return response
      failure = new Error(response.status + ' from ' + new URL(url).host)
    } catch (error) {
      failure = error
    }
    await wait(3000 * (attempt + 1))
  }
  throw failure
}

async function mapData(lat, lon, { radius, water }) {
  const near = `(around:${radius},${lat},${lon})`,
    wide = `(around:${water},${lat},${lon})`
  const query = `[out:json][timeout:120];(
    way["building"]${near};relation["building"]${near};
    way["building:part"]${near};
    way["natural"="water"]${wide};relation["natural"="water"]${wide};
    way["natural"="wood"]${near};relation["natural"="wood"]${near};
    way["landuse"="forest"]${near};relation["landuse"="forest"]${near};
    node["natural"="tree"]${near};
  );out geom;
  is_in(${lat},${lon})->.here;
  (area.here["leisure"~"^(park|garden|golf_course|pitch)$"];
   area.here["landuse"~"^(grass|meadow|recreation_ground|farmland)$"];);
  out tags;`
  const response = await request(OVERPASS, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(query),
  })
  if (!response.ok) throw Error('Map data request failed: ' + response.status)
  return (await response.json()).elements
}

// 8-bit RGB or RGBA, without interlacing: what the elevation tiles are.
export function decodePng(file) {
  const width = file.readUInt32BE(16),
    height = file.readUInt32BE(20),
    channels = { 2: 3, 6: 4 }[file[25]]
  if (file[24] !== 8 || !channels || file[28]) throw Error('Unsupported PNG')
  const chunks = []
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at))
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT')
      chunks.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)))
  const raw = inflateSync(Buffer.concat(chunks))
  const stride = width * channels
  const out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? out[y * stride + x - channels] : 0,
        b = y ? out[(y - 1) * stride + x] : 0,
        c = y && x >= channels ? out[(y - 1) * stride + x - channels] : 0
      let predicted = [0, a, b, (a + b) >> 1][filter]
      if (filter === 4) {
        const p = a + b - c
        const [pa, pb, pc] = [a, b, c].map((v) => Math.abs(p - v))
        predicted = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      out[y * stride + x] = raw[y * (stride + 1) + 1 + x] + predicted
    }
  }
  return { width, height, channels, data: out }
}

// Japan's ground model (buildings removed) where it applies, else the global
// terrain tiles. A null height is sea.
const GSI = 'https://cyberjapandata.gsi.go.jp/xyz/'
const SOURCES = {
  gsi: {
    credit: ['国土地理院 地理院タイル（標高）', 'https://maps.gsi.go.jp/development/ichiran.html'],
    url: (z, x, y) => `${GSI}${z > 14 ? 'dem5a_png' : 'dem_png'}/${z}/${x}/${y}.png`,
    // Near the location the 5 m laser survey, where it was flown, comes first.
    zoom: { near: [15, 14], far: [11] },
    height: (r, g, b) => {
      const v = r * 65536 + g * 256 + b
      return v === 8388608 ? null : (v < 8388608 ? v : v - 16777216) / 100
    },
  },
  terrarium: {
    credit: ['Elevation Tiles / Mapzen（標高）', 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md'],
    url: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`,
    zoom: { near: [14], far: [11] },
    height: (r, g, b) => {
      const h = r * 256 + g + b / 256 - 32768
      return h <= 0 ? null : h
    },
  },
}
const inJapan = (lat, lon) => lat > 24 && lat < 46 && lon > 123 && lon < 146

function tiles(source, zoom) {
  const cache = new Map()
  const tile = (x, y) => {
    const key = x + '/' + y
    if (!cache.has(key))
      cache.set(
        key,
        request([source.url(zoom, x, y)]).then(async (r) =>
          r.ok ? decodePng(Buffer.from(await r.arrayBuffer())) : null,
        ),
      )
    return cache.get(key)
  }
  return async (lat, lon) => {
    const n = 2 ** zoom
    const x = ((lon + 180) / 360) * n,
      y = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n
    const image = await tile(Math.floor(x), Math.floor(y))
    if (!image) return null
    const i =
      (Math.floor((y % 1) * image.height) * image.width + Math.floor((x % 1) * image.width)) * image.channels
    return source.height(image.data[i], image.data[i + 1], image.data[i + 2])
  }
}

// The first zoom level which has a height there.
function layered(source, zooms) {
  const samplers = zooms.map((zoom) => tiles(source, zoom))
  return async (lat, lon) => {
    for (const sample of samplers) {
      const h = await sample(lat, lon)
      if (h !== null) return h
    }
    return null
  }
}

// A square grid of `cells` around the location, rows from north to south.
async function grid(frame, sample, half, cells, surface) {
  const [south, west] = frame.degrees(-half, half),
    [north, east] = frame.degrees(half, -half)
  const rows = []
  for (let i = 0; i <= cells; i++)
    rows.push(
      await Promise.all(
        Array.from({ length: cells + 1 }, async (_, j) => {
          const h = await sample(north - ((north - south) * i) / cells, west + ((east - west) * j) / cells)
          return h === null ? null : Math.round(h * 10) / 10
        }),
      ),
    )
  return { bounds: [south, west, north, east].map((v) => +v.toFixed(7)), surface, rows }
}

const key = (p) => p.lat.toFixed(7) + ',' + p.lon.toFixed(7)
// The outlines of a relation come in pieces, to be joined end to end.
export function joinRings(ways) {
  const open = ways.map((way) => [...way]),
    rings = []
  while (open.length) {
    const ring = open.shift()
    while (key(ring[0]) !== key(ring.at(-1))) {
      const end = key(ring.at(-1))
      const i = open.findIndex((w) => key(w[0]) === end || key(w.at(-1)) === end)
      if (i < 0) break
      const [next] = open.splice(i, 1)
      if (key(next[0]) !== end) next.reverse()
      ring.push(...next.slice(1))
    }
    if (ring.length > 3 && key(ring[0]) === key(ring.at(-1))) rings.push(ring.slice(0, -1))
  }
  return rings
}

function inside(ring, [x, z]) {
  return ring.reduce((odd, [ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]
    return az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax) ? !odd : odd
  }, false)
}
// The part of a ring within `half` metres east, west, north and south.
export function clip(ring, half) {
  let out = ring
  for (const [axis, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
    const from = out
    out = []
    from.forEach((p, i) => {
      const q = from[(i + 1) % from.length]
      const a = half - sign * p[axis],
        b = half - sign * q[axis]
      if (a >= 0) out.push(p)
      if (a * b < 0) out.push([0, 1].map((k) => p[k] + (a / (a - b)) * (q[k] - p[k])))
    })
  }
  return out.length >= 3 ? out : null
}

// "#a52a2a", "red" and the like; anything else is left to the default.
const NAMED = {
  white: 'e8e6e0', black: '33333a', grey: '8f8f8f', gray: '8f8f8f', red: 'a5483c', brown: '7a5a44',
  yellow: 'd8c27a', green: '5f7a5a', blue: '5a7090', beige: 'd8cbb0', orange: 'c07a45', silver: 'b8bcc0',
}
const paint = (value) => {
  const v = value?.trim().toLowerCase()
  const hex = /^#?([0-9a-f]{6})$/.exec(v ?? '')
  return hex ? hex[1] : NAMED[v]
}
const metres = (value) => {
  const n = parseFloat(value)
  return Number.isFinite(n) && !/ft|'/.test(value) ? n : undefined
}
const TYPICAL = { house: 6, detached: 6, apartments: 14, shed: 3, garage: 3, hut: 3, school: 12, temple: 9, shrine: 6 }
const PLAIN_WALLED = new Set('castle temple shrine church cathedral chapel pagoda ruins roof'.split(' '))
function heights(tags) {
  const levels = parseFloat(tags['building:levels'])
  const tagged = metres(tags.height) ?? (levels > 0 ? levels * 3.2 + 1 : undefined)
  const height = tagged ?? TYPICAL[tags.building] ?? 7
  const low = metres(tags.min_height) ?? (parseFloat(tags['building:min_level']) * 3.2 || 0)
  return { height: +height.toFixed(1), ...(low > 0 && low < height && { minHeight: +low.toFixed(1) }), guessed: !tagged }
}

// OSM elements to the objects of generated.json. Ids stay the same between runs.
export function toItems(elements, frame, { radius, water }) {
  const local = (ring) => ring.map((p) => frame.point([p.lat, p.lon]))
  const degrees = (ring) => ring.map(([x, z]) => frame.degrees(x, z).map((v) => +v.toFixed(7)))
  const outlines = (e) => {
    if (e.type === 'way') return joinRings([e.geometry]).map((ring) => ({ ring: local(ring), holes: [] }))
    const members = (role) => (e.members ?? []).filter((m) => m.role === role && m.geometry).map((m) => m.geometry)
    const holes = joinRings(members('inner')).map(local)
    return joinRings(members('outer'))
      .map(local)
      .map((ring) => ({ ring, holes: holes.filter((hole) => inside(ring, hole[0])) }))
  }
  const centre = (ring) => [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
  // Where an item is from the location, for finding it in the file.
  const where = ([x, z]) => ({
    az: Math.round((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360,
    m: Math.round(Math.hypot(x, z)),
  })
  const items = [],
    buildings = [],
    notes = []
  for (const e of elements) {
    // The areas around the viewpoint come as tags only.
    if (e.type !== 'node' && !e.geometry && !e.members) continue
    const tags = e.tags ?? {}
    const id = `osm:${e.type}/${e.id}`
    const name = tags.name ? { name: tags.name } : {}
    if (e.type === 'node') {
      if (tags.natural !== 'tree') continue
      const at = [+e.lat.toFixed(7), +e.lon.toFixed(7)]
      const height = metres(tags.height)
      items.push({ id, type: 'tree', ...name, ...where(frame.point(at)), at, ...(height && { height }) })
      continue
    }
    const part = tags['building:part'] && tags['building:part'] !== 'no'
    const kind = part || tags.building ? 'building' : tags.natural === 'water' ? 'water' : 'wood'
    outlines(e).forEach(({ ring, holes }, n) => {
      const reach = kind === 'water' ? water : radius
      if (kind !== 'building') {
        ring = clip(ring, reach)
        if (!ring) return
        holes = holes.map((hole) => clip(hole, reach)).filter(Boolean)
      }
      const item = {
        id: n ? `${id}/${n}` : id,
        type: kind,
        ...name,
        ...where(centre(ring)),
        [kind === 'building' ? 'footprint' : 'area']: degrees(ring),
        ...(holes.length && { holes: holes.map(degrees) }),
      }
      if (kind === 'wood') Object.assign(item, { height: 11, ...(tags.leaf_type === 'needleleaved' && { leaves: 'needle' }) })
      if (kind === 'building') {
        const { guessed, ...size } = heights(tags)
        const color = paint(tags['building:colour']),
          roofColor = paint(tags['roof:colour'])
        Object.assign(item, size, color && { color }, roofColor && { roofColor })
        // Historic and religious buildings have no rows of office windows.
        if (tags.historic || PLAIN_WALLED.has(tags.building)) item.windows = false
        // A canopy: only its roof is there.
        if (tags.building === 'roof' && !item.minHeight) item.minHeight = +Math.max(0, item.height - 0.4).toFixed(1)
        if (['pyramidal', 'hipped'].includes(tags['roof:shape']))
          Object.assign(item, { roof: 'pyramid', roofHeight: metres(tags['roof:height']) ?? 3 })
        if (guessed) item.guessedHeight = true
        buildings.push({ item, ring, holes, part })
      } else items.push(item)
    })
  }
  // Where a building is mapped in parts, the parts replace its outline.
  const parts = buildings.filter((b) => b.part).map((b) => centre(b.ring))
  for (const b of buildings) {
    if (!b.part && parts.some((p) => inside(b.ring, p))) continue
    if (inside(b.ring, [0, 0]) && !b.holes.some((hole) => inside(hole, [0, 0]))) {
      notes.push(`Left out ${b.item.id} ${b.item.name ?? ''}: it would enclose the viewpoint.`)
      continue
    }
    items.push(b.item)
  }
  items.sort((a, b) => a.m - b.m || a.id.localeCompare(b.id))
  return { items, notes }
}

// One row or object to a line, so that a text editor can find and compare them.
export function write(data) {
  const terrain = data.terrain.map(
    ({ rows, ...grid }) =>
      JSON.stringify(grid).slice(0, -1) + ',"rows":[\n' + rows.map((row) => JSON.stringify(row)).join(',\n') + ']}',
  )
  return `{"terrain":[\n${terrain.join(',\n')}],\n"items":[\n${data.items.map((i) => JSON.stringify(i)).join(',\n')}\n]}\n`
}

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
const saveJson = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n')

function register(id, title, lat, lon, folder) {
  const catalog = readJson('asset/catalog.json')
  if (catalog.some((o) => o.id === id)) return
  const regions = readJson('asset/region/index.json')
  const number = 1 + Math.max(...Object.keys(regions).map((r) => +r.slice(1)))
  const region = 'R' + String(number).padStart(6, '0')
  const location = `${Math.abs(lat)}° ${lat < 0 ? 'S' : 'N'}　${Math.abs(lon)}° ${lon < 0 ? 'W' : 'E'}`
  catalog.push({ id, name: title, keywords: title, location, path: folder, region })
  regions[region] = { name: title, origin: [lat, lon, 0], path: 'asset/region/' + region, frame: id }
  saveJson('asset/catalog.json', catalog)
  saveJson('asset/region/index.json', regions)
}

async function main(args) {
  const options = {}
  const words = args.filter((arg) => {
    const option = /^--(\w+)=(.*)$/.exec(arg)
    if (option) options[option[1]] = option[2]
    return !option
  })
  const [id, lat, lon, title] = [words[0], +words[1], +words[2], words[3]]
  if (!/^L\d{6}$/.test(id ?? '') || !(Math.abs(lat) <= 85) || !(Math.abs(lon) <= 180) || !title)
    throw Error('Usage: node generate.mjs L000033 <lat> <lon> "<title>" [--radius=600] [--offset=9]')
  const reach = { radius: +(options.radius ?? 600), water: 2400 }
  const existing = readJson('asset/catalog.json').find((o) => o.id === id)
  const folder = existing?.path ?? `asset/landscape/user/${id}`
  const frame = localFrame({ lat, lon })
  const source = SOURCES[options.elevation ?? (inJapan(lat, lon) ? 'gsi' : 'terrarium')]
  if (!source) throw Error('--elevation is gsi or terrarium')

  console.log('Reading OpenStreetMap…')
  const elements = await mapData(lat, lon, reach)
  const { items, notes } = toItems(elements, frame, reach)
  console.log('Reading elevation…')
  // Parks and open country are grass; other built-up surroundings are paved.
  const green = elements.some((e) => e.type !== 'node' && !e.geometry && !e.members)
  const dense = items.filter((i) => i.type === 'building' && i.m < 300).length > 60
  const ground = options.ground ?? (dense && !green ? 'paving' : 'grass')
  // The fine grid must end on lines of the coarse one.
  const coarse = reach.radius / 4
  const cells = Math.round(reach.radius / 10 / 8) * 8
  const sample = layered(source, source.zoom.near)
  const terrain = [
    await grid(frame, sample, reach.radius, cells, ground),
    await grid(frame, layered(source, source.zoom.far), coarse * 64, 128, '4d5e42'),
  ]
  if (options.detail) {
    // Four times as fine, ending on lines of the grid around it.
    const cell = (2 * reach.radius) / cells
    const half = reach.radius - Math.round((reach.radius - Math.min(+options.detail, reach.radius)) / cell) * cell
    terrain.unshift(await grid(frame, sample, half, Math.round((8 * half) / cell), ground))
  }

  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'generated.json'), write({ terrain, items }))
  const layout = join(folder, 'layout.json')
  if (!existsSync(layout)) {
    const offset = +(options.offset ?? (inJapan(lat, lon) ? 9 : Math.round(lon / 15)))
    // Labels: the four directions, then the tallest named buildings.
    const landmarks = items
      .filter((i) => i.type === 'building' && i.name)
      .sort((a, b) => b.height / Math.max(b.m, 50) - a.height / Math.max(a.m, 50))
      .filter((i, n, list) => list.findIndex((o) => o.name === i.name) === n)
      .slice(0, 4)
      .map((i) => [i.name, i.az, Math.round((Math.atan2(i.height * 0.6, i.m) * 180) / Math.PI)])
    saveJson(layout, {
      id,
      title,
      region: title,
      lat,
      lon,
      offset,
      zone: offset === 9 ? 'JST' : 'UTC' + (offset >= 0 ? '+' : '') + offset,
      angle: landmarks[0]?.[1] ?? 0,
      pitch: landmarks[0] ? Math.max(3, landmarks[0][2]) : 4,
      fov: 40,
      objects: 'generated.json',
      edits: 'edits.json',
      sites: [...landmarks, ['北', 0, 3], ['東', 90, 3], ['南', 180, 3], ['西', 270, 3]],
      sources: [['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'], source.credit],
    })
  }
  const edits = join(folder, 'edits.json')
  if (!existsSync(edits)) writeFileSync(edits, '[]\n')
  notes.push(...applyEdits(items, readJson(edits)).warnings)
  register(id, title, lat, lon, folder)
  const count = (type) => items.filter((i) => i.type === type).length
  console.log(
    `${folder}: ${count('building')} buildings (${items.filter((i) => i.guessedHeight).length} heights guessed), ` +
      `${count('water')} water, ${count('wood')} woods, ${count('tree')} trees`,
  )
  for (const note of notes) console.log(note)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2))
