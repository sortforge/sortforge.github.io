import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PRESETS, analyzeYoung } from '../src/lib/young-math.js'
import { routeFrames } from '../src/lib/signal.js'
import { replay } from '../src/lib/kernel.js'
import { wire, boardStates } from '../src/lib/board.js'
import { butterfly } from '../src/lib/butterfly.js'
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const network = read('public/networks/Sort_256_3639_41.json').nw
const ops = read('public/experiment/trace.json')
const seq = Array.from({ length: 256 }, (_, i) => i)
const sorted = (xs) => xs.every((v, i) => !i || xs[i - 1] <= v)
const inputs = [
  seq,
  seq.slice().reverse(),
  seq.map((i) => i % 7),
  ...Array.from({ length: 12 }, (_, k) => seq.map((i) => (i * (i + 13) + k * 17 + i * k) % 239)),
]
test('the 256-board preserves order and the physical parity layout', () => {
  assert.equal(new Set(seq.map((i) => wire(i >> 4, i % 16))).size, 256)
  for (const input of inputs) {
    const [, columns, matrix, groups, final] = boardStates(network, input)
    for (let j = 0; j < 16; j++) {
      assert.ok(sorted(seq.slice(0, 16).map((i) => columns[wire(i, j)])))
      assert.ok(sorted(seq.slice(0, 16).map((i) => matrix[wire(j, i)])))
      assert.ok(sorted(seq.slice(0, 16).map((i) => matrix[wire(i, j)])))
    }
    for (let j = 0; j < 4; j++) assert.ok(sorted(groups.filter((v, i) => i % 4 === j)))
    assert.deepEqual(
      final,
      input.toSorted((a, b) => a - b),
    )
  }
})
test('trace executes 268 pairwise min/max operations and 128 moves', () => {
  assert.equal(ops.length, 396)
  assert.equal(ops.filter((o) => o[0] === 'minmax').length, 268)
  for (const x of inputs) {
    const frames = replay(x, ops)
    for (let j = 0; j < 16; j++) assert.ok(sorted(frames[60].filter((v, i) => i % 16 === j)))
    assert.deepEqual(
      frames[396],
      x.toSorted((a, b) => a - b),
    )
  }
})
test('independent collision count approaches the butterfly limit from below', () => {
  const values = butterfly()
  assert.equal(values[1], 0.25)
  assert.equal(values[2], 0.4375)
  assert.ok(sorted(values))
  assert.ok(Math.abs(values.at(-1) - 1.266435) < 0.00001)
})
test('the hero network sorts all 120 permutations', () => {
  function permute(values, rest) {
    if (rest.length) {
      for (const x of rest)
        permute(
          [...values, x],
          rest.filter((y) => y !== x),
        )
      return
    }
    assert.deepEqual(routeFrames(values).at(-1), [1, 2, 3, 4, 5])
  }
  permute([], [1, 2, 3, 4, 5])
})

test('the 256-input example sorts, but shaving one zero off the second list breaks the merger', () => {
  const { z00, z01, z10, z11 } = analyzeYoung(PRESETS.example.lambda)
  assert.deepEqual([z00, z01, z10, z11], [5, 3, 2, 2])
  function merge(a, b, c, d) {
    const counts = [a, c, b, d]
    const bits = seq.map((i) => Number(Math.floor(i / 4) >= counts[i % 4]))
    for (const [u, v] of network.slice(2804)) {
      if (bits[u] > bits[v]) [bits[u], bits[v]] = [bits[v], bits[u]]
    }
    return bits
  }
  assert.ok(sorted(merge(z00, z01, z10, z11)))
  const failed = merge(z00, z01 - 1, z10, z11)
  assert.deepEqual(
    seq.filter((i) => failed[i] > failed[i + 1]),
    [10],
  )
})

test('the lane example follows 53 through the comparison and shows the first shuffle', () => {
  const input = seq.map((i) => (i * 139 + 53) % 256)
  const frames = replay(input, ops)
  assert.deepEqual([input[0], input[208]], [53, 37])
  assert.deepEqual([frames[1][0], frames[1][208]], [37, 53])
  assert.deepEqual(frames[60].slice(0, 5), [5, 0, 11, 6, 1])
  assert.deepEqual(frames[60].slice(240, 242), [245, 240])
  assert.deepEqual(frames[61].slice(240, 242), [240, 245])
})
