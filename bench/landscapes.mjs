// node bench/landscapes.mjs dist/site [site ids...]
// Switch sites on a single prepared device, without the browser HTTP cache.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { launch, instrument } from './browser.mjs'
import { serve } from './serve.mjs'

const root = resolve(process.argv[2] ?? 'dist/site')
const selected = process.argv.slice(3)
const sites = selected.length ? selected : JSON.parse(readFileSync(resolve(root, 'asset/catalog.json')))
  .map(({ id }) => id).filter(id => id.startsWith('L'))
const server = await serve(root)
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  await page.addInitScript(instrument)
  await page.goto(server.url)
  await page.evaluate(async () => {
    document.body.innerHTML = '<div style="position:fixed;inset:0"></div>'
    const { prepareLandscape, createLandscape, prepareRoof } = await import('./landscape-host.js')
    const device = await (await navigator.gpu.requestAdapter()).requestDevice()
    device.onuncapturederror = e => console.error(e.error.message)
    const program = await prepareLandscape(device)
    if (program !== await prepareRoof(device)) throw Error('Warm-up cache miss')
    window.land = async site => {
      const count = gpuStats.pipelines
      const start = performance.now()
      let outline
      const view = await createLandscape({ device, site, container: document.body.firstElementChild,
        onLandscapeOutline: () => { outline = performance.now() - start } })
      const elapsed = performance.now() - start
      const frame = view.frame.contentWindow
      const result = {
        site: frame.cityLandscape.site.id,
        maskMs: Math.round(outline),
        fullMs: Math.round(elapsed),
        fast: !!frame.performance.getEntriesByName('city:full-frame').length,
        newPipelines: gpuStats.pipelines - count,
        stages: Object.fromEntries(frame.performance.getEntriesByType("mark").filter(m => m.name.startsWith("city:")).map(m => [m.name.slice(5), Math.round(m.startTime)])),
      }
      view.dispose()
      return result
    }
  })
  const measured = []
  for (const site of sites) {
    const result = await page.evaluate(site => window.land(site), site)
    measured.push(result)
    console.log(JSON.stringify(result))
    assert.equal(result.site, site)
    assert.ok(result.fast)
    assert.equal(result.newPipelines, 0)
    assert.deepEqual(errors, [])
  }
  // Keep stdout as one JSON record per site for downstream comparisons.
  const mean = key => measured.reduce((total, r) => total + r[key], 0) / measured.length
  const over = measured.filter(r => r.fullMs > 5000).map(r => r.site)
  console.error(`${measured.length} sites, mean mask ${mean('maskMs').toFixed(1)} ms, mean full ${mean('fullMs').toFixed(1)} ms`)
  if (over.length) console.error('Over 5 s:', over.join(', '))
} finally {
  await browser.close()
  server.close()
}
