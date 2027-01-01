// Checks of the host module (landscape-host.js) in a browser: how it loads,
// fails, changes place, keeps time and copies its picture.
// node bench/host.mjs [site dir]     after npm run build
import { writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { launch } from './browser.mjs'
import { serve } from './serve.mjs'

const root = resolve(process.argv[2] || '.')
const harness = join(root, 'host-test.html')
writeFileSync(
  harness,
  `<!doctype html><body style="margin:0;background:#204">
<div id="a" style="position:relative;width:960px;height:540px"></div>
<div id="b" style="position:absolute;left:0;top:0;width:480px;height:270px;visibility:hidden"></div>
<script type="module">
import { createLandscape } from './landscape-host.js'
const adapter = await navigator.gpu.requestAdapter()
const device = await adapter.requestDevice({ requiredFeatures: adapter.features.has('core-features-and-limits') ? ['core-features-and-limits'] : [] })
const errors = []
device.onuncapturederror = (e) => errors.push(e.error.message)
let texture, size, copies = 0
const copy = (l) => {
  const c = l.canvas
  if (!texture || size !== c.width + 'x' + c.height) {
    size = c.width + 'x' + c.height
    texture = device.createTexture({ size: [c.width, c.height], format: 'rgba8unorm', usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
  }
  l.copyTo(texture)
  copies++
}
// The newest copy as { width, height, data }.
async function read() {
  const w = texture.width, h = texture.height, row = Math.ceil(w * 4 / 256) * 256
  const buffer = device.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
  const encoder = device.createCommandEncoder()
  encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow: row }, [w, h])
  device.queue.submit([encoder.finish()])
  await buffer.mapAsync(GPUMapMode.READ)
  const data = new Uint8Array(w * h * 4), mapped = new Uint8Array(buffer.getMappedRange())
  for (let y = 0; y < h; y++) data.set(mapped.subarray(y * row, y * row + w * 4), y * w * 4)
  return { width: w, height: h, data }
}
Object.assign(window, { createLandscape, device, copy, read, errors, copied: () => copies })
window.started = true
</script></body>`,
)
const site = await serve(root)
const browser = await launch()
async function open() {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  page.on('pageerror', (e) => console.log('pageerror', e.message))
  await page.goto(site.url + 'host-test.html')
  await page.waitForFunction(() => window.started)
  return page
}
const settled = (page) =>
  page.waitForFunction(() => landscape.frame.contentDocument.querySelector('canvas').dataset.settled === 'true', null, { timeout: 600000 })
const checks = {
  async 'The outline is shown and copied within a second'() {
    const page = await open()
    const result = await page.evaluate(async () => {
      const started = performance.now()
      const container = document.getElementById('a')
      let first
      window.landscape = await createLandscape({
        container,
        site: 'L000002',
        device,
        onFrame(l) {
          copy(l)
          // On screen, not only in the copy: the outline canvas over the frame.
          const [lower, upper] = container.firstElementChild.children
          first ??= {
            ms: Math.round(performance.now() - started),
            drawn: [lower, upper].some((e) => e?.tagName === 'CANVAS' && e.width > 0),
            text: container.textContent,
          }
        },
      })
      return { first, complete: Math.round(performance.now() - started) }
    })
    console.log(`  outline ${result.first.ms} ms, complete ${result.complete} ms`)
    assert.ok(result.first.ms < 1000)
    assert.deepEqual([result.first.drawn, result.first.text], [true, ''])
    assert.deepEqual(await page.evaluate(() => errors), [])
    await page.close()
  },
  async 'An embedded picture carries no air and keeps its sky clear'() {
    const page = await open()
    const result = await page.evaluate(async () => {
      let sharp
      const view = await createLandscape({
        container: document.getElementById('a'),
        site: 'L000001',
        device,
        onLandscapeOutline(l) {
          l.time(740)
          l.look(133, 3, 42)
        },
        onFrame(l) {
          copy(l)
          if (l.frame.style.opacity === '') sharp ??= read()
        },
      })
      const marks = view.frame.contentWindow.performance
      await new Promise((r) => setTimeout(r, 2000))
      const before = await sharp
      const after = await read()
      let changed = 0, sky = 0
      for (let i = 0; i < before.data.length; i++) {
        if (i % 4 === 3 && !before.data[i]) sky++
        if (before.data[i] !== after.data[i]) changed++
      }
      return { air: marks.getEntriesByName('city:atmosphere').length, changed, sky, errors }
    })
    assert.deepEqual(result.errors, [])
    assert.ok(result.sky > 500, JSON.stringify(result))
    assert.deepEqual([result.air, result.changed], [0, 0])
    await page.close()
  },
  async 'A time between minutes reaches the picture'() {
    const page = await open()
    const minute = await page.evaluate(async () => {
      window.landscape = await createLandscape({ container: document.getElementById('a'), site: 'L000001', device })
      landscape.time(430.49)
      return landscape.frame.contentWindow.cityLandscape.view.minute
    })
    assert.equal(minute, 430.49)
    await page.close()
  },
  async 'What is asked for while loading holds afterwards'() {
    const page = await open()
    const view = await page.evaluate(async () => {
      window.landscape = await createLandscape({
        container: document.getElementById('a'),
        site: 'L000002',
        device,
        onLandscapeOutline(l) {
          l.date('2026-12-21')
          l.time(1125.5)
          l.look(100, 5, 30)
        },
      })
      return landscape.frame.contentWindow.cityLandscape.view
    })
    assert.deepEqual(view, { az: 100, el: 5, fov: 30, minute: 1125.5, date: '2026-12-21' })
    await page.close()
  },
  async 'What is asked for just before the picture appears holds'() {
    const page = await open()
    // The viewer assigns onresize once it has its meshes and has read what was
    // asked for; its first picture is still to be made.
    await page.addInitScript(() => {
      if (window === window.parent) return
      let handler
      Object.defineProperty(window, 'onresize', {
        configurable: true,
        get: () => handler,
        set(f) {
          handler = f
          queueMicrotask(() => window.parent.justBefore?.())
        },
      })
    })
    await page.reload()
    await page.waitForFunction(() => window.started)
    const view = await page.evaluate(async () => {
      let handle, shown
      window.justBefore = () => {
        shown = handle.frame.style.opacity !== '0'
        handle.date('2026-12-21')
        handle.time(1125.5)
        handle.look(100, 5, 30)
      }
      window.landscape = await createLandscape({
        container: document.getElementById('a'),
        site: 'L000002',
        device,
        onLandscapeOutline: (l) => (handle = l),
      })
      return { shown, ...landscape.frame.contentWindow.cityLandscape.view }
    })
    assert.deepEqual(view, { shown: false, az: 100, el: 5, fov: 30, minute: 1125.5, date: '2026-12-21' })
    await page.close()
  },
  async 'Asking at the start paints the outline once'() {
    const page = await open()
    const paints = await page.evaluate(async () => {
      let count = 0
      const put = CanvasRenderingContext2D.prototype.putImageData
      CanvasRenderingContext2D.prototype.putImageData = function (...args) {
        count++
        return put.apply(this, args)
      }
      window.landscape = await createLandscape({
        container: document.getElementById('a'),
        site: 'L000002',
        device,
        onLandscapeOutline(l) {
          l.date('2026-12-21')
          l.time(1125.5)
          l.look(100, 5, 30)
        },
      })
      return count
    })
    assert.equal(paints, 1)
    await page.close()
  },
  async 'A viewer which cannot load rejects, with no time limit'() {
    for (const missing of [/preview\.js/, /app\.js/, /index\.html|\/landscape\/L000002\/\?/]) {
      const page = await open()
      await page.route(missing, (route) => route.fulfill({ status: 503 }))
      const outcome = await page.evaluate(() =>
        Promise.race([
          createLandscape({ container: document.getElementById('a'), site: 'L000002', device, timeout: 0 }).then(
            () => 'complete',
            () => 'rejected',
          ),
          new Promise((r) => setTimeout(r, 20000, 'still waiting')),
        ]),
      )
      assert.equal(outcome, 'rejected', String(missing))
      assert.equal(await page.evaluate(() => document.getElementById('a').children.length), 0)
      await page.close()
    }
  },
  async 'A failed second pack rejects, and another try works'() {
    const page = await open()
    let fail = true
    await page.route(/pack1\.bin/, (route) => (fail ? route.fulfill({ status: 503 }) : route.continue()))
    const load = () =>
      page.evaluate(async () => {
        try {
          window.landscape = await createLandscape({ container: document.getElementById('a'), site: 'L000002', device, timeout: 0 })
          return 'complete'
        } catch (e) {
          return e.message
        }
      })
    assert.match(await load(), /pack1/)
    const left = await page.evaluate(() => [document.getElementById('a').children.length, Object.keys(cityLandscapeHosts).length])
    assert.deepEqual(left, [0, 0])
    fail = false
    assert.equal(await load(), 'complete')
    await page.close()
  },
  async 'A place may be left while it loads, for another which loads alongside'() {
    const page = await open()
    const result = await page.evaluate(async () => {
      const controller = new AbortController()
      let oldFrames = 0,
        aborted = false,
        second
      const first = createLandscape({
        container: document.getElementById('a'),
        site: 'L000001',
        device,
        signal: controller.signal,
        onFrame: () => aborted && oldFrames++,
        onLandscapeOutline() {
          second = createLandscape({ container: document.getElementById('b'), site: 'L000002', device })
        },
      }).then(
        () => 'complete',
        (e) => e.name,
      )
      // Leave once both frames are loading.
      while (document.querySelectorAll('iframe').length < 2) await new Promise((r) => setTimeout(r, 10))
      aborted = true
      controller.abort()
      const outcome = await first
      window.landscape = await second
      await new Promise((r) => setTimeout(r, 1000))
      return {
        outcome,
        oldFrames,
        site: landscape.frame.contentWindow.cityLandscape.site.id,
        hosts: Object.keys(cityLandscapeHosts).length,
        left: document.getElementById('a').children.length,
      }
    })
    assert.deepEqual(result, { outcome: 'AbortError', oldFrames: 0, site: 'L000002', hosts: 1, left: 0 })
    assert.deepEqual(await page.evaluate(() => errors), [])
    await page.close()
  },
  async 'Lamps drawn over the canvas are in the copy'() {
    const page = await open()
    await page.evaluate(async () => {
      window.landscape = await createLandscape({ container: document.getElementById('a'), site: 'L000002', device, onFrame: copy })
      landscape.time(1260)
      // Towards crossings, whose signals are also drawn over the canvas.
      landscape.look(240, 0, 45)
      document.getElementById('a').style.visibility = 'visible'
      const doc = landscape.frame.contentDocument
      // Steady lamps, so that both pictures show the same ones.
      doc.getElementById('blink').value = 'steady'
      doc.getElementById('blink').dispatchEvent(new Event('change'))
    })
    await settled(page)
    await page.waitForTimeout(500)
    // The frame as displayed, then the host's copy laid over the same colour.
    const shot = (await page.screenshot({ path: process.env.SHOT || join(tmpdir(), 'host-frame.png') })).toString('base64')
    const result = await page.evaluate(async (shot) => {
      copy(landscape)
      const { data, width, height } = await read()
      const png = await createImageBitmap(await (await fetch('data:image/png;base64,' + shot)).blob())
      const displayed = new OffscreenCanvas(width, height).getContext('2d')
      displayed.drawImage(png, 0, 0)
      const shown = displayed.getImageData(0, 0, width, height).data
      const sheet = new OffscreenCanvas(width, height).getContext('2d')
      landscape.frame.contentWindow.cityLandscape.lamps().draw(sheet, width, height)
      const marks = sheet.getImageData(0, 0, width, height).data
      const behind = [34, 0, 68]
      // Mean channel difference, over all pixels and over those a lamp covers.
      const sum = { all: 0, lamps: 0 },
        count = { all: 0, lamps: 0 }
      for (let i = 0; i < data.length; i += 4) {
        let d = 0
        for (let k = 0; k < 3; k++) d += Math.abs(data[i + k] + behind[k] * (1 - data[i + 3] / 255) - shown[i + k]) / 3
        sum.all += d
        count.all++
        if (marks[i + 3] < 128) continue
        sum.lamps += d
        count.lamps++
      }
      const doc = landscape.frame.contentDocument
      return {
        all: sum.all / count.all,
        lamps: sum.lamps / count.lamps,
        pixels: count.lamps,
        dots: [...doc.querySelectorAll('#signals i')].filter((e) => !e.hidden).length,
        paths: [...doc.querySelectorAll('#lenses path')].filter((p) => p.style.display !== 'none' && p.getAttribute('d')).length,
      }
    }, shot)
    console.log(
      `  ${result.dots} aviation lamps, ${result.paths} traffic paths; difference from the displayed frame ` +
        `${result.all.toFixed(2)} over all pixels, ${result.lamps.toFixed(1)} over ${result.pixels} lamp pixels`,
    )
    assert.ok(result.dots > 0 && result.paths > 0 && result.pixels > 0)
    assert.ok(result.all < 1 && result.lamps < 25)
    // A change of signals alone reaches the host.
    const before = await page.evaluate(() => copied())
    await page.waitForFunction((n) => copied() > n, before, { timeout: 120000 })
    assert.deepEqual(await page.evaluate(() => errors), [])
    await page.close()
  },
}
let failed = 0
try {
  for (const [name, check] of Object.entries(checks)) {
    if (process.env.ONLY && !name.includes(process.env.ONLY)) continue
    try {
      await check()
      console.log('ok', name)
    } catch (error) {
      failed++
      console.log('not ok', name, '\n ', error.message.split('\n').slice(0, 12).join('\n  '))
    }
  }
} finally {
  await browser.close()
  site.close()
  rmSync(harness)
}
process.exit(failed ? 1 : 0)
