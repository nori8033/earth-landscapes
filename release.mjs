// A published release of the landscape data (see docs/distribution.md): its
// manifest, and the files of one site, each checked against the manifest and
// kept in the browser's cache. Nothing of one release is mixed with another's.
const FORMAT = 1
const STORE = 'earth-landscapes'

const sha256 = async (bytes) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')

async function get(url, signal, options) {
  let response
  try {
    response = await fetch(url, { signal, ...options })
  } catch (error) {
    signal?.throwIfAborted()
    throw Error(`Could not fetch ${url}: ${error.message}`)
  }
  if (!response.ok) throw Error(`${url}: ${response.status}`)
  return response.arrayBuffer()
}

// The bytes at a URL whose content never changes: from the cache when what it
// holds passes `check`, else from the network.
async function kept(url, check, signal) {
  const store = await globalThis.caches?.open(STORE).catch(() => undefined)
  const held = await store?.match(url)
  if (held) {
    const bytes = await held.arrayBuffer()
    if (await check(bytes)) return bytes
    await store.delete(url)
  }
  const bytes = await get(url, signal, { credentials: 'omit' })
  if (!(await check(bytes))) throw Error(`Checksum mismatch: ${url}`)
  await store?.put(url, new Response(bytes)).catch(() => {})
  return bytes
}

// A release is named by its version and the start of its manifest's SHA-256.
export async function openRelease(dataBase, release, signal) {
  if (!release) throw Error('Give the release to read from dataBase')
  const base = new URL(dataBase.endsWith('/') ? dataBase : dataBase + '/', location.href)
  const bytes = await kept(
    new URL(`releases/${release}.json`, base).href,
    async (b) => release.endsWith('-' + (await sha256(b)).slice(0, 12)),
    signal,
  )
  const manifest = JSON.parse(new TextDecoder().decode(bytes))
  if (manifest.format !== FORMAT) throw Error(`Release ${release} has format ${manifest.format}; this code reads ${FORMAT}`)
  return { ...manifest, release, base }
}

// The code which runs must be the code the data was made with.
const checked = new Map()
export function checkCode(manifest, codeBase, signal) {
  const key = codeBase + ' ' + manifest.release
  let result = checked.get(key)
  if (!result) {
    result = Promise.all(
      manifest.code.map(async (name) => {
        // Revalidated, lest an older copy be checked in place of what is served.
        const bytes = await get(new URL(name, new URL(codeBase, location.href)).href, signal, { cache: 'no-cache' })
        if ((await sha256(bytes)) !== manifest.files[name].sha256)
          throw Error(`${name} at ${codeBase} is not of release ${manifest.release}`)
      }),
    )
    checked.set(key, result)
    result.catch(() => checked.delete(key))
  }
  return result
}

// Map(path → bytes) of one site, fetching only what the cache does not hold.
// Every file is checked before any is handed on.
export async function siteFiles(manifest, site, signal) {
  const entry = manifest.sites[site]
  if (!entry) throw Error(`Release ${manifest.release} has no landscape ${site}`)
  const files = entry.files.map((path) => {
    const file = manifest.files[path]
    if (!file) throw Error(`Release ${manifest.release} lists no ${path}`)
    return [path, file]
  })
  return new Map(
    await Promise.all(
      files.map(async ([path, file]) => {
        const check = async (b) => b.byteLength === file.size && (await sha256(b)) === file.sha256
        return [path, await kept(new URL(file.url, manifest.base).href, check, signal)]
      }),
    ),
  )
}
