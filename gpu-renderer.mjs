// The original pack still supplies every visible triangle,
// including the rear hemisphere and the additional shadow-only geometry.
import * as T from 'three/webgpu'
import { panes } from './asset/building/JP/13101/facade.mjs'
import { solidParameters } from './gpu-solids.mjs'

const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255)
function materialParams(mesh, landmarkPaint, schedules) {
  const [type, key] = mesh.material.userData.recipe
  const data = new Float32Array(32)
  mesh.matrixWorld.toArray(data)
  let kind = 'solid'
  let image
  if (type === 'city') kind = 'city'
  else if (type === 'far') {
    kind = 'far'
    data[24] = key
  } else if (type === 'deck') {
    kind = 'deck'
    data[25] = Number(key === 'deck')
  } else if (type === 'surface' && panes[key]) {
    kind = 'glass'
    const [, , rx, ry, glass, wall] = panes[key]
    data.set(hex(glass), 16)
    data.set(hex(wall), 20)
    data.set(
      [
        rx,
        ry,
        Number(['blueWindow', 'atriumWindow', 'silverWindow'].includes(key)),
        Number(['shopWindow', 'atriumWindow', 'libraryWindow'].includes(key)),
      ],
      24,
    )
  } else if (
    type === 'tree' ||
    (type === 'garden' && ['leaves', 'wood'].includes(key)) ||
    key === 'botany' ||
    (type === 'ground' && ['crowns', 'foliage'].includes(key)) ||
    (type === 'surface' && key.startsWith('spray-'))
  ) {
    kind = 'foliage'
    data[24] = { leaves: 1, wood: 2, botany: 6, crowns: 4, foliage: 5 }[key] ?? 3
    image = key
  } else {
    if (key === 'cloudGate') image = key
    const { base, params } = solidParameters(mesh, landmarkPaint)
    if (params[0] >= 14) kind = 'finish'
    data.set(base, 16)
    data.set(params, 24)
  }
  if (mesh.geometry.attributes.pane && (kind === 'glass' || key === 'glass')) {
    data[23] = key === 'atriumWindow' ? 2 : key === 'hotelWindow' ? 3 : data[27] ? 4 : 1
  }
  const id = mesh.userData.modelId ?? mesh.parent.userData.modelId
  const schedule = schedules[id]
  if (schedule && (kind === 'glass' || key === 'glass')) {
    data[19] = id === 'B000042' ? 2 : id === 'B000043' ? 3 : 1
    if (schedule.width) data.set([schedule.width, schedule.rooms, schedule.base, schedule.height], 28)
  }
  return { kind, data, image }
}

// A shared layout allows a single vertex entry point for every finish. Store
// the buffers once, even when a shadow-only draw uses a different index range.
function interleave(a, out) {
  const p = a.position.array,
    n = a.normal.array,
    uv = a.uv?.array
  const info = a.tone ?? a.leaf ?? a.crown ?? a.spray ?? a.panelAxis
  const facade = a.facade?.array,
    building = a.building?.array
  for (let i = 0, j = 0, k = 0; i < a.position.count; i++, j += 3, k += 12) {
    out[k] = p[j]
    out[k + 1] = p[j + 1]
    out[k + 2] = p[j + 2]
    out[k + 3] = n[j]
    out[k + 4] = n[j + 1]
    out[k + 5] = n[j + 2]
    if (uv) {
      out[k + 6] = uv[2 * i]
      out[k + 7] = uv[2 * i + 1]
    }
    if (info) {
      const h = i * info.itemSize,
        b = info.array
      out[k + 8] = b[h]
      out[k + 9] = b[h + 1]
      out[k + 10] = b[h + 2]
      if (info.itemSize === 4) out[k + 11] = b[h + 3]
    } else if (a.pane) {
      out[k + 8] = a.pane.array[i]
    } else if (facade) {
      out[k + 6] = facade[j]
      out[k + 7] = facade[j + 1]
      out[k + 8] = building[j]
      out[k + 9] = facade[j + 2]
      out[k + 10] = building[j + 2]
      out[k + 11] = a.usageCode.array[i]
    }
  }
}

export function createLandscapeRenderer({
  device,
  canvas,
  scene,
  program,
  images,
  heights,
  landmarkPaint,
  schedules,
  shadows,
  eye,
  extent,
  embed,
  stats,
  host,
}) {
  const { programs, format, linear, samples } = program
  const context = canvas.getContext('webgpu')
  context.configure({
    device,
    format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
    alphaMode: embed ? 'premultiplied' : 'opaque',
  })
  const resources = []
  const buffer = (size, usage, write) => {
    const b = device.createBuffer({ size: Math.ceil(size / 4) * 4, usage, mappedAtCreation: !!write })
    if (write) {
      write(b.getMappedRange())
      b.unmap()
    }
    resources.push(b)
    return b
  }
  const texture = (format, size, usage) => {
    const t = device.createTexture({ format, size, usage })
    resources.push(t)
    return t
  }
  const bind = (layout, ...args) =>
    device.createBindGroup({
      layout,
      entries: args.map((resource, binding) => ({ binding, resource })),
    })
  const sampling = GPUTextureUsage.TEXTURE_BINDING
  const upload = sampling | GPUTextureUsage.COPY_DST
  const attachment = GPUTextureUsage.RENDER_ATTACHMENT
  const maps = { leaves: program.atlas }
  for (const [key, source] of Object.entries(images)) {
    const size = [source.width, source.height]
    const t = texture('rgba8unorm', size, upload)
    const ctx = source.getContext?.('2d') ?? new OffscreenCanvas(...size).getContext('2d', { willReadFrequently: true })
    if (ctx.canvas !== source) ctx.drawImage(source, 0, 0)
    device.queue.writeTexture({ texture: t }, ctx.getImageData(0, 0, ...size).data, { bytesPerRow: size[0] * 4 }, size)
    maps[key] = t.createView()
    source.close?.()
  }
  performance.mark('city:textures')
  // A single zero texel keeps the binding layout constant on sites without a city.
  const side = heights ? 2048 : 1
  const height = texture('r8unorm', [side, side], upload)
  if (heights) device.queue.writeTexture({ texture: height }, heights, { bytesPerRow: side }, [side, side])
  const dynamic = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
  const cascades = shadows.cameras.map((camera) => {
    const b = buffer(64, dynamic)
    return {
      camera,
      buffer: b,
      group: bind(program.light, { buffer: b }),
      map: texture('depth32float', [2048, 2048], sampling | attachment).createView(),
    }
  })
  const globals = new Float32Array(100)
  const frame = buffer(globals.byteLength, dynamic)
  const frameGroup = bind(
    program.frame,
    { buffer: frame },
    program.noise,
    program.repeat,
    cascades[0].map,
    (cascades[1] ?? cascades[0]).map,
    program.comparison,
    height.createView(),
  )
  const cache = new Map()
  const draws = []
  const moving = []
  scene.updateMatrixWorld(true)
  scene.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.material.userData.recipe) return
    const geom = mesh.geometry,
      a = geom.attributes
    let item = cache.get(a.position)
    if (!item) {
      const { data, kind, image } = materialParams(mesh, landmarkPaint, schedules)
      const mat = buffer(data.byteLength, GPUBufferUsage.UNIFORM, (b) => new Float32Array(b).set(data))
      // Live models (clocks) are ordinary Three.js meshes. Only changed
      // attributes, such as the hands, need another upload after startup.
      const live = mesh.parent.userData.live
      const vertices = buffer(a.position.count * 48, GPUBufferUsage.VERTEX | (live ? GPUBufferUsage.COPY_DST : 0),
        (b) => interleave(a, new Float32Array(b)))
      if (live) moving.push({ a, vertices, version: a.position.version })
      const idx = geom.index?.array
      const indices = idx && buffer(idx.byteLength, GPUBufferUsage.INDEX, (b) => new idx.constructor(b).set(idx))
      if (!geom.boundingSphere) geom.computeBoundingSphere()
      if (image === 'botany') maps.botany ??= program.botany()
      const group = bind(program.object, { buffer: mat }, maps[image] ?? maps.leaves, linear)
      item = {
        kind,
        vertices,
        indices,
        indexType: idx?.BYTES_PER_ELEMENT === 2 ? 'uint16' : 'uint32',
        group,
        sphere: geom.boundingSphere.clone().applyMatrix4(mesh.matrixWorld),
      }
      cache.set(a.position, item)
    }
    draws.push({ ...item, mesh })
  })
  performance.mark('city:buffers')
  draws.sort((a, b) => a.sphere.center.length() - a.sphere.radius - (b.sphere.center.length() - b.sphere.radius))
  const frustum = new T.Frustum()
  function draw(pass, vp, camera, shadow) {
    frustum.setFromProjectionMatrix(vp, T.WebGPUCoordinateSystem, true)
    let pipeline
    for (const item of draws) {
      const { mesh } = item
      if (
        !mesh.parent.visible ||
        !mesh.visible ||
        !camera.layers.test(mesh.layers) ||
        (shadow && !mesh.castShadow) ||
        !frustum.intersectsSphere(item.sphere)
      )
        continue
      const next = shadow ? programs.shadow : programs[item.kind]
      if (pipeline !== next) pass.setPipeline((pipeline = next))
      pass.setBindGroup(1, item.group)
      pass.setVertexBuffer(0, item.vertices)
      const range = mesh.geometry.drawRange
      if (item.indices) {
        pass.setIndexBuffer(item.indices, item.indexType)
        pass.drawIndexed(Math.min(range.count, mesh.geometry.index.count - range.start), 1, range.start)
      } else pass.draw(Math.min(range.count, mesh.geometry.attributes.position.count - range.start), 1, range.start)
    }
  }
  const parents = [...new Set(draws.map((d) => d.mesh.parent))]
  let depth, color, previous, picture, air, airGroup, timer, disposed
  let strength = 0
  const regroup = () =>
    (airGroup = bind(air.getBindGroupLayout(0), { buffer: frame }, picture.createView(), depth.createView()))
  function present(encoder) {
    const screen = context.getCurrentTexture()
    if (!strength) {
      encoder.copyTextureToTexture({ texture: picture }, { texture: screen }, [picture.width, picture.height])
    } else {
      const pass = encoder.beginRenderPass({
        colorAttachments: [{ view: screen.createView(), loadOp: 'clear', storeOp: 'store' }],
      })
      pass.setPipeline(air)
      pass.setBindGroup(0, airGroup)
      pass.draw(3)
      pass.end()
    }
    device.queue.submit([encoder.finish()])
    host?.onFrame?.()
  }
  // The demo viewer adds its air once the full scene is on screen, over a few
  // pictures so that nothing jumps. A stationary camera needs only that pass.
  function startAtmosphere(isLandscape) {
    function step() {
      strength = Math.min(1, strength + 0.25)
      if (isLandscape() && picture.width === canvas.width && picture.height === canvas.height) {
        globals[67] = strength
        device.queue.writeBuffer(frame, 67 * 4, globals, 67, 1)
        present(device.createCommandEncoder())
      }
      device.queue.onSubmittedWorkDone().then(() => {
        if (disposed) return
        if (strength < 1) timer = setTimeout(step, 120)
        else performance.mark('city:atmosphere')
      })
    }
    timer = setTimeout(() => {
      program.atmosphere().then(
        (pipeline) => {
          if (disposed) return
          air = pipeline
          regroup()
          step()
        },
        (error) => console.warn(error),
      )
    }, 200)
  }
  const projection = (camera) => {
    camera.coordinateSystem = T.WebGPUCoordinateSystem
    camera._reversedDepth = true
    camera.updateProjectionMatrix()
    return new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  }
  function render(camera, values) {
    const start = performance.now()
    for (const item of moving) {
      if (item.version === item.a.position.version) continue
      item.version = item.a.position.version
      item.data ??= new Float32Array(item.a.position.count * 12)
      interleave(item.a, item.data)
      device.queue.writeBuffer(item.vertices, 0, item.data)
      previous = undefined
    }
    const vp = projection(camera)
    const { width, height } = canvas
    if (!depth || depth.width !== width || depth.height !== height) {
      depth?.destroy()
      color?.destroy()
      const target = { size: [width, height], sampleCount: samples, usage: attachment }
      picture?.destroy()
      picture = device.createTexture({ size: target.size, format, usage: attachment | sampling | GPUTextureUsage.COPY_SRC })
      depth = device.createTexture({ ...target, format: 'depth32float', usage: attachment | sampling })
      if (samples > 1) color = device.createTexture({ ...target, format })
      if (air) regroup()
    }
    const encoder = device.createCommandEncoder()
    vp.toArray(globals)
    const basis = camera.matrixWorld.elements
    for (let i = 0; i < 3; i++) {
      const k = i === 2 ? -1 : 1 / camera.projectionMatrix.elements[5 * i]
      for (let j = 0; j < 3; j++) globals[48 + 4 * i + j] = basis[4 * i + j] * k
    }
    globals[59] = eye[1]
    globals.set(values, 60)
    globals[67] = strength
    globals[71] = camera.near
    globals[75] = camera.far
    globals.set([eye[0], eye[2], extent, cascades[1]?.camera.right ?? 0], 96)
    const key = [values[0], values[1], values[2], ...parents.map((parent) => parent.visible)].join()
    if (values[1] > 0.015 && globals[92] && key !== previous) {
      previous = key
      cascades.forEach(({ camera, buffer, group, map }, i) => {
        camera.position.set(values[0], values[1], values[2]).multiplyScalar(extent * 2.5)
        const targetY = cascades.length > 1 ? -15 : 0
        camera.position.y += targetY
        camera.lookAt(0, targetY, 0)
        camera.updateMatrixWorld()
        const light = projection(camera)
        light.toArray(globals, 16 + 16 * i)
        device.queue.writeBuffer(buffer, 0, globals, 16 + 16 * i, 16)
        const pass = encoder.beginRenderPass({
          colorAttachments: [],
          depthStencilAttachment: {
            view: map,
            depthClearValue: 0,
            depthLoadOp: 'clear',
            depthStoreOp: 'store',
          },
        })
        pass.setBindGroup(0, group)
        draw(pass, light, camera, true)
        pass.end()
      })
    }
    device.queue.writeBuffer(frame, 0, globals)
    const surface = picture.createView()
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: color?.createView() ?? surface,
          resolveTarget: color ? surface : undefined,
          clearValue: [0, 0, 0, embed ? 0 : 1],
          loadOp: 'clear',
          storeOp: color ? 'discard' : 'store',
        },
      ],
      depthStencilAttachment: {
        view: depth.createView(),
        depthClearValue: 0,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    })
    pass.setBindGroup(0, frameGroup)
    draw(pass, vp, camera, false)
    if (!embed) {
      pass.setPipeline(programs.sky)
      pass.draw(3)
    }
    pass.end()
    present(encoder)
    if (!stats.renders) performance.mark('city:submitted')
    stats.renders++
    return device.queue.onSubmittedWorkDone().then(() => {
      stats.gpu = stats.still = performance.now() - start
      stats.samples = samples
    })
  }
  function dispose() {
    disposed = true
    clearTimeout(timer)
    picture?.destroy()
    depth?.destroy()
    color?.destroy()
    for (const r of resources) r.destroy()
  }
  return { render, dispose, startAtmosphere }
}
