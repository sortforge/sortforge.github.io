import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assignLayers,
  runTestVector,
  readPalette,
  spanColor,
  computeNetworkLayout,
  hitTestCanvas,
} from '../src/lib/records-viz.js'
import {
  assignLayers as modelAssignLayers,
  runTestVector as modelRunTestVector,
} from '../src/lib/records-model.js'
import {
  efficiencyScore,
  filterAndSortRecords,
  formatVerification,
  recordLink,
  networkJsonHref,
  routeUrl,
  parseInitialParams,
  pickInitialRecord,
  pickFamilyRecord,
  formatVariantSummary,
  formatPurposeText,
  formatStatsText,
  formatValuesReadout,
  formatWiringReadout,
} from '../src/lib/records-query.js'

test('records-viz re-exports assignLayers and runTestVector from records-model', () => {
  assert.equal(assignLayers, modelAssignLayers)
  assert.equal(runTestVector, modelRunTestVector)
})

test('assignLayers computes parallel layers, spans, degrees, and wirePartners', () => {
  const nw = [
    [0, 1],
    [2, 3],
    [0, 2],
    [1, 3],
    [1, 2],
  ]
  const structure = assignLayers(nw, 4)
  assert.equal(structure.depth, 3)
  assert.deepEqual(
    structure.layers.map((l) => l.gates),
    [
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 2],
        [1, 3],
      ],
      [[1, 2]],
    ],
  )
  assert.equal(structure.layers[1].minSpan, 2)
  assert.equal(structure.layers[1].maxSpan, 2)
  assert.equal(structure.layers[1].avgSpan, 2)
  assert.deepEqual([...structure.wireDegrees], [2, 3, 3, 2])
  assert.deepEqual(structure.wirePartners[1], [
    { layer: 0, partner: 0, other: 0 },
    { layer: 1, partner: 3, other: 3 },
    { layer: 2, partner: 2, other: 2 },
  ])
})

test('runTestVector handles off/unknown modes, determinism, and sorting/median verification', () => {
  const sort4 = assignLayers(
    [
      [0, 1],
      [2, 3],
      [0, 2],
      [1, 3],
      [1, 2],
    ],
    4,
  ).layers

  assert.equal(runTestVector(sort4, 4, 'off', 'sorting'), null)
  assert.equal(runTestVector(sort4, 4, 'unknown', 'sorting'), null)

  const r1 = runTestVector(sort4, 4, 'random', 'sorting', 123)
  const r2 = runTestVector(sort4, 4, 'random', 'sorting', 123)
  assert.deepEqual([...r1.states[0]], [...r2.states[0]])
  assert.equal(r1.ok, true)
  assert.equal(r1.label, 'Output sorted')
  assert.equal(r1.isBinary, false)
  assert.equal(r1.maxVal, 3)

  const step01 = runTestVector(sort4, 4, 'step01', 'sorting')
  assert.equal(step01.ok, true)
  assert.equal(step01.isBinary, true)
  assert.equal(step01.maxVal, 1)

  // Broken network (empty) fails sorting and median checks
  const emptySort = runTestVector([], 4, 'reversed', 'sorting')
  assert.equal(emptySort.ok, false)
  assert.equal(emptySort.label, 'Sort check failed')

  // Odd median pass on reversed [2, 1, 0] -> middle wire w1 is already 1
  const oddMed = runTestVector([], 3, 'reversed', 'median')
  assert.equal(oddMed.ok, true)
  assert.deepEqual(oddMed.medianIndices, [1])
  assert.equal(oddMed.label, 'Median wire w1 = 1')

  // Even median accepts central pair in either order: [3, 2, 1, 0] has {2, 1} at w1..w2
  const evenMed = runTestVector([], 4, 'reversed', 'median')
  assert.equal(evenMed.ok, true)
  assert.deepEqual(evenMed.medianIndices, [1, 2])
  assert.equal(evenMed.label, 'Median wires w1–w2 = {1, 2}')
})

test('readPalette fallback and spanColor bucketing work without DOM', () => {
  const palette = readPalette(null)
  assert.equal(palette.paper, '#fffbf1')
  assert.equal(palette.ink, '#13162b')
  assert.equal(spanColor(1, 256, palette), palette.ink)
  assert.equal(spanColor(2, 256, palette), palette.ink)
  assert.equal(spanColor(8, 256, palette), palette.coral)
  assert.equal(spanColor(32, 256, palette), palette.orange)
  assert.equal(spanColor(128, 256, palette), palette.red)
  assert.equal(spanColor(256, 256, palette), '#c78c00')
})

test('computeNetworkLayout computes responsive geometry and clamps windows', () => {
  const model = {
    meta: { N: 64, family: 'sorting' },
    structure: { depth: 16 },
  }
  const layout = computeNetworkLayout(720, model, {})
  assert.equal(layout.cssWidth, 720)
  assert.equal(layout.padLeft, 44)
  assert.equal(layout.padRight, 14)
  assert.equal(layout.winStart, 0)
  assert.equal(layout.winEnd, 63)
  assert.equal(layout.winSize, 64)
  assert.equal(layout.plotW, 720 - 44 - 14)
  assert.equal(layout.colStep, layout.plotW / 16)

  const zoomed = computeNetworkLayout(
    380,
    { meta: { N: 64, family: 'median' }, structure: { depth: 10 } },
    {
      windowSize: 16,
      windowStart: 99,
      height: 280,
    },
  )
  assert.equal(zoomed.padLeft, 32)
  assert.equal(zoomed.padRight, 22)
  assert.equal(zoomed.cssHeight, 280)
  assert.equal(zoomed.winSize, 16)
  assert.equal(zoomed.winStart, 48)
  assert.equal(zoomed.winEnd, 63)
})

test('hitTestCanvas maps coordinates to layer/wire and handles boundaries', () => {
  assert.deepEqual(hitTestCanvas(0, 0, null, null), { layer: -1, wire: -1 })

  const layout = computeNetworkLayout(
    500,
    { meta: { N: 16, family: 'sorting' }, structure: { depth: 10 } },
    { height: 244 },
  )
  const fakeCanvas = { getBoundingClientRect: () => ({ left: 100, top: 50 }) }

  // Outside plot
  assert.deepEqual(hitTestCanvas(105, 55, fakeCanvas, layout), { layer: -1, wire: -1 })

  // First layer, wire 0
  const hit0 = hitTestCanvas(100 + layout.padLeft + 1, 50 + layout.padTop, fakeCanvas, layout)
  assert.deepEqual(hit0, { layer: 0, wire: 0 })

  // Last layer, last wire
  const hitEnd = hitTestCanvas(
    100 + layout.padLeft + layout.plotW,
    50 + layout.padTop + layout.plotH,
    fakeCanvas,
    layout,
  )
  assert.deepEqual(hitEnd, { layer: 9, wire: 15 })
})

test('records-query filtering, sorting, scoring, verification, and routing helpers', () => {
  const rows = [
    {
      id: 'Sort_16_60_10',
      family: 'sorting',
      N: 16,
      L: 60,
      D: 10,
      paretoGroupSize: 2,
      isMinSize: true,
      isMinDepth: false,
      maxSpan: 8,
      symmetric: true,
      verification: 'CaDiCaL 2^16 UNSAT (0.4s)',
    },
    {
      id: 'Sort_16_61_9',
      family: 'sorting',
      N: 16,
      L: 61,
      D: 9,
      paretoGroupSize: 2,
      isMinSize: false,
      isMinDepth: true,
      maxSpan: 8,
      symmetric: false,
      verification: 'Exact modular proof in Lean 4',
    },
    {
      id: 'Sort_256_3639_41',
      family: 'sorting',
      N: 256,
      L: 3639,
      D: 41,
      paretoGroupSize: 1,
      isMinSize: true,
      isMinDepth: true,
      maxSpan: 128,
      symmetric: true,
      verification: 'Derived by wire-fix from Sort_768',
    },
    {
      id: 'Med_29_154_14',
      family: 'median',
      N: 29,
      L: 154,
      D: 14,
      paretoGroupSize: 1,
      isMinSize: true,
      isMinDepth: true,
      maxSpan: 15,
      symmetric: false,
      verification: 'Exact C++ EXACT_CG64_PASS (1.2s)',
    },
  ]

  assert.equal(efficiencyScore(rows[0], 'work'), 60 / 16)
  assert.equal(efficiencyScore(rows[0], 'depth'), 10 / 4)
  assert.equal(efficiencyScore(rows[0], 'scale'), 60 / (16 * 4))

  const multiDesc = filterAndSortRecords(rows, {
    family: 'sorting',
    filter: 'multiple',
    sortKey: 'D',
    direction: -1,
  })
  assert.deepEqual(
    multiDesc.map((r) => r.id),
    ['Sort_16_60_10', 'Sort_16_61_9'],
  )

  const limited = filterAndSortRecords(rows, {
    family: 'sorting',
    maxSize: '100',
    maxDepth: '9',
  })
  assert.deepEqual(
    limited.map((r) => r.id),
    ['Sort_16_61_9'],
  )

  assert.equal(formatVerification(rows[0].verification), 'CaDiCaL')
  assert.equal(formatVerification(rows[1].verification), 'Modular proof, Lean 4')
  assert.equal(formatVerification(rows[2].verification), 'Wire fixing from Sort_768')
  assert.equal(formatVerification(rows[3].verification), 'Exact C++')

  assert.equal(recordLink(rows[0], false), '/records/?id=Sort_16_60_10')
  assert.equal(recordLink(rows[0], true), './index.html?id=Sort_16_60_10')
  assert.equal(networkJsonHref(rows[0], false), '/networks/Sort_16_60_10.json')
  assert.equal(networkJsonHref(rows[0], true), '../networks/Sort_16_60_10.json')

  assert.equal(routeUrl(rows[0], { open: true, offline: false }), '/records/?id=Sort_16_60_10')
  assert.equal(routeUrl(rows[0], { open: false, offline: false }), '/records/')
  assert.equal(routeUrl(rows[3], { open: false, offline: false }), '/records/?family=median')
  assert.equal(routeUrl(rows[0], { open: true, offline: true }), '#id=Sort_16_60_10')
  assert.equal(routeUrl(rows[3], { open: false, offline: true }), '#family=median')

  const offlineParams = parseInitialParams({ hash: '#id=Med_29_154_14', search: '' }, true)
  assert.equal(pickInitialRecord(rows, offlineParams).id, 'Med_29_154_14')
  const onlineFamilyParams = parseInitialParams({ hash: '', search: '?family=median' }, false)
  assert.equal(pickInitialRecord(rows, onlineFamilyParams).id, 'Med_29_154_14')
  const defaultParams = parseInitialParams({ hash: '', search: '' }, false)
  assert.equal(pickInitialRecord(rows, defaultParams).id, 'Sort_256_3639_41')

  assert.equal(pickFamilyRecord(rows, 'median', 16).id, 'Med_29_154_14')
  assert.equal(pickFamilyRecord(rows, 'sorting', 29).id, 'Sort_256_3639_41')

  assert.equal(
    formatVariantSummary([rows[0], rows[1]]),
    '2 constructions. Minimum size 60 at depth 10. Minimum depth 9 at size 61.',
  )
  assert.equal(
    formatPurposeText(rows[3]),
    'Median selection. Only the central output is constrained.',
  )
  assert.equal(formatPurposeText(rows[2]), 'One archived construction for 256 inputs.')
  assert.ok(formatStatsText(rows[0]).includes('Dual symmetry'))
  assert.ok(formatStatsText(rows[1]).includes('Asymmetric layout'))

  const mockModel = {
    structure: {
      layers: [
        {
          gates: [
            [0, 1],
            [2, 3],
          ],
        },
      ],
      wireDegrees: [2, 3],
    },
  }
  assert.equal(
    formatValuesReadout({
      rec: { N: 16, L: 60, D: 10, family: 'sorting' },
      step: 0,
      model: mockModel,
      trace: null,
      orderLabel: 'Shuffled',
    }),
    '16 inputs · Shuffled',
  )
  assert.equal(
    formatValuesReadout({
      rec: { N: 16, L: 60, D: 10, family: 'sorting' },
      step: 1,
      model: mockModel,
      trace: null,
      orderLabel: 'Shuffled',
    }),
    '2 comparators in layer 1.',
  )
  assert.equal(
    formatValuesReadout({
      rec: { N: 16, L: 60, D: 10, family: 'sorting' },
      step: 10,
      model: mockModel,
      trace: null,
      orderLabel: 'Shuffled',
    }),
    'In order. 60 comparisons.',
  )
  assert.equal(
    formatValuesReadout({
      rec: { N: 4, L: 5, D: 3, family: 'median' },
      step: 3,
      model: mockModel,
      trace: { medianIndices: [1, 2], states: { 3: [0, 2, 1, 3] } },
      orderLabel: 'Reversed',
    }),
    'Output middle values · 1 and 2',
  )
  assert.equal(formatWiringReadout({ wire: null, model: mockModel }), 'Wire indices start at zero.')
  assert.equal(
    formatWiringReadout({ wire: 1, model: mockModel }),
    'Wire 1 participates in 3 comparisons.',
  )
})
