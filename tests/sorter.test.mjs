import test from 'node:test'
import assert from 'node:assert/strict'
import { pairs, bits, failures, run, ordered } from '../src/sorter.mjs'
test('the five-gate network sorts all binary inputs and removing any gate breaks it', () => {
  assert.deepEqual(failures(new Set()), [])
  assert.deepEqual(failures(new Set([4])), [
    [0, 1, 0, 1],
    [0, 1, 1, 0],
    [1, 0, 0, 1],
    [1, 0, 1, 0],
  ])
  pairs.forEach((_, i) => assert.ok(failures(new Set([i])).length))
})
test('all switch settings preserve every input bit and give the right count of mistakes', () => {
  for (let mask = 0; mask < 32; mask++) {
    const off = new Set(pairs.flatMap((_, i) => ((mask >> i) & 1 ? [i] : [])))
    const mistakes = failures(off)
    for (let i = 0; i < 16; i++) {
      const input = bits(i),
        row = run(input, off).at(-1)
      assert.deepEqual(row.toSorted(), input.toSorted())
      assert.equal(ordered(row), !mistakes.some((v) => v.join('') === input.join('')))
    }
  }
})
