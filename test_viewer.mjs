import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three/webgpu'
import { createRenderer, initWebGPU } from './webgpu.mjs'
import { usePackedGPU } from './gpu-load.mjs'
import { clipMatrix, covers, createViewer, detailed, halton, isSlow, isSlowStill, nextQuality, shadowPause, reprojection, OVERSCAN, SAMPLES } from './viewer.mjs'

function look(azimuth, elevation, fov, over = 1) {
  const camera = new T.PerspectiveCamera(fov, 16 / 9, 0.15, 22000)
  const a = (azimuth * Math.PI) / 180,
    e = (elevation * Math.PI) / 180
  camera.lookAt(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e))
  camera.updateMatrixWorld()
  if (over !== 1) for (const i of [0, 5]) camera.projectionMatrix.elements[i] /= over
  return camera
}

test('Turning the head reprojects every direction onto the same stored pixel', () => {
  const stored = look(107, 8, 74),
    current = look(112, 5, 60)
  const M = reprojection(clipMatrix(stored), clipMatrix(current))
  for (const [x, y] of [
    [0, 0],
    [0.4, -0.7],
    [-0.9, 0.8],
  ]) {
    const point = new T.Vector3(x, y, 0.5).unproject(current).normalize().multiplyScalar(500)
    const expected = point.project(stored)
    const q = new T.Vector3(x, y, 1).applyMatrix3(M)
    assert.ok(Math.abs(q.x / q.z - expected.x) < 1e-9 && Math.abs(q.y / q.z - expected.y) < 1e-9)
  }
})

test('A stored picture is reused only while it covers the whole screen', () => {
  const at = (camera) => clipMatrix(camera)
  const wide = at(look(100, 5, 40, OVERSCAN))
  assert.equal(covers(reprojection(wide, at(look(100, 5, 40)))), true)
  assert.equal(covers(reprojection(wide, at(look(104, 6, 40)))), true)
  assert.equal(covers(reprojection(wide, at(look(125, 5, 40)))), false)
  assert.equal(covers(reprojection(wide, at(look(100, 5, 70)))), false)
  assert.equal(covers(reprojection(wide, at(look(280, 5, 40)))), false, 'the view behind must not match')
})

test('Subpixel offsets are distinct, centred and stay within one pixel', () => {
  const points = Array.from({ length: SAMPLES }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5])
  assert.equal(new Set(points.map(String)).size, SAMPLES)
  for (const axis of [0, 1]) {
    assert.ok(points.every((p) => Math.abs(p[axis]) < 0.5))
    assert.ok(Math.abs(points.reduce((sum, p) => sum + p[axis], 0) / SAMPLES) < 0.06)
  }
})

test('Moving resolution follows the measured frame time and stays in range', () => {
  assert.equal(nextQuality(0, 50), 1)
  assert.equal(nextQuality(2, 20), 2)
  assert.equal(nextQuality(2, 8), 1)
  assert.equal(nextQuality(0, 5), 0)
  let step = 0
  for (let i = 0; i < 20; i++) step = nextQuality(step, 500)
  assert.equal(nextQuality(step, 500), step)
  assert.equal(isSlow(step, 100), true)
  assert.equal(isSlow(step, 40), false)
  assert.equal(isSlow(0, 100), false)
})

test('Shadow updates are spaced by the speed of the GPU', () => {
  assert.equal(shadowPause(0, 1), 250)
  assert.equal(shadowPause(8, 2), 125)
  assert.equal(shadowPause(200, 2), 800)
  assert.equal(shadowPause(5000, 1), 1500)
})

// Counts the scene's frames and hands out the GPU's completion on request.
function stage({ ms = 1 } = {}) {
  let clock = 0,
    timers = [],
    waits = 0,
    shaded = 0,
    drawn = 0
  const scene = new T.Scene()
  const saved = [globalThis.setTimeout, globalThis.clearTimeout, globalThis.requestAnimationFrame, performance.now]
  globalThis.setTimeout = (f, delay = 0) => (timers.push({ f, at: clock + delay }), timers.at(-1))
  globalThis.clearTimeout = (t) => (timers = timers.filter((x) => x !== t))
  globalThis.requestAnimationFrame = (f) => globalThis.setTimeout(f, 1)
  performance.now = () => clock
  let target = null
  const renderer = {
    autoClear: true,
    setPixelRatio() {},
    setSize() {},
    setRenderTarget: (t) => (target = t),
    render(object) {
      if (object === scene) shaded++
      else if (!target) drawn++
    },
    backend: {
      device: { queue: { onSubmittedWorkDone: () => (waits++, new Promise((r) => globalThis.setTimeout(r, ms))) } },
    },
  }
  const flush = async () => { for (let i = 0; i < 12; i++) await null }
  return {
    scene,
    viewer: createViewer(renderer, { night: () => 0 }),
    get counts() { return { waits, shaded, drawn } },
    async settle() {
      for (await flush(); timers.length; await flush()) {
        timers.sort((a, b) => a.at - b.at)
        const next = timers.shift()
        clock = Math.max(clock, next.at)
        next.f()
      }
    },
    end() { [globalThis.setTimeout, globalThis.clearTimeout, globalThis.requestAnimationFrame, performance.now] = saved },
  }
}
async function staged(options, run) {
  const s = stage(options)
  try {
    s.viewer.resize(640, 360, 1)
    await run(s)
  } finally {
    s.end()
  }
}

test('Zooming in step by step shades new pixels, while a small pan reuses them', () =>
  staged({}, async ({ scene, viewer, settle, ...s }) => {
    viewer.show(scene, look(10.3, 13, 40), 'noon')
    await settle()
    const { renders, reused } = viewer.stats
    viewer.show(scene, look(10.8, 13.2, 40), 'noon')
    assert.deepEqual([viewer.stats.renders, viewer.stats.reused], [renders, reused + 1], 'pan')
    let fov = 40,
      last = clipMatrix(look(10.3, 13, 40)),
      shaded = renders
    for (let i = 0; i < 6; i++) {
      fov /= 1.5
      const camera = look(10.3, 13, fov)
      viewer.show(scene, camera, 'noon')
      if (viewer.stats.renders > shaded) last = clipMatrix(look(10.3, 13, fov, OVERSCAN))
      shaded = viewer.stats.renders
      assert.ok(detailed(last, clipMatrix(camera)), `${fov} degrees`)
    }
    assert.ok(shaded - renders >= 3)
  }))

test('A reused picture is waited for like any other', () =>
  staged({}, async (s) => {
    s.viewer.show(s.scene, look(100, 5, 40), 'noon')
    await s.settle()
    const before = s.counts
    for (let i = 1; i <= 10; i++) s.viewer.show(s.scene, look(100 + i * 0.1, 5, 40), 'noon')
    assert.equal(s.counts.shaded, before.shaded)
    assert.equal(s.counts.drawn - before.drawn, 10)
    assert.equal(s.counts.waits - before.waits, 10)
    assert.equal(s.viewer.stats.gpu, 0, 'reuse says nothing about the cost of shading')
  }))

test('A slow GPU gets a shorter still without any input', async () => {
  assert.equal(isSlowStill([500, 500]), false)
  assert.equal(isSlowStill([500, 20, 500]), false, 'one quick sample shows the others were a hiccup')
  for (const [ms, expected] of [[300, SAMPLES / 2], [10, SAMPLES]])
    await staged({ ms }, async ({ scene, viewer, settle }) => {
      viewer.show(scene, look(100, 5, 40), 'noon')
      await settle()
      assert.equal(viewer.stats.samples, expected)
      assert.ok(Math.abs(viewer.stats.still - ms) < 2)
    })
})

test('Startup draws the floor, central buildings, then the edges without losing their shadows', async () => {
  const { openingLayers, partialView } = await import('./opening.mjs')
  const { CASTERS } = await import('./shadows.mjs')
  const scene = new T.Scene(), terrace = new T.Group(), detail = new T.Group()
  scene.add(terrace, detail)
  const add = (parent, x, z, modelId) => {
    const mesh = new T.Mesh(new T.BoxGeometry())
    mesh.userData.modelId = modelId
    mesh.position.set(x, 0, z)
    parent.add(mesh)
    return mesh
  }
  const ground = add(terrace, 0, -4), rail = add(detail, 0, -6)
  const middle = add(scene, 0, -900, 'A'), trim = add(scene, 4, -900, 'A')
  const edge = add(scene, 500, -900, 'B'), close = add(scene, 50, -90, 'C')
  const back = add(scene, 0, 900, 'D'), shadow = add(scene, 0, -700, 'A')
  shadow.layers.set(CASTERS.far)
  const layers = openingLayers(scene, terrace, detail, look(0, 0, 40))
  assert.deepEqual(layers, [[ground], [rail, middle, trim, close], [edge, back]])
  const mask = new T.Texture()
  assert.throws(() => partialView(scene, mask, layers[2], () => {
    assert.equal(scene.background, mask)
    assert.equal(edge.layers.isEnabled(0), false)
    assert.equal(edge.layers.isEnabled(CASTERS.both), true)
    assert.equal(middle.layers.isEnabled(0), true)
    throw Error('render failure')
  }), /render failure/)
  assert.equal(scene.background, null)
  assert.equal(edge.layers.mask, 1)
  assert.equal(shadow.layers.mask, 1 << CASTERS.far)
})

test('Intermediate startup passes do not kick off stills or bias frame timings', () =>
  staged({ ms: 1000 }, async (s) => {
    for (const phase of ['ground', 'near']) {
      s.viewer.show(s.scene, look(0, 0, 30), phase, true, true)
      await s.settle()
    }
    assert.equal(s.counts.shaded, 2)
    assert.equal(s.viewer.stats.gpu, 0)
    s.viewer.show(s.scene, look(0, 0, 30), 'full')
    await s.settle()
    assert.ok(s.counts.shaded > 3)
  }))

test('A missing GPU adapter fails without opening a different canvas context', async () => {
  const contexts = []
  const canvas = { width: 1, height: 1, getContext(kind) { contexts.push(kind); return null } }
  const renderer = createRenderer({ canvas })
  const failure = new Error('Adapter unavailable')
  renderer.backend.init = async () => { throw failure }
  await assert.rejects(initWebGPU(renderer), (error) => error.message.includes('WebGPU') && error.cause === failure)
  assert.equal(renderer.backend.isWebGPUBackend, true)
  assert.deepEqual(contexts, [])
})

test('The default loader uses packed geometry even with an obsolete renderer option', () => {
  assert.equal(usePackedGPU(new URLSearchParams('gl=1')), true)
  for (const query of ['classic', 'live']) assert.equal(usePackedGPU(new URLSearchParams(query)), false)
})
