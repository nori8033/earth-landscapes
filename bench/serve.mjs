// Minimal static server for the benchmarks. Serves one directory on a free port.
import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' }

// `headers` go with every answer, such as CORS for a second origin.
export function serve(root, headers = {}) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x')
    let path = join(root, normalize(decodeURIComponent(url.pathname)))
    try {
      if (statSync(path).isDirectory()) path = join(path, 'index.html')
      const size = statSync(path).size
      res.writeHead(200, { ...headers, 'content-type': types[extname(path)] || 'application/octet-stream', 'content-length': size })
      createReadStream(path).pipe(res)
    } catch {
      res.writeHead(404, headers)
      res.end()
    }
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}/`, close: () => (server.closeAllConnections(), server.close()) })))
}
