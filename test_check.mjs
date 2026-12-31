import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check } from './check.mjs'
import { panes } from './asset/building/JP/13101/facade.mjs'

const items = [{ id: 'a', type: 'building', height: 10, footprint: [[35, 136], [35, 136.001], [35.001, 136]], m: 20 }]
const run = (edits) => check(items, edits, (name) => name === 'B000001')

test('Sound edits pass, and an edit without its object is only a warning', () => {
  const result = run([
    { op: 'set', id: 'a', color: 'ff0000', windows: false, note: 'red' },
    { op: 'add', id: 'user:1', type: 'tree', at: [35, 136], height: 8 },
    { op: 'replace', id: 'a', model: 'B000001' },
    { op: 'hide', id: 'gone' },
  ])
  assert.deepEqual(result.errors, [])
  assert.equal(result.warnings.length, 1)
})

test('Slips of the hand are named', () => {
  const found = (edits, pattern) => assert.match(run(edits).errors.join('\n'), pattern)
  found([{ op: 'set', id: 'a', hieght: 12 }], /知らない項目です: "hieght"/)
  found([{ op: 'set', id: 'a', height: '12' }], /number が必要です/)
  found([{ op: 'set', id: 'a', color: 'red' }], /形式が違います/)
  found([{ op: 'move', id: 'a' }], /"at" がありません/)
  found([{ op: 'delete', id: 'a' }], /組み合わせがありません/)
  found([{ op: 'add', id: 'b', type: 'tree' }], /"at" がありません/)
  found([{ op: 'add', id: 'a', type: 'tree', at: [35, 136] }], /repeated id "a"/)
  found([{ op: 'replace', id: 'a', model: 'none.glb' }], /モデル "none.glb" がありません/)
})

test('The schema offers the window patterns which exist', () => {
  const schema = JSON.parse(readFileSync('asset/schema/edits.schema.json', 'utf8'))
  assert.deepEqual(schema.$defs.windows.enum, [false, ...Object.keys(panes)])
})
