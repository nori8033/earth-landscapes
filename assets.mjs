// Generated data is stored gzip-compressed, because static hosts leave unknown
// binary types uncompressed. pack.py stamps a version into the bundle.
const version = typeof __DATA_VERSION__ === 'undefined' ? '' : '?v=' + __DATA_VERSION__
export async function fetchData(path, signal) {
  const response = await fetch(path + '.gz' + version, { signal })
  if (!response.ok) throw Error(path + '.gz が見つかりません。npm run data と npm run build を実行してください')
  // Some development servers already decode the transfer.
  if (response.headers.get('content-encoding') === 'gzip') return response.arrayBuffer()
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
