import { fetchData, locate } from './assets.mjs'

export const webGPURequired = 'WebGPU 対応ブラウザで HTTPS または localhost から開いてください。'

// Same choice for the early preview, the embedding host and the viewer.
export const usePackedGPU = (params) => !params.has('live') && !params.has('classic')

// `files` maps the paths of a release's files to URLs of their checked bytes.
export function loadLandscape({ path, heightMap, sprays = [] }, base = '', signal, files) {
  const at = (file, suffix) => (files ? locate(file, suffix, files) : base + locate(file, suffix))
  const get = async (file) => fetchData(file, signal, at(file + '.gz')).catch(() => null)
  const packs = [0, 1].map((i) => get(path + '/view/pack' + i + '.bin'))
  const heights = heightMap ? get(heightMap) : null
  const images = Promise.all(
    sprays.map(async (name) => {
      const response = await fetch(at('asset/tokyo/foliage/' + name.slice(6) + '.webp', ''), { signal })
      if (!response.ok) throw Error('Missing tree texture: ' + name)
      return [name, await createImageBitmap(await response.blob())]
    }),
  ).then(Object.fromEntries).catch(() => null)
  return { packs, heights, images }
}
