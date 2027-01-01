// Generated data is stored gzip-compressed, because static hosts leave unknown
// binary types uncompressed. pack.py stamps a version into the bundle.
const version = typeof __DATA_VERSION__ === 'undefined' ? '' : '?v=' + __DATA_VERSION__

// A host which fetched and checked a release's files itself hands them over as
// URLs; nothing else is then read.
let given
export const useFiles = (files) => (given = files)
export function locate(path, suffix = version, files = given) {
  if (!files) return path + suffix
  const url = files.get(path)
  if (!url) throw Error('Not part of this release: ' + path)
  return url
}

export async function fetchData(path, signal, url = locate(path + '.gz')) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw Error(path + '.gz が見つかりません。npm run data と npm run build を実行してください')
  // Some development servers already decode the transfer.
  if (response.headers.get('content-encoding') === 'gzip') return response.arrayBuffer()
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
