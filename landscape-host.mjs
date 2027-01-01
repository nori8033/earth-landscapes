// A landscape for a host page which draws its own sky, such as a
// planetarium. The picture runs in a frame of the same origin with a transparent
// sky; it can render on the host's GPUDevice, and the host can copy each new
// picture into a texture of its own. The sun and the landscape outline are also available
// as plain data, for hiding stars and timing sunrise.
//
// The landscape outline is drawn first. onLandscapeOutline is
// called then: everything on the handle works from that moment. createLandscape
// resolves when the landscape is complete, and rejects (disposing of itself) if
// it cannot load, if `signal` aborts it or after `timeout` milliseconds.
//
//   const landscape = await createLandscape({ container, base: '/landscape/', site: 'L000002', device })
//   landscape.date('2026-12-21'); landscape.time(430.5); landscape.look(120, 8, 40)
//   landscape.visible(azimuth, altitude, 0.27)   // share of a disc in sight
import { readLandscapeOutline, visibleFraction } from './landscape-outline.mjs'
import { paintOutline } from './outline.mjs'
import { sunlight } from './sunrise.mjs'
import { apparent, solarDay } from './sun.mjs'
import { loadLandscape, usePackedGPU, webGPURequired } from './gpu-load.mjs'
import { prepareLandscape } from './gpu-pipelines.mjs'
import { openRelease, checkCode, siteFiles } from './release.mjs'

// Optional warm-up for all packed WebGPU views. Call await prepareLandscape(device)
// once during host startup, then pass the same GPUDevice to createLandscape.
// Each device reuses its own pipeline promise across visits.
export { prepareLandscape, prepareLandscape as prepareRoof }

// { id: { path, az, el, fov, minute, sun: solarDay options } }, from pack.py.
const sites = __SITES__
const version = typeof __DATA_VERSION__ === 'undefined' ? '' : '?v=' + __DATA_VERSION__

async function fetchLandscapeOutline(url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw Error(`${url}: ${response.status}`)
  // Some development servers already decode the transfer.
  const body =
    response.headers.get('content-encoding') === 'gzip'
      ? response.body
      : response.body.pipeThrough(new DecompressionStream('gzip'))
  return readLandscapeOutline(await new Response(body).arrayBuffer())
}

const layer = (element) => {
  element.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:auto'
  return element
}
// Once the browser has had a chance to show what was just drawn.
const painted = () =>
  new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve))
    setTimeout(resolve, 100)
  })

// `base` is the root of the built or published site; `query` adds parameters
// for the viewer, such as 'perf'. With `dataBase` and `release`, the data is
// read from that published release, of this or another origin, and `base` holds
// only its code.
export async function createLandscape({
  container,
  base = './',
  dataBase,
  release,
  site = 'L000001',
  device,
  onFrame,
  onLandscapeOutline,
  signal,
  timeout = 60000,
  query = '',
} = {}) {
  if (!navigator.gpu) throw Error(webGPURequired)
  const info = sites[site]
  if (!info) throw Error(`Unknown landscape: ${site}`)
  if (!base.endsWith('/')) base += '/'
  if (dataBase && !usePackedGPU(new URLSearchParams(query))) throw Error('A release holds only the baked views')
  signal?.throwIfAborted()

  // Each landscape speaks with its own frame, also while another still loads.
  const hosts = (window.cityLandscapeHosts ??= {})
  const id = Math.random().toString(36).slice(2)
  // What the picture should show; the frame reads it when it is ready.
  const state = {}
  const root = layer(document.createElement('div'))
  const frame = layer(document.createElement('iframe'))
  frame.allowTransparency = true
  Object.assign(frame.style, { background: 'transparent', colorScheme: 'normal', opacity: 0 })
  const outline = layer(document.createElement('canvas'))
  outline.style.zIndex = 1
  const rough = document.createElement('canvas')
  // With lamps: the last picture, and it again with them on top.
  const kept = document.createElement('canvas'),
    lit = document.createElement('canvas')

  let landscapeOutline,
    day = solarDay(info.sun),
    shown = false,
    disposed = false,
    stale = false,
    queued = false,
    lampKey,
    blinking,
    deadline,
    stop
  const stopped = new Promise((_, reject) => (stop = reject))
  stopped.catch(() => {})
  const inner = () => frame.contentWindow.cityLandscape
  // How the frame and this module reach each other. The viewer adds `follow`
  // once it can take what is asked for.
  const link = { device, state, onFrame: present }
  if (device && usePackedGPU(new URLSearchParams(query))) link.landscapeProgram = prepareLandscape(device).catch(() => null)
  // Stops the downloads of a release when this landscape is given up.
  const downloads = new AbortController()
  const urls = []

  function paint() {
    const view = state.look ?? [info.az, info.el, info.fov]
    const w = container.clientWidth || 960,
      h = container.clientHeight || 540
    const scale = Math.min(Math.min(2, devicePixelRatio), Math.sqrt(8.3e6 / (w * h)))
    const roughScale = Math.min(0.5, 540 / w)
    rough.width = Math.ceil(w * roughScale)
    rough.height = Math.ceil(h * roughScale)
    const sun = day.direction(state.minute ?? info.minute)
    paintOutline(rough.getContext('2d'), landscapeOutline, { az: view[0], el: view[1], fov: view[2] }, sun, false)
    outline.width = Math.round(w * scale)
    outline.height = Math.round(h * scale)
    outline.getContext('2d').drawImage(rough, 0, 0, outline.width, outline.height)
  }
  // The outline is painted once for all that is asked for in one go, or when
  // its canvas is wanted.
  function repaint() {
    if (!stale) return
    stale = false
    paint()
  }
  function flush() {
    queued = false
    if (shown || disposed) return
    repaint()
    onFrame?.(api)
  }
  function change(update) {
    Object.assign(state, update)
    if (disposed) return
    link.follow?.(update)
    if (shown || !landscapeOutline) return
    stale = true
    if (queued) return
    queued = true
    queueMicrotask(flush)
  }
  const snapshot = (target, source) => {
    target.width = source.width
    target.height = source.height
    target.getContext('2d').drawImage(source, 0, 0)
  }
  // The frame has drawn a new picture.
  function present() {
    if (disposed) return
    if (!shown) {
      shown = true
      frame.style.opacity = ''
      outline.remove()
      // Lamps blink and signals change without a new picture.
      blinking = setInterval(() => {
        const key = inner().lamps()?.key
        if (key === lampKey) return
        lampKey = key
        onFrame?.(api)
      }, 100)
    }
    const lamps = inner().lamps()
    lampKey = lamps?.key
    if (lamps && device) snapshot(kept, api.canvas)
    onFrame?.(api)
  }
  function dispose(reason = new DOMException('The landscape was disposed of', 'AbortError')) {
    if (disposed) return
    disposed = true
    stop(reason)
    downloads.abort(reason)
    urls.forEach((url) => URL.revokeObjectURL(url))
    clearInterval(blinking)
    clearTimeout(deadline)
    removeEventListener('message', listen)
    signal?.removeEventListener('abort', abort)
    root.remove()
    delete hosts[id]
  }

  const api = {
    frame,
    // Holds everything which is displayed; hide this to show only a copy.
    element: root,
    get canvas() {
      if (shown) return frame.contentDocument.querySelector('canvas')
      repaint()
      return outline
    },
    look: (azimuth, altitude, verticalFov) => change({ look: [azimuth, altitude, verticalFov] }),
    time: (minute) => change({ minute }),
    date(date) {
      day = solarDay({ ...info.sun, date })
      change({ date })
    },
    // Copy the newest picture, premultiplied by its coverage, into a texture of
    // the canvas's size with COPY_DST and RENDER_ATTACHMENT usage, lamps
    // included. Call it from onFrame, while the picture is still current.
    copyTo(texture) {
      let source = api.canvas
      const lamps = shown && inner().lamps()
      if (lamps) {
        snapshot(lit, kept.width ? kept : source)
        lamps.draw(lit.getContext('2d'), lit.width, lit.height)
        source = lit
      }
      device.queue.copyExternalImageToTexture({ source }, { texture, premultipliedAlpha: true }, [source.width, source.height])
    },
    // Share of a disc of `radius` degrees which the landscape leaves in sight.
    visible: (azimuth, altitude, radius = 0) => visibleFraction(landscapeOutline, azimuth, altitude, Math.max(radius, 0.004)),
    sunPosition: (minute) => apparent(day.position(minute)),
    // [{ rise, set, riseError, setError }] in local minutes of the set date.
    sunlight: () => sunlight(landscapeOutline, day),
    dispose: () => dispose(),
  }

  let finish
  const complete = new Promise((resolve) => (finish = resolve))
  function listen(event) {
    if (event.source !== frame.contentWindow) return
    if (event.data?.type === 'city:ready') finish()
    if (event.data?.type === 'city:error') stop(Error(event.data.message))
  }
  const abort = () => dispose(signal.reason)
  addEventListener('message', listen)
  signal?.addEventListener('abort', abort)
  if (timeout) deadline = setTimeout(() => stop(Error(`The landscape did not load within ${timeout} ms`)), timeout)

  // The release's files for this site, each as a URL of its checked bytes.
  async function released() {
    const manifest = await openRelease(dataBase, release, downloads.signal)
    await checkCode(manifest, base, downloads.signal)
    const files = await siteFiles(manifest, site, downloads.signal)
    if (disposed) return
    return new Map(
      [...files].map(([path, bytes]) => {
        const url = URL.createObjectURL(new Blob([bytes]))
        urls.push(url)
        return [path, url]
      }),
    )
  }

  async function load() {
    // All of a release is here and checked before anything is shown.
    if (dataBase) link.files = await released()
    if (disposed) return
    if (usePackedGPU(new URLSearchParams(query))) link.landscapeBoot = loadLandscape(info, base, signal, link.files)
    const outline = `${info.path}/view/landscape-outline.bin.gz`
    landscapeOutline = await fetchLandscapeOutline(link.files ? link.files.get(outline) : base + outline + version, signal)
    if (disposed) return
    link.landscapeOutline = landscapeOutline
    hosts[id] = link
    root.append(outline)
    container.append(root)
    // Whatever onLandscapeOutline asks for goes into the first painting.
    stale = queued = true
    onLandscapeOutline?.(api)
    flush()
    await painted()
    // A published site has a page for each place, a development build has one,
    // and so has the code of a release.
    const route = `${base}landscape/${site}/index.html`
    const published = !dataBase && (await fetch(route, { method: 'HEAD', signal }).then((r) => r.ok, () => false))
    if (disposed) return
    const single = dataBase ? 'viewer.html' : 'index.html'
    const page = published ? `${route}?embed` : `${base}${single}?landscape=${site}&embed`
    // By its load event the frame has run its scripts, or failed to fetch them,
    // and then nothing in it can say so.
    frame.onload = () => {
      let viewer
      try {
        viewer = frame.contentWindow.cityLandscape
      } catch {}
      if (!viewer) stop(Error(`The viewer at ${page} failed to load`))
    }
    frame.src = `${page}&host=${id}${query && '&' + query}`
    root.append(frame)
    await complete
  }
  try {
    await Promise.race([load(), stopped])
  } catch (error) {
    dispose(error)
    throw error
  }
  clearTimeout(deadline)
  return api
}
