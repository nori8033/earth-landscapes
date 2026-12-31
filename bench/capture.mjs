// Fixed-view screenshots of a built site directory.
// node bench/capture.mjs <site dir> <output dir> [landscape ...]
import { mkdirSync, readFileSync } from 'node:fs'
import { launch } from './browser.mjs'
import { serve } from './serve.mjs'

const [root, out, ...only] = process.argv.slice(2)
const views = JSON.parse(readFileSync(new URL('views.json', import.meta.url)))
const width = +(process.env.W || 1280),
  height = +(process.env.H || 720)
const filter = process.env.VIEWS?.split(',')
mkdirSync(out, { recursive: true })
const site = await serve(root)
const browser = await launch()
for (const id of only.length ? only : Object.keys(views)) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => console.log(id, 'error', e.message))
  await page.goto(`${site.url}index.html?landscape=${id}${process.env.QUERY || ''}`)
  await page.waitForFunction(() => document.querySelector('canvas').dataset.settled === 'true', null, { timeout: 600000 })
  // View packs load the rest of the sphere after the first picture.
  await page.waitForFunction(() => document.querySelector('canvas').dataset.refined !== 'false', null, { timeout: 600000 })
  await page.keyboard.press('h')
  await page.evaluate(() => (document.getElementById('signals').style.visibility = 'hidden'))
  for (const [name, az, el, fov, minute] of views[id] || [['home', null]]) {
    if (filter && !filter.includes(name)) continue
    const started = Date.now()
    // A site without listed views is shot as it opens.
    if (az != null || minute != null) {
      await page.evaluate(
      ([az, el, fov, minute]) => {
        document.querySelector('canvas').dataset.settled = 'pending'
        if (minute != null) window.cityLandscape.time(minute)
        if (az != null) window.cityLandscape.look(az, el, fov)
      },
      [az, el, fov, minute],
    )
    // The new frame marks the canvas busy. Without this a late sample of the
    // previous view could pass for the finished picture.
      await page.waitForFunction(() => document.querySelector('canvas').dataset.settled === 'false', null, { polling: 10, timeout: 600000 })
      await page.waitForFunction(() => document.querySelector('canvas').dataset.settled === 'true', null, { timeout: 600000 })
    }
    await page.screenshot({ path: `${out}/${id}-${name}.png` })
    console.log(id, name, Date.now() - started, 'ms')
  }
  await page.close()
}
await browser.close()
site.close()
