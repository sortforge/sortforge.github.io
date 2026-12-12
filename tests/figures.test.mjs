import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { assignLayers, runTestVector } from '../src/lib/records-viz.js'
import { analyzeYoung, paintZero, clearOne, isValidYoung, PRESETS } from '../src/lib/young-math.js'

test('downloaded circuits match their record and produce valid outputs on sample inputs', () => {
  const catalog = JSON.parse(readFileSync('src/data/records-catalog.json'))
  assert.equal(catalog.records.length, catalog.counts.total)
  for (const record of catalog.records) {
    const { N, L, D, id, family, layerCounts } = record
    const { nw } = JSON.parse(readFileSync('public/networks/' + id + '.json'))
    assert.equal(nw.length, L, id)
    const { layers, depth } = assignLayers(nw, N)
    assert.equal(depth, D, id)
    assert.deepEqual(
      layers.map((l) => l.gates.length),
      layerCounts,
    )
    for (const mode of ['step01', 'reversed', 'random']) {
      assert.ok(runTestVector(layers, N, mode, family).ok, id + ' ' + mode)
    }
  }
})

test('all edits of each preset preserve a Young diagram and the corner bound', () => {
  for (const { lambda } of Object.values(PRESETS)) {
    for (let i = 0; i < 256; i++)
      for (const op of [paintZero, clearOne]) {
        const rows = op([...lambda], i >> 4, i % 16)
        assert.ok(isValidYoung(rows))
        const q = analyzeYoung(rows)
        assert.equal(
          q.z00 + q.z01 + q.z10 + q.z11,
          rows.reduce((a, b) => a + b, 0),
        )
        assert.ok(q.linearValid && q.quadraticValid)
      }
  }
})

import { makePotential, permutations, survivingOrders } from '../src/lib/sorting-proof.js'
import { run } from '../src/sorter.mjs'
test('every displayed four-card order is reachable on the indicated move', () => {
  const frames = survivingOrders()
  const histories = permutations([1, 2, 3, 4]).map((input) => run(input, new Set()))
  assert.deepEqual(
    frames.map((f) => f.filter(Boolean).length),
    [24, 12, 6, 4, 2, 1],
  )
  frames.forEach((frame, i) => {
    const possible = new Set(histories.map((h) => h[i].join('')))
    const shown = frame.filter(Boolean).map((r) => r.join(''))
    assert.deepEqual(shown, [...possible])
  })
})
test('scores on the plotted curve reproduce the paired-coin example', () => {
  const h = makePotential(JSON.parse(readFileSync('src/data/potential.json')))
  assert.equal(h(0.25), 1.00785647)
  assert.equal(h(0.375), 1.19959782)
  assert.equal(h(0.5), 1.24480334)
  assert.ok(2 * (1.270894 - h(0.375)) < 0.25 && 2 * (1.270894 - h(0.25)) > 0.5)
  for (let j = 0; j <= 1000; j++) {
    const p = j / 1000
    assert.ok(Math.abs(h(p) - h(1 - p)) < 1e-12)
    assert.ok(1.270894 + h(p) - h(p / 2) - h((1 + p) / 2) <= 0.5)
  }
})

test('the threshold demo preserves the inversion for exactly the cuts between 7 and 19', () => {
  const values = [19, 4, 23, 7],
    off = new Set([4])
  const output = run(values, off).at(-1)
  assert.deepEqual(output, [4, 19, 7, 23])
  for (let k = 0; k <= 25; k++) {
    const bit = (v) => Number(v >= k)
    const result = run(values.map(bit), off).at(-1)
    assert.deepEqual(result, output.map(bit))
    assert.equal(result[1] > result[2], k > 7 && k <= 19)
  }
})
