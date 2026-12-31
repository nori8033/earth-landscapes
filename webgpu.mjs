import { WebGPURenderer } from 'three/webgpu'

// Three.js r184 installs an automatic fallback even when a GPUDevice is
// supplied. Disable it before init so a failure propagates to the host.
export function createRenderer(options) {
  const renderer = new WebGPURenderer(options)
  renderer._getFallback = null
  return renderer
}

export async function initWebGPU(renderer) {
  try {
    await renderer.init()
  } catch (cause) {
    throw new Error('WebGPU を初期化できません。ブラウザのグラフィック設定を確認してください。', { cause })
  }
}
