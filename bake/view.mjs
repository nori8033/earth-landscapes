// Bake the view packs: node bake/view.mjs [site ids...]. Generates each site by
// running the viewer's own code under Node, then keeps what the eye can see.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { savedBake, siteKey } from './key.mjs'
import { partition } from '../ci/plan.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const catalog = JSON.parse(readFileSync(join(root, 'asset/catalog.json'), 'utf8'))
// BAKE_SITES=L000001,L000002 keeps a development build short.
const sites = process.argv.slice(2)
const plan = sites[0] === '--plan'
const verify = sites[0] === '--verify'
if (plan || verify) sites.shift()
if (!plan && !verify && !sites.length && process.env.BAKE_SITES) sites.push(...process.env.BAKE_SITES.split(','))
const chosen = catalog.filter((o) => o.id.startsWith('L') && (!sites.length || sites.includes(o.id)))

if (!chosen.length || (sites.length && chosen.length !== sites.length) || ((plan || verify) && sites.length))
  throw new Error('Invalid site selection: ' + sites.join(','))
const missing = []
const valid = []

// GPU-only entry points cannot contribute geometry. Keep them out of the
// Node bundle and the fast cache key; fail if a generator ever invokes one.
const bundle = join(root, 'bake/.bundle.mjs')
await build({
  entryPoints: [join(root, 'main.js')],
  bundle: true,
  plugins: [{
    name: 'omit-display-only',
    setup(build) {
      build.onLoad({ filter: /[/\\]gpu-(load|pipelines|renderer)\.mjs$/ }, () => ({
        contents: `function displayOnly() { throw Error("GPU call during bake") }
          export { displayOnly as prime, displayOnly as landscapeProgram,
            displayOnly as loadLandscape, displayOnly as usePackedGPU, displayOnly as createLandscapeRenderer }`,
      }))
    },
  }],
  platform: 'node',
  format: 'esm',
  outfile: bundle,
  define: { __PACK__: 'true' },
  banner: { js: "import { createRequire } from 'node:module';const require = createRequire(import.meta.url);" },
  logLevel: 'warning',
})
// A change in the packing algorithm itself must invalidate both cache levels.
const algorithm = createHash('sha256')
for (const name of readdirSync(join(root, 'bake')).sort())
  if (/^[a-z-]+\.mjs$/.test(name)) algorithm.update(name).update(readFileSync(join(root, 'bake', name)))
for (const name of ['pack.mjs', 'landscape-outline.mjs']) algorithm.update(readFileSync(join(root, name)))
algorithm.update(JSON.stringify([process.env.BAKE_PIXELS, process.env.BAKE_RECEIVERS]))
const version = algorithm.digest('hex')
const code = createHash('sha256').update(version).update(readFileSync(bundle))
for (const region of readdirSync(join(root, 'asset/region'), { withFileTypes: true })) {
  if (!region.isDirectory()) continue
  for (const name of readdirSync(join(root, 'asset/region', region.name)).sort())
    if (/\.(bin|json)$/.test(name))
      code.update(region.name + '/' + name).update(readFileSync(join(root, 'asset/region', region.name, name)))
}

for (const site of chosen) {
  const inputs = code.copy()
  if (site.region === 'R000001') {
    const parts = join(root, 'asset/tokyo/models')
    for (const file of readdirSync(parts).sort()) inputs.update(file).update(readFileSync(join(parts, file)))
  }
  const frame = site.region && JSON.parse(readFileSync(join(root, 'asset/region/index.json'), 'utf8'))[site.region].frame
  // Catalogue models of the site, and those which its layout or its list of
  // objects places.
  const path = join(root, site.path, 'layout.json')
  const layout = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
  const { objects, edits } = layout
  const read = (name) => JSON.parse(readFileSync(join(root, site.path, name), 'utf8'))
  const placed = new Set([
    ...[...(objects ? read(objects).items : []), ...(edits ? read(edits) : [])].map((item) => item.model),
    ...(Array.isArray(layout) ? layout.map((item) => item.asset) : []),
  ])
  for (const model of catalog.filter(
    (o) => placed.has(o.id) || (o.landscape && (o.landscape === frame || o.landscape === site.id)),
  ))
    inputs.update(model.id).update(readFileSync(join(root, model.path, 'model.glb')))
  const stamp = siteKey(inputs, join(root, site.path))
  const out = join(root, site.path, 'view')
  const cached = !process.env.BAKE_FORCE && savedBake(out, site.id)
  if (cached?.key === stamp) {
    valid.push(site)
    console.log('Reused', site.id, '(unchanged inputs)')
    continue
  }
  if (verify) throw new Error('Missing, stale or corrupt view: ' + site.id)
  if (plan && !cached) {
    missing.push(site)
    continue
  }
  console.log(site.id, site.name)
  const result = spawnSync(
    process.execPath,
    [
      '--max-old-space-size=8192',
      '--import',
      pathToFileURL(join(root, 'bake/stub.mjs')).href,
      '--import',
      pathToFileURL(join(root, 'bake/collect.mjs')).href,
      bundle,
    ],
    {
      cwd: root,
      stdio: 'inherit',
      env: {
        ...process.env,
        BAKE_PLAN: plan ? '1' : '',
        BAKE_SITE: site.id,
        BAKE_ROOT: root,
        BAKE_OUT: out,
        BAKE_KEY: stamp,
        BAKE_ALGORITHM: version,
      },
    },
  )
  if (result.status !== 0) process.exit(result.status ?? 1)
  if (savedBake(out, site.id)?.key === stamp) valid.push(site)
  else if (plan) missing.push({ id: site.id, seconds: cached.seconds })
  else throw new Error('No valid bake for ' + site.id)
}
rmSync(bundle)

if (plan) {
  const groups = partition(missing)
  const summary = `${valid.length} reused, ${missing.length} to bake in ${groups.length} jobs`
  console.log(summary, groups)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n')
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT,
    `groups=${JSON.stringify(groups)}\nreused=${valid.length}\n`)
}
// A shard supplies only its own files. A partial plan supplies only verified
// hits, so a failed or missing shard can never fall back to an obsolete file.
if (process.env.BAKE_STAGE && (!plan || missing.length)) {
  for (const site of valid) {
    const dir = join(site.path, 'view')
    const target = join(process.env.BAKE_STAGE, dir)
    mkdirSync(target, { recursive: true })
    for (const file of ['bake.json', 'pack0.bin.gz', 'pack1.bin.gz', 'landscape-outline.bin.gz'])
      copyFileSync(join(root, dir, file), join(target, file))
  }
}
