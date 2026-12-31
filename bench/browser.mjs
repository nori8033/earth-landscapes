// Headless Chromium with a software WebGPU adapter. Counts pipelines, draws and
// triangles by wrapping the WebGPU entry points, so any build can be measured.
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')

export async function launch() {
  return chromium.launch({
    executablePath: process.env.CHROMIUM,
    // ANGLE must use SwiftShader too, or the WebGPU device is lost at the first present.
    args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=swiftshader', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog'],
  })
}

export const instrument = () => {
  const stats = (window.gpuStats = { pipelines: 0, submits: [], current: null })
  const fresh = () => ({ draws: 0, triangles: 0 })
  stats.current = fresh()
  if (!navigator.gpu) return
  const wrap = (proto, name, fn) => {
    const original = proto[name]
    proto[name] = function (...args) {
      fn.apply(this, args)
      return original.apply(this, args)
    }
  }
  for (const proto of [GPURenderPassEncoder.prototype]) {
    wrap(proto, 'draw', (count, instances = 1) => ((stats.current.draws += 1), (stats.current.triangles += (count * instances) / 3)))
    wrap(proto, 'drawIndexed', (count, instances = 1) => ((stats.current.draws += 1), (stats.current.triangles += (count * instances) / 3)))
  }
  for (const name of ['createRenderPipeline', 'createRenderPipelineAsync']) wrap(GPUDevice.prototype, name, () => stats.pipelines++)
  wrap(GPUQueue.prototype, 'submit', () => {
    if (stats.current.draws) stats.submits.push(stats.current)
    stats.current = fresh()
  })
}
