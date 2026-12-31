import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { partition } from './plan.mjs'

test('Bake only missing sites, with at most eight balanced groups and no duplicate work', () => {
  const sites = Array.from({ length: 32 }, (_, i) => ({ id: 'L' + String(i + 1).padStart(6, '0') }))
  assert.deepEqual(partition([]), [])
  assert.deepEqual(partition(sites.slice(0, 1)), ['L000001'])
  const groups = partition(sites)
  assert.equal(groups.length, 8)
  assert.deepEqual(groups.flatMap(s => s.split(',')).sort(), sites.map(s => s.id))
  assert.deepEqual(partition([1, 2, 3].map(seconds => ({ id: 'L' + seconds, seconds })), 2), ['L3', 'L2,L1'])
})

test('Preflight, per-site bake, restore and fail-closed assembly on small real packs', t => {
  const root = mkdtempSync(join(tmpdir(), 'landscape-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const file of ['bake', 'ci/plan.mjs', 'pack.mjs', 'landscape-outline.mjs'])
    cpSync(file, join(root, file), { recursive: true })
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'junction')
  const write = (name, data) => writeFileSync(join(root, name), data)
  const sites = ['L000025', 'L000026'].map(id => ({ id, path: 'asset/landscape/' + id }))
  mkdirSync(join(root, 'asset/region'), { recursive: true })
  for (const { path } of sites) mkdirSync(join(root, path), { recursive: true })
  write('asset/catalog.json', JSON.stringify(sites))
  write('gpu-renderer.mjs', 'export function createLandscapeRenderer() {}')
  write('main.js', `
    import * as T from 'three'
    import { createLandscapeRenderer } from './gpu-renderer.mjs'
    const scene = new T.Scene()
    const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial())
    mesh.material.userData.recipe = ['surface', 'plain']
    mesh.castShadow = true
    mesh.position.z = -4
    scene.add(mesh)
    await globalThis.__pack({ site: process.env.BAKE_SITE, scene, extent: 100, manifest: () => ({}) })
  `)
  // Only the two test cubes use reduced precision.
  const run = (args, env = {}) => execFileSync(process.execPath, ['bake/view.mjs', ...args], {
    cwd: root, encoding: 'utf8', stdio: 'pipe',
    env: { PATH: process.env.PATH, BAKE_PIXELS: '64', BAKE_RECEIVERS: '16', BAKE_THREADS: '1', ...env },
  })
  assert.match(run(['--plan']), /0 reused, 2 to bake/)
  run([], { BAKE_SITES: sites[0].id, BAKE_STAGE: join(root, 'first') })
  const file = sites[0].path + '/view/landscape-outline.bin.gz'
  assert.ok(existsSync(join(root, 'first', file)))
  assert.match(run(['--plan'], { BAKE_STAGE: join(root, 'base') }), /1 reused, 1 to bake/)
  run([sites[1].id])
  write('gpu-renderer.mjs', 'throw Error("should not run in the bake")')
  const warm = run(['--plan'])
  assert.match(warm, /2 reused, 0 to bake/)
  assert.doesNotMatch(warm, /unchanged scene/)
  run(['--verify'])
  write(file, 'broken')
  assert.throws(() => run(['--verify']), /L000025/)
  const output = join(root, 'matrix')
  run(['--plan'], { GITHUB_OUTPUT: output })
  assert.match(readFileSync(output, 'utf8'), /groups=\["L000025"\]/)
  cpSync(join(root, 'base', file), join(root, file))
  run(['--verify'])
  assert.match(run(['--plan'], { BAKE_PIXELS: '128' }), /0 reused, 2 to bake/)
})
