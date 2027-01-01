// Fixed-eye image pipeline. The landscape is shaded into one HDR target and
// reused: turning the head only reprojects pixels which are already finished.
// Once the view rests, subpixel-jittered frames are averaged into a clean still.
import * as T from 'three/webgpu'
import {
  Fn, abs, clamp, dot, float, fract, ivec2, max, mix, pow, sin, step, screenCoordinate, screenUV, smoothstep,
  texture, uniform, vec2, vec3, vec4, wgslFn,
} from 'three/tsl'
import { AIR_LIGHT, AIR_TONE, airPicture } from './atmosphere.mjs'

export const SAMPLES = 16
export const OVERSCAN = 1.35
const REST = 140
const GAMMA = 2.2

// Colours are authored for the display, and may exceed white. Averaging those
// values keeps cables and mullions as crisp as they are drawn. Exposure
// and highlight roll-off then work on linear light.
const decode = (c) => pow(max(c, vec3(0)), vec3(GAMMA))
const encode = (c) => pow(max(c, vec3(0)), vec3(1 / GAMMA))

export function halton(index, base) {
  let f = 1,
    r = 0
  for (let i = index; i > 0; i = Math.floor(i / base)) {
    f /= base
    r += f * (i % base)
  }
  return r
}

// Maps a view direction to homogeneous clip coordinates. With a fixed eye two
// such matrices are all that is needed to move between two photographs.
export function clipMatrix(camera, target = new T.Matrix3()) {
  const e = new T.Matrix4()
    .multiplyMatrices(camera.projectionMatrix, new T.Matrix4().extractRotation(camera.matrixWorldInverse))
    .elements
  return target.set(e[0], e[4], e[8], e[1], e[5], e[9], e[3], e[7], e[11])
}
// Screen position in the current view -> position in the stored picture.
export function reprojection(stored, current) {
  return stored.clone().multiply(current.clone().invert())
}
export function covers(matrix, limit = 1) {
  const v = new T.Vector3()
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      v.set(x, y, 1).applyMatrix3(matrix)
      if (v.z <= 0 || Math.abs(v.x / v.z) > limit || Math.abs(v.y / v.z) > limit) return false
    }
  return true
}
// Whether a stored picture still has enough pixels for the current zoom. The
// limit is a magnification of about 1.9 in each direction.
export const detailed = (stored, current) => stored.determinant() / current.determinant() > 0.28
// Resolution steps while moving. Rest frames always use the full resolution.
const steps = [1, 0.85, 0.7, 0.6, 0.5]
export function nextQuality(step, ms) {
  if (ms > 34 && step < steps.length - 1) return step + 1
  if (ms < 12 && step > 0) return step - 1
  return step
}
// A GPU which cannot keep up even at half resolution gets shorter stills.
export const isSlow = (step, ms) => step === steps.length - 1 && ms > 70

// The same for a view nobody has moved yet, from the time of its samples. Taking
// the quickest of three keeps a single hiccup from counting.
export const isSlowStill = (times) => times.length >= 3 && Math.min(...times.slice(-3)) > 100

// Milliseconds between shadow updates while the clock runs. Each map is renewed
// four times a second, or less often when the GPU needs longer for a frame.
export const shadowPause = (ms, maps) => Math.min(1500, Math.max(250 / maps, ms * 4))

function pass(node, options = {}) {
  const material = new T.NodeMaterial()
  material.fragmentNode = node
  material.depthTest = material.depthWrite = false
  Object.assign(material, options)
  return new T.QuadMesh(material)
}
// The renderer turns a camera's depth round on the first draw, after callers have
// read or altered its matrices, so do it for the camera beforehand.
export function matchDepth(renderer, camera) {
  const reversed = !!renderer.reversedDepthBuffer
  if (camera.reversedDepth === reversed) return
  camera._reversedDepth = reversed
  camera.updateProjectionMatrix()
}
function buffer(options = {}) {
  const rt = new T.RenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, ...options })
  rt.texture.generateMipmaps = false
  return rt
}

// `air` ({ sun, solar, horizon, active }) adds the demo viewer's air
// (atmosphere.mjs) to each shaded picture.
export function createViewer(renderer, { night, air, onRest = () => false, onSample = () => {}, onSettled = () => {}, maxPixels = 8.3e6, transparent = false, onPresent = () => {} } = {}) {
  // Both kinds of frame share this multisampled target, and so their pipelines.
  const scratch = buffer({ depthBuffer: true, samples: 4 })
  const still = buffer(),
    wide = buffer()
  const pictures = {
    wide: { K: new T.Matrix3(), key: null, zoom: 1 },
    still: { K: new T.Matrix3(), key: null, n: 0 },
  }
  if (air) scratch.depthTexture = new T.DepthTexture(1, 1, T.FloatType)
  const region = uniform(new T.Vector2(1, 1)),
    weight = uniform(1)
  // The rays of the picture last shaded.
  const lens = {
    right: uniform(new T.Vector3()),
    up: uniform(new T.Vector3()),
    forward: uniform(new T.Vector3()),
    planes: uniform(new T.Vector2()),
    size: uniform(new T.Vector2()),
    share: uniform(0),
  }
  // The shaded picture, with the air over it. The depth texture's type follows
  // the samples of the target.
  function shaded(uv) {
    if (!air) return texture(scratch.texture, uv)
    const depthType = scratch.samples ? 'texture_depth_multisampled_2d' : 'texture_depth_2d'
    return wgslFn(airPicture(depthType), [wgslFn(AIR_LIGHT), wgslFn(AIR_TONE)])({
      picture: texture(scratch.texture),
      depth: texture(scratch.depthTexture),
      p: ivec2(screenCoordinate.xy),
      size: ivec2(lens.size),
      right: lens.right,
      up: lens.up,
      forward: lens.forward,
      planes: lens.planes,
      sun: air.sun,
      solar: air.solar,
      horizon: air.horizon,
      exposure: float(0),
      share: lens.share,
    })
  }
  // With a transparent sky the pictures hold colour weighted by coverage, and
  // stills are running sums rather than running means, to keep the coverage.
  let copy, add
  function makePasses() {
    copy = transparent
      ? pass(texture(scratch.texture, screenUV.mul(region)), { transparent: true, blending: T.NoBlending })
      : pass(vec4(shaded(screenUV.mul(region)).rgb, 1))
    add = transparent
      ? pass(texture(scratch.texture, screenUV).mul(weight), {
          transparent: true,
          blending: T.CustomBlending,
          blendSrc: T.OneFactor,
          blendDst: T.OneFactor,
          blendSrcAlpha: T.OneFactor,
          blendDstAlpha: T.OneFactor,
        })
      : pass(vec4(shaded(screenUV).rgb, weight), {
          transparent: true,
          blending: T.NormalBlending,
        })
  }
  makePasses()
  const toWide = uniform(new T.Matrix3()),
    toStill = uniform(new T.Matrix3()),
    share = uniform(0),
    feather = uniform(0.05),
    gain = uniform(1) // turns a running sum of samples into their mean
  const picture = Fn(() => {
    const ndc = vec3(screenUV.x.mul(2).sub(1), float(1).sub(screenUV.y.mul(2)), 1)
    const place = (m) => {
      const q = m.mul(ndc)
      return vec3(q.xy.div(q.z), q.z)
    }
    const coords = (p) => clamp(vec2(p.x.mul(0.5).add(0.5), float(0.5).sub(p.y.mul(0.5))), 0, 1)
    const a = place(toWide),
      b = place(toStill)
    const edge = float(1).sub(max(abs(b.x), abs(b.y)))
    const inside = clamp(edge.div(feather).add(step(feather, 0.0001)), 0, 1).mul(step(0, b.z)).mul(share)
    if (transparent) return mix(texture(wide.texture, coords(a)), texture(still.texture, coords(b)).mul(gain), inside)
    return mix(texture(wide.texture, coords(a)).rgb, texture(still.texture, coords(b)).rgb, inside)
  })
  const exposure = uniform(1)
  // Leave midtones untouched and roll off only highlights that used to clip.
  const develop = (light) => {
    const c = light.mul(exposure)
    const peak = max(c.r, max(c.g, c.b))
    const start = 0.66,
      d = 1 - start
    const rolled = float(1).sub(float(d * d).div(max(peak, start).add(d - start)))
    const scale = mix(float(1), rolled.div(max(peak, 0.0001)), step(start, peak))
    const white = float(1).sub(float(1).div(max(peak.sub(rolled), 0).mul(0.05).add(1)))
    const grain = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5)
    return vec4(encode(mix(c.mul(scale), vec3(rolled), white)).add(grain.div(255)), 1)
  }
  // Develop the colour of what covers a pixel, then weight it again.
  const overSky = () => {
    const c = picture()
    const a = clamp(c.a, 0, 1)
    return vec4(develop(decode(c.rgb.div(max(a, 0.001)))).rgb.mul(a), a)
  }
  const plain = transparent
    ? pass(Fn(overSky)(), { transparent: true, blending: T.NoBlending })
    : pass(develop(decode(picture())))

  let width = 1,
    height = 1,
    full = [1, 1],
    quality = 0,
    ignored = 2,
    samples = SAMPLES,
    warming = 2,
    sampleTimes = []
  const stats = { gpu: 0, still: 0, renders: 0, reused: 0, quality: 1, samples: 0 }
  let done = Promise.resolve(),
    current,
    timer,
    settling = 0,
    lastInput = 0
  const size = (rt, w, h) => rt.setSize(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)))

  function resize(w, h, ratio) {
    width = w
    height = h
    const scale = Math.min(ratio, Math.sqrt(maxPixels / (w * h)))
    full = [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))]
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    size(scratch, ...full)
    size(still, ...full)
    pictures.wide.key = pictures.still.key = null
    resizeWide()
  }
  function resizeWide() {
    stats.quality = steps[quality]
    size(wide, full[0] * steps[quality], full[1] * steps[quality])
    pictures.wide.key = null
  }
  // Resolves when the GPU has caught up. Rapid input then skips stale views.
  function finished(measure, started) {
    const backend = renderer.backend
    const report = () => measure?.(performance.now() - started)
    return backend.device.queue.onSubmittedWorkDone().then(report, () => {})
  }
  // Pipeline compilation makes the opening frames of either kind unrepresentative.
  function movingTook(ms) {
    if (ignored-- > 0) return
    stats.gpu = stats.gpu ? stats.gpu * 0.6 + ms * 0.4 : ms
  }
  function sampleTook(ms) {
    if (warming-- > 0) return
    sampleTimes = [...sampleTimes.slice(-2), ms]
    stats.still = Math.min(...sampleTimes)
    if (isSlowStill(sampleTimes)) samples = SAMPLES / 2
  }
  function shade({ scene, camera }, w, h, { over = 1, jitter } = {}) {
    matchDepth(renderer, camera)
    const saved = camera.projectionMatrix.clone(),
      e = camera.projectionMatrix.elements
    for (const i of [0, 4, 8, 12]) {
      e[i] /= over
      e[i + 1] /= over
    }
    const K = clipMatrix(camera)
    if (air) {
      const basis = camera.matrixWorld.elements
      lens.right.value.fromArray(basis, 0).divideScalar(e[0])
      lens.up.value.fromArray(basis, 4).divideScalar(e[5])
      lens.forward.value.fromArray(basis, 8).negate()
      lens.planes.value.set(camera.near, camera.far)
      lens.size.value.set(w, h)
      lens.share.value = Number(air.active())
    }
    if (jitter)
      for (const i of [0, 4, 8, 12]) {
        e[i] += (e[i + 3] * jitter[0] * 2) / w
        e[i + 1] += (e[i + 3] * jitter[1] * 2) / h
      }
    scratch.viewport.set(0, 0, w, h)
    scratch.scissor.set(0, 0, w, h)
    renderer.setRenderTarget(scratch)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    camera.projectionMatrix.copy(saved)
    stats.renders++
    return K
  }
  function draw(quad, target) {
    renderer.setRenderTarget(target)
    quad.render(renderer)
    renderer.setRenderTarget(null)
  }
  function shoot(view, over) {
    const { width: w, height: h } = wide
    pictures.wide.K.copy(shade(view, w, h, { over }))
    pictures.wide.key = view.key
    pictures.wide.stale = false
    region.value.set(w / scratch.width, h / scratch.height)
    draw(copy, wide)
  }
  function present({ camera, key }) {
    const K = clipMatrix(camera)
    const a = pictures.wide.key === key
    toWide.value.copy(reprojection(pictures.wide.K, K))
    const s = pictures.still
    // An enlarged still must not cover a freshly shaded picture.
    share.value = s.key !== key || (a && !detailed(s.K, K)) ? 0 : s.n >= samples ? 1 : clamp01((s.n - 3) / 5)
    if (!a) share.value = s.key === key ? 1 : 0
    if (share.value) {
      const m = reprojection(s.K, K)
      toStill.value.copy(m)
      // Hide the seam around the sharp picture, but keep its own border intact.
      const [p, q] = [new T.Vector3(1, 1, 1), new T.Vector3(-1, -1, 1)].map((v) => v.applyMatrix3(m))
      const fits = [p.x / p.z - 1, p.y / p.z - 1, q.x / q.z + 1, q.y / q.z + 1].every((v) => Math.abs(v) < 1e-4)
      feather.value = fits ? 0 : 0.05
    }
    exposure.value = 1 + 0.5 * night()
    gain.value = transparent && s.n ? s.share / s.n : 1
    draw(plain, null)
    onPresent()
  }
  const clamp01 = (x) => Math.min(1, Math.max(0, x))

  // key identifies everything visible except the camera's direction.
  function show(scene, camera, key, pannable = true, partial = false) {
    const view = (current = { scene, camera, key, pannable })
    lastInput = performance.now()
    settling++
    const { wide: w, still: s } = pictures
    const K = clipMatrix(camera)
    const fresh = !w.stale && w.key === key && covers(reprojection(w.K, K)) && detailed(w.K, K)
    const sharp = s.key === key && s.n >= samples && covers(reprojection(s.K, K), 1.0001) && detailed(s.K, K)
    if (fresh || sharp) {
      stats.reused++
      present(view)
      // Reprojection is GPU work too. Without waiting, rapid input would queue it up.
      done = finished()
      if (!pannable && sharp) return done
    } else {
      const next = nextQuality(quality, stats.gpu || 20)
      if (next !== quality) {
        quality = next
        stats.gpu = 0
        resizeWide()
      } else if (scratch.samples && isSlow(quality, stats.gpu)) {
        // Jittered stills are antialiased without hardware multisampling.
        samples = SAMPLES / 2
        scratch.samples = 0
        scratch.dispose()
        if (air) makePasses()
        stats.gpu = 0
        ignored = 1
        warming = 2
        sampleTimes = []
      }
      const started = performance.now()
      // Turning leaves the stored picture at an edge. Shade a margin around it.
      shoot(view, pannable && w.key === key ? OVERSCAN : 1)
      present(view)
      done = finished(partial ? undefined : movingTook, started)
    }
    // Partial startup layers are immediately replaced, never supersampled.
    if (partial) return done
    // Count the pause from the finished picture. A slow frame is not a pause.
    clearTimeout(timer)
    const ticket = settling
    done.then(() => {
      if (ticket === settling) timer = setTimeout(() => rest(ticket), REST)
    })
    return done
  }
  async function rest(ticket) {
    const view = current,
      { still: s, wide: w } = pictures
    const alive = () => ticket === settling
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    await done
    if (!alive()) return
    // The owner reports whether it just replaced shadows this margin was made with.
    if (onRest()) w.stale = true
    const K = clipMatrix(view.camera)
    const same = s.key === view.key && s.n >= samples && s.K.elements.every((v, i) => Math.abs(v - K.elements[i]) < 1e-9)
    if (!same) {
      s.key = view.key
      s.n = 0
      s.share = samples // each sample of a running sum counts for 1 / share
      s.K.copy(K)
      while (s.n < samples) {
        await frame()
        if (!alive()) return
        const i = s.n,
          started = performance.now()
        onSample(i)
        shade(view, ...full, { jitter: [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5] })
        weight.value = transparent ? 1 / s.share : 1 / (i + 1)
        if (transparent && !i) {
          renderer.setRenderTarget(still)
          renderer.clear()
          renderer.setRenderTarget(null)
        }
        renderer.autoClear = false
        draw(add, still)
        renderer.autoClear = true
        stats.samples = s.n = i + 1
        // The clear of the first sample is replaced entirely at weight one.
        if (s.n >= samples || s.n % 4 === 0) present(view)
        await (done = finished(sampleTook, started))
        if (!alive()) return
      }
    }
    // Keep a margin ready, so the first drag starts without shading anything.
    const m = reprojection(w.K, K)
    if (view.pannable && (w.stale || w.key !== view.key || !covers(m, 0.86))) {
      await frame()
      if (!alive()) return
      shoot(view, OVERSCAN)
      await (done = finished())
      if (!alive()) return
    }
    onSettled(stats)
  }
  // A different presenter can take over the canvas when leaving model mode.
  function cancelStill() {
    settling++
    clearTimeout(timer)
  }
  return { resize, show, stats, cancelStill, get idle() { return done } }
}
