// Startup, transfer and per-frame workload of a built site, on a software WebGPU
// adapter. Times depend on this machine; counts and bytes do not.
// node bench/measure.mjs <site dir> [landscape ...]
import { launch, instrument } from './browser.mjs'
import { serve } from './serve.mjs'

const [root, ...ids] = process.argv.slice(2)
const runs = +(process.env.RUNS || 3)
const site = await serve(root)
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]
for (const id of ids.length ? ids : ['L000001', 'L000002']) {
  const results = []
  for (let run = 0; run < runs; run++) {
    const browser = await launch()
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const bytes = {}
    page.on('response', async (r) => {
      const length = +(r.headers()['content-length'] || 0)
      bytes[new URL(r.url()).pathname] = length
    })
    page.on('pageerror', (e) => console.log('pageerror', e.message))
    await page.addInitScript(instrument)
    await page.goto(`${site.url}index.html?landscape=${id}`)
    await page.waitForFunction(() => performance.getEntriesByName('city:first-frame').length, null, { timeout: 600000 })
    const marks = await page.evaluate(() =>
      Object.fromEntries(performance.getEntriesByType('mark').filter((m) => m.name.startsWith('city:')).map((m) => [m.name.slice(5), Math.round(m.startTime)])),
    )
    // Staged packs finish loading after the first frame.
    await page.waitForFunction(() => document.querySelector('canvas').dataset.refined !== 'false', null, { polling: 50, timeout: 600000 })
    if (await page.evaluate(() => document.querySelector('canvas').dataset.refined)) marks.refined = Math.round(await page.evaluate(() => performance.now()))
    const result = { marks, bytes: Object.values(bytes).reduce((a, b) => a + b, 0), files: bytes }
    if (run === 0) {
      await page.waitForFunction(() => document.querySelector('canvas').dataset.settled === 'true', null, { timeout: 900000 })
      result.pipelines = await page.evaluate(() => gpuStats.pipelines)
      // Work done while nobody touches a finished picture.
      const resting = await page.evaluate(() => gpuStats.submits.length)
      await page.waitForTimeout(60000)
      result.restingSubmitsPerMinute = (await page.evaluate(() => gpuStats.submits.length)) - resting
      // One clock step redraws the whole picture, including a shadow update.
      result.frame = await page.evaluate(async () => {
        const before = gpuStats.submits.length
        const input = document.getElementById('time')
        document.querySelector('canvas').dataset.settled = 'pending'
        input.value = +input.value + 1
        input.dispatchEvent(new Event('input'))
        await new Promise((r) => setTimeout(r, 100))
        while (document.querySelector('canvas').dataset.settled !== 'true') await new Promise((r) => setTimeout(r, 500))
        const s = gpuStats.submits.slice(before)
        const largest = s.reduce((a, b) => (b.triangles > a.triangles ? b : a))
        return { largest: { draws: largest.draws, triangles: Math.round(largest.triangles) }, submits: s.length }
      })
    }
    results.push(result)
    await browser.close()
  }
  const phases = Object.keys(results[0].marks)
  console.log(
    JSON.stringify({
      id,
      marks: Object.fromEntries(phases.map((p) => [p, median(results.map((r) => r.marks[p]))])),
      pipelines: results[0].pipelines,
      frame: results[0].frame,
      restingSubmitsPerMinute: results[0].restingSubmitsPerMinute,
      bytes: results[0].bytes,
      files: results[0].files,
    }),
  )
}
site.close()
