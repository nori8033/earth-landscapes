// Runs bake kernels over shared memory on worker threads.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { rasterize } from './visibility.mjs'
import { cast } from './casters.mjs'
import { scan } from './landscape-outline.mjs'

const kernels = {
  rasterize,
  cast,
  landscapeOutline: (data, { first, last }) => scan(data.triangles, data.items, first, last, data.gap),
}

export const shared = (array) => {
  const copy = new array.constructor(new SharedArrayBuffer(array.byteLength))
  copy.set(array)
  return copy
}

// Each job goes to the next idle worker; results come back in job order.
export async function run(kind, data, jobs, threads = +process.env.BAKE_THREADS || availableParallelism()) {
  const results = new Array(jobs.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(threads, jobs.length) }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { kind, data } })
      return new Promise((resolve, reject) => {
        const feed = () => {
          if (next >= jobs.length) return worker.terminate().then(resolve)
          const i = next++
          worker.once('message', (result) => {
            results[i] = result
            feed()
          })
          worker.postMessage(jobs[i])
        }
        worker.on('error', reject)
        feed()
      })
    }),
  )
  return results
}

if (!isMainThread && workerData?.kind) {
  const { kind, data } = workerData
  parentPort.on('message', (job) => parentPort.postMessage(kernels[kind](data, job) ?? null))
}
