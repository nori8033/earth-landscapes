// A release read from another origin, as docs/distribution.md describes it:
// the host holds only the release's code, the data comes with CORS.
// node bench/release.mjs [site dir] [data dir]   after npm run build, build_site and publish_data
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { launch } from './browser.mjs'
import { serve } from './serve.mjs'

const siteDir = resolve(process.argv[2] || 'dist/site')
const dataDir = resolve(process.argv[3] || 'dist/data')
const work = mkdtempSync(join(tmpdir(), 'release-'))
const read = (path) => JSON.parse(readFileSync(path))
const { release } = read(join(dataDir, 'releases.json')).at(-1)
const manifest = read(join(dataDir, `releases/${release}.json`))

// The host application: the code of the release and its own page, nothing else.
const app = join(work, 'app')
for (const name of manifest.code) cpSync(join(dataDir, manifest.files[name].url), join(app, name))
writeFileSync(
  join(app, 'index.html'),
  `<!doctype html><body style="margin:0"><div id="a" style="position:relative;width:960px;height:540px"></div>
<script type="module">
import { createLandscape } from './landscape-host.js'
window.show = async (options) => {
  window.landscape?.dispose()
  const events = []
  try {
    window.landscape = await createLandscape({
      container: document.getElementById('a'),
      onLandscapeOutline: () => events.push('outline'),
      ...options,
    })
    return { events }
  } catch (error) {
    return { events, error: error.message, shown: document.getElementById('a').childElementCount }
  }
}
</script></body>`,
)

const cors = { 'access-control-allow-origin': '*' }
const data = join(work, 'data')
cpSync(dataDir, data, { recursive: true })
const host = await serve(app)
const origin = await serve(data, cors)
const browser = await launch()

const objects = (paths, from = manifest) => paths.map((path) => from.files[path].url.split('/')[1]).sort()
const need = (id, from = manifest) => from.sites[id].files

// A browser with its own cache, which records what it asks of each origin.
async function visitor() {
  const context = await browser.newContext()
  const page = await context.newPage()
  page.on('pageerror', (e) => console.log('pageerror', e.message))
  const asked = { data: [], host: [] }
  context.on('request', (request) => {
    if (request.url().startsWith(origin.url)) asked.data.push(new URL(request.url()).pathname.split('/').at(-1))
    if (request.url().startsWith(host.url)) asked.host.push(new URL(request.url()).pathname.slice(1))
  })
  const show = async (options) => {
    asked.data.length = asked.host.length = 0
    return page.evaluate((options) => window.show(options), { dataBase: origin.url, release, ...options })
  }
  await page.goto(host.url + 'index.html')
  await page.waitForFunction(() => window.show)
  return { context, page, asked, show }
}

const checks = {
  async 'A place is shown from another origin, from the code and a release alone'() {
    const { context, page, asked, show } = await visitor()
    const result = await show({ site: 'L000001' })
    assert.equal(result.error, undefined)
    assert.deepEqual(result.events, ['outline'])
    assert.deepEqual(asked.data.filter((name) => !name.endsWith('.json')).sort(), objects(need('L000001')))
    const local = asked.host.filter((name) => !manifest.code.includes(name.split('?')[0]))
    assert.deepEqual(local, [])
    // What is on screen, reduced: a landscape, and another one after the change.
    const picture = async () => {
      const png = (await page.locator('#a').screenshot()).toString('base64')
      return page.evaluate(async (png) => {
        const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
        const canvas = new OffscreenCanvas(96, 54)
        const ctx = canvas.getContext('2d')
        ctx.drawImage(image, 0, 0, 96, 54)
        return Array.from(ctx.getImageData(0, 0, 96, 54).data)
      }, png)
    }
    const colours = (p) => new Set(p.filter((_, i) => i % 4 === 0)).size
    await page.waitForTimeout(3000)
    const before = await picture()
    assert.ok(colours(before) > 40, 'nothing was drawn')
    await page.evaluate(() => (landscape.date('2026-12-21'), landscape.time(1020), landscape.look(240, 5, 40)))
    await page.waitForTimeout(3000)
    const after = await picture()
    assert.ok(colours(after) > 40, 'nothing was drawn')
    assert.ok(after.filter((v, i) => Math.abs(v - before[i]) > 12).length > after.length / 10, 'the view did not change')
    assert.ok(await page.evaluate(() => landscape.sunlight().length))
    await context.close()
  },
  async 'The same release comes from the cache, and another place adds only what it lacks'() {
    const { context, asked, show, page } = await visitor()
    await show({ site: 'L000001' })
    await page.reload()
    await page.waitForFunction(() => window.show)
    assert.equal((await show({ site: 'L000001' })).error, undefined)
    assert.deepEqual(asked.data, [])
    assert.equal((await show({ site: 'L000002' })).error, undefined)
    const held = new Set(need('L000001'))
    assert.deepEqual(asked.data.sort(), objects(need('L000002').filter((path) => !held.has(path))))
    await context.close()
  },
  async 'A newer release fetches only what changed'() {
    // The same place with one pack compressed anew: other bytes, a new release.
    const changed = join(work, 'site')
    cpSync(siteDir, changed, { recursive: true })
    const pack = need('L000002').find((path) => path.endsWith('pack1.bin.gz'))
    writeFileSync(join(changed, pack), gzipSync(gunzipSync(readFileSync(join(changed, pack))), { level: 1 }))
    const out = join(work, 'next')
    execFileSync('python3', ['publish_data.py', changed, out, '--index', join(dataDir, 'releases.json')], { stdio: 'pipe' })
    cpSync(join(out, 'objects'), join(data, 'objects'), { recursive: true })
    cpSync(join(out, 'releases'), join(data, 'releases'), { recursive: true })
    const index = read(join(out, 'releases.json'))
    assert.equal(index.at(-2).release, release)
    const next = read(join(out, `releases/${index.at(-1).release}.json`))
    const { context, asked, show } = await visitor()
    await show({ site: 'L000002' })
    assert.equal((await show({ site: 'L000002', release: index.at(-1).release })).error, undefined)
    assert.deepEqual(asked.data.sort(), [index.at(-1).release + '.json', ...objects([pack], next)].sort())
    assert.equal((await show({ site: 'L000002' })).error, undefined)
    assert.deepEqual(asked.data, [])
    await context.close()
  },
  async 'Without the data origin a cached release still shows, and without a cache it is an error'() {
    const warm = await visitor()
    await warm.show({ site: 'L000002' })
    const cut = (route) => route.abort('internetdisconnected')
    await warm.context.route(origin.url + '**', cut)
    assert.equal((await warm.show({ site: 'L000002' })).error, undefined)
    await warm.context.close()

    const cold = await visitor()
    // Down, refused by CORS, and never answering.
    await cold.context.route(origin.url + '**', cut)
    let result = await cold.show({ site: 'L000002' })
    assert.match(result.error, /^Could not fetch /)
    assert.deepEqual([result.events, result.shown], [[], 0])
    await cold.context.unroute(origin.url + '**')
    const closed = await serve(data)
    result = await cold.show({ site: 'L000002', dataBase: closed.url })
    assert.match(result.error, /^Could not fetch /)
    closed.close()
    const silent = createServer(() => {})
    await new Promise((done) => silent.listen(0, '127.0.0.1', done))
    result = await cold.show({ site: 'L000002', dataBase: `http://127.0.0.1:${silent.address().port}/`, timeout: 2000 })
    assert.match(result.error, /did not load within 2000 ms/)
    assert.equal(result.shown, 0)
    silent.closeAllConnections()
    silent.close()
    await cold.context.close()
  },
  async 'A missing or altered file and mixed versions are refused before anything is shown'() {
    const refused = async (pattern, options = {}) => {
      const { context, show } = await visitor()
      const result = await show({ site: 'L000002', ...options })
      assert.match(result.error ?? 'shown', pattern)
      assert.deepEqual([result.events, result.shown], [[], 0])
      await context.close()
    }
    const damage = async (path, edit, pattern) => {
      const original = readFileSync(path)
      edit(original)
      await refused(pattern)
      writeFileSync(path, original)
    }
    const pack = join(data, manifest.files[need('L000002').find((p) => p.endsWith('pack0.bin.gz'))].url)
    const altered = (bytes) => {
      const copy = Buffer.from(bytes)
      copy[copy.length - 1] ^= 1
      return copy
    }
    await damage(pack, (bytes) => writeFileSync(pack, altered(bytes)), /^Checksum mismatch/)
    await damage(pack, () => rmSync(pack), /: 404$/)
    const list = join(data, `releases/${release}.json`)
    await damage(list, (bytes) => writeFileSync(list, Buffer.concat([bytes, Buffer.from(' ')])), /^Checksum mismatch/)
    const code = join(app, 'app.js')
    await damage(code, (bytes) => writeFileSync(code, Buffer.concat([bytes, Buffer.from('\n')])), /app\.js .*is not of release/)
    await refused(/has no landscape|Unknown landscape/, { site: 'L999999' })
    await refused(/Give the release/, { release: null })
    await refused(/holds only the baked views/, { query: 'live' })
  },
}

let failed = 0
try {
  for (const [name, check] of Object.entries(checks)) {
    try {
      await check()
      console.log('ok', name)
    } catch (error) {
      failed++
      console.log('FAIL', name, '\n ', error.message)
    }
  }
} finally {
  await browser.close()
  host.close()
  origin.close()
  rmSync(work, { recursive: true, force: true })
}
process.exit(failed ? 1 : 0)
