// The first picture, well before the 3D viewer is ready: the sky, the sun and
// the site's baked landscape outline, drawn with a 2D canvas. Then it loads the viewer.
import { readLandscapeOutline } from './landscape-outline.mjs'
import { paintOutline } from './outline.mjs'
import { solarDay } from './sun.mjs'
import { loadLandscape, usePackedGPU, webGPURequired } from './gpu-load.mjs'
import { fetchData } from './assets.mjs'

// { id: { path, az, el, fov, minute, sun: solarDay options } }, from pack.py.
const sites = __SITES__
const app = document.currentScript.dataset.app

function start() {
  const script = document.createElement('script')
  script.src = app
  document.body.appendChild(script)
}

function draw(landscapeOutline, site) {
  const canvas = document.createElement('canvas')
  canvas.id = 'preview'
  canvas.dataset.view = [site.az, site.el, site.fov, site.minute, innerWidth, innerHeight].join()
  const scale = window.landscapeBoot ? Math.min(0.5, 540 / innerWidth) : 0.5
  canvas.width = Math.ceil(innerWidth * scale)
  canvas.height = Math.ceil(innerHeight * scale)
  const ctx = canvas.getContext('2d', window.landscapeBoot ? { willReadFrequently: true } : undefined)
  paintOutline(ctx, landscapeOutline, site, solarDay(site.sun).direction(site.minute))
  Object.assign(canvas.style, { zIndex: 9, pointerEvents: 'none' })
  document.body.appendChild(canvas)
  const load = document.getElementById('load')
  Object.assign(load.style, { background: 'transparent', alignContent: 'end', paddingBottom: '24px' })
  performance.mark('city:preview')
}

async function preview() {
  if (!navigator.gpu) {
    document.getElementById('load').textContent = webGPURequired
    return
  }
  const root = document.documentElement.dataset
  const params = new URLSearchParams(location.search)
  const site = sites[root.landscape || params.get('landscape') || 'L000001']
  if (!site || root.model || params.get('asset') || params.has('live') || params.has('embed')) return start()
  const skyData = fetchData(site.path + '/view/landscape-outline.bin')
  if (usePackedGPU(params)) {
    // Adapter discovery can overlap the outline fetch and CPU rasterization.
    const device = navigator.gpu
      .requestAdapter({ powerPreference: 'high-performance' })
      .then((adapter) => adapter?.requestDevice())
      .catch(() => undefined)
    window.landscapeBoot = { ...loadLandscape(site), device }
  }
  try {
    const sky = readLandscapeOutline(await skyData)
    window.landscapeOutline = sky
    draw(sky, site)
  } catch (error) {
    console.warn(error)
  }
  if (!window.landscapeBoot) {
    // The browser can fetch the initial geometry while the viewer parses.
    const hint = document.createElement('link')
    hint.rel = 'preload'
    hint.as = 'fetch'
    hint.crossOrigin = 'anonymous'
    hint.href = site.path + '/view/pack0.bin.gz?v=' + __DATA_VERSION__
    document.head.appendChild(hint)
  }
  // Let the picture reach the screen before the viewer occupies the thread.
  if (window.landscapeBoot) requestAnimationFrame(start)
  else requestAnimationFrame(() => requestAnimationFrame(start))
}
preview()
