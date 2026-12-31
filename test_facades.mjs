import test from 'node:test'
import assert from 'node:assert/strict'
import { facadeGrid } from './facade-grid.mjs'

function wall(width, bottom, roof, top = roof) {
  const a = [0, 0, bottom],
    b = [width, 0, bottom],
    c = [width, 0, roof],
    d = [0, 0, roof]
  return [
    [...a, ...b, ...c, 0, top],
    [...a, ...c, ...d, 0, top],
  ].map((face) => face.map((v) => v * 8))
}

function grid(faces) {
  return facadeGrid(Int32Array.from(faces.flat()), [[faces.length, 1]])
}

test('Both triangles share full bays and storeys with clearances above and below', () => {
  const [a, b] = wall(27.25, 0, 39.375)
  const g = grid([b, a])
  assert.equal(g[2], 10)
  assert.ok(g[1] < 0 && g[4] > 10)
  assert.ok(Number.isInteger(g[3]) && g[3] > 1)
  assert.deepEqual(g.slice(0, 3), g.slice(9, 12))
  assert.deepEqual(g.slice(3, 6), g.slice(15, 18))
  assert.ok(grid([a]).every((v) => v === 0))
  assert.ok(grid(wall(8, 0, 2.6)).every((v) => v === 0))
})

test('A setback, a shaft and a large occupied upper floor are distinguished', () => {
  const [a, b] = wall(54, 0, 99, 149)
  const g = grid([a, ...wall(21, 99, 107, 149), ...wall(11, 107, 149), b])
  assert.equal(g[2], 26)
  assert.ok(g.slice(9, 45).every((v) => v === 0))
  assert.equal(g[47], 26)
  assert.ok(grid([...wall(60, 0, 30, 110), ...wall(36, 30, 110)])[20] > 0)
})

test('A split roof edge uses one continuous grid on both sides of a fan', () => {
  const [a, b] = wall(30, 0, 40)
  const middle = [12 * 8, 0, 40 * 8]
  const left = [...b.slice(0, 3), ...middle, ...b.slice(6)]
  const right = [...b.slice(0, 6), ...middle, ...b.slice(9)]
  const g = grid([right, a, left])
  assert.equal(g[2], 10)
  assert.equal(g[6], g[21])
  assert.ok(Math.abs((g[6] - g[9]) / (g[12] - g[9]) - 0.4) < 1e-6)
  assert.equal(g[7], g[22])
  assert.ok(grid([left, right]).every((v) => v === 0))
  assert.ok(
    grid(
      [right, a, left].map((face) =>
        face.map((v, k) => ([2, 5, 8].includes(k) ? v + 800 : k < 9 ? v / 3 : v)),
      ),
    ).every((v) => v === 0),
  )
})
