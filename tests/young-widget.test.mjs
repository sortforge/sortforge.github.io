import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SIZE,
  HALF,
  QUARTER_CELLS,
  PRESETS,
  isValidYoung,
  adjustRow,
  randomYoung,
  analyzeYoung,
  buildStaircasePath,
} from '../src/lib/young-math.js'
import {
  GRID16,
  GRID8,
  QUARTERS,
  PLOT,
  plotX,
  plotY,
  buildCornerPlotGeometry,
  cellPosition,
  notchLayout,
  pointerToGridCell,
  grid16ToQuarter,
  quarterToGrid16,
  formatDelta,
  formatBadge,
  quarterAriaLabel,
  formatAnnouncement,
} from '../src/lib/young-plot.js'
import {
  resolveDragMode,
  applyDragStep,
  applyKeyboardAction,
  selectPreset,
} from '../src/lib/young-widget.js'

test('corner plot coordinate mappers and geometry match exact bounds and lattice', () => {
  assert.equal(PLOT.width, PLOT.right - PLOT.left)
  assert.equal(PLOT.height, PLOT.bottom - PLOT.top)
  assert.equal(plotX(0), PLOT.left)
  assert.equal(plotX(32), PLOT.right)
  assert.equal(plotY(0), PLOT.bottom)
  assert.equal(plotY(8), PLOT.top)

  const { parabolaD, forbiddenD, tightLattice } = buildCornerPlotGeometry()
  assert.ok(parabolaD.startsWith(`M ${plotX(0)},${plotY(1)}`))
  assert.ok(parabolaD.endsWith(`${plotX(28)},${plotY(8)}`))
  assert.ok(forbiddenD.startsWith(`M ${plotX(0)},${plotY(1)} L `))
  assert.ok(forbiddenD.endsWith(`L ${plotX(0)},${plotY(8)} Z`))

  assert.equal(tightLattice.length, 7)
  assert.deepEqual(
    tightLattice.map((p) => [p.d, p.x]),
    [
      [2, 1],
      [3, 3],
      [4, 6],
      [5, 10],
      [6, 15],
      [7, 21],
      [8, 28],
    ],
  )
  assert.equal(tightLattice[6].cx, plotX(28))
  assert.equal(tightLattice[6].cy, plotY(8))
})

test('grid cell positioning, pointer hit-testing, and 16x16 <-> 8x8 quarter mapping round-trip', () => {
  assert.deepEqual(cellPosition(0, 0, GRID16), { x: 22, y: 22 })
  assert.deepEqual(cellPosition(3, 5, GRID16), { x: 122, y: 82 })
  assert.deepEqual(cellPosition(2, 4, GRID8), { x: 82, y: 42 })

  // Pointer hit-testing on scaled SVG rects
  const rect16 = { left: 100, top: 50, width: 728, height: 704 } // 2x viewBox
  assert.deepEqual(pointerToGridCell(100 + 22 * 2 + 1, 50 + 22 * 2 + 1, rect16, GRID16), {
    r: 0,
    c: 0,
  })
  assert.deepEqual(
    pointerToGridCell(100 + (22 + 15 * 20 + 10) * 2, 50 + (22 + 15 * 20 + 10) * 2, rect16, GRID16),
    { r: 15, c: 15 },
  )
  assert.equal(pointerToGridCell(100 + 10, 50 + 10, rect16, GRID16), null)
  assert.equal(pointerToGridCell(100, 50, { left: 0, top: 0, width: 0, height: 100 }, GRID16), null)

  const rect8 = { left: 0, top: 0, width: 164, height: 164 }
  assert.deepEqual(pointerToGridCell(2 + 3 * 20 + 5, 2 + 6 * 20 + 5, rect8, GRID8), { r: 6, c: 3 })
  assert.equal(pointerToGridCell(163, 163, rect8, GRID8), null)

  // Full 256-cell bijection between 16x16 and four 8x8 parity quarters
  const byKey = Object.fromEntries(QUARTERS.map((q) => [q.key, q]))
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const mapped = grid16ToQuarter(r, c)
      const q = byKey[mapped.key]
      assert.ok(q)
      assert.ok(mapped.qi >= 0 && mapped.qi < HALF)
      assert.ok(mapped.qj >= 0 && mapped.qj < HALF)
      assert.deepEqual(quarterToGrid16(mapped.qi, mapped.qj, q.a, q.b), { r, c })
    }
  }
})

test('notch layout, formatting helpers, and preset labels stay consistent', () => {
  for (const p of Object.values(PRESETS)) {
    assert.ok(p.button, `missing button label for ${p.id}`)
  }

  const tight = analyzeYoung(PRESETS.tight8.lambda)
  assert.equal(tight.notches.length, 8)
  const firstNotch = notchLayout(tight.notches[0])
  assert.deepEqual(firstNotch, {
    x: 22 + 14 * 20 + 2,
    y: 22 + 0 * 20 + 2,
    size: 16,
    signX: 353,
    signY: 22 + 20 + 4,
    signText: '+',
    cls: 'is-pos',
  })

  const negNotch = notchLayout({ pair: 2, sign: -1, r: 5, c: 2 })
  assert.equal(negNotch.signText, '−')
  assert.equal(negNotch.cls, 'is-neg')
  assert.equal(negNotch.signY, 22 + 5 * 20 + 4)

  assert.equal(formatDelta(5), '+5')
  assert.equal(formatDelta(0), '0')
  assert.equal(formatDelta(-3), '-3')
  assert.equal(formatBadge(tight), 'TIGHT')
  assert.equal(formatBadge(analyzeYoung(PRESETS.balanced0.lambda)), 'SLACK 28')
  assert.equal(quarterAriaLabel(QUARTERS[0], 36), 'Quarter M₀₀ (0,0), 36 of 64 zeros')
  assert.ok(
    formatAnnouncement(tight).includes('Delta 8. Bound 28 less than or equal to 28, tight.'),
  )
})

test('widget controller pure helpers handle drag, keyboard, and preset actions', () => {
  const base = PRESETS.corner5.lambda.slice()

  // Drag mode & step
  assert.equal(resolveDragMode(base, 0, 0), 'one')
  assert.equal(resolveDragMode(base, 0, 10), 'zero')
  const painted = applyDragStep(base, 'zero', 0, 10)
  assert.equal(painted[0], 11)
  assert.ok(isValidYoung(painted))
  const cleared = applyDragStep(base, 'one', 0, 0)
  assert.equal(cleared[0], 0)
  assert.ok(isValidYoung(cleared))

  // Keyboard navigation & clamping
  let state = { lambda: base, curR: 0, curC: 0 }
  let res = applyKeyboardAction(state, 'ArrowUp')
  assert.equal(res.handled, true)
  assert.equal(res.changed, false)
  assert.equal(res.curR, 0)

  res = applyKeyboardAction({ lambda: base, curR: 15, curC: 15 }, 'ArrowDown')
  assert.equal(res.curR, 15)
  res = applyKeyboardAction({ lambda: base, curR: 1, curC: 2 }, 'ArrowRight')
  assert.equal(res.curC, 3)
  res = applyKeyboardAction({ lambda: base, curR: 1, curC: 2 }, 'ArrowLeft')
  assert.equal(res.curC, 1)

  // Keyboard edits: Space/Enter toggle, +/- adjustRow, unknown ignored
  res = applyKeyboardAction({ lambda: base, curR: 0, curC: 12 }, ' ')
  assert.equal(res.handled, true)
  assert.equal(res.changed, true)
  assert.equal(res.lambda[0], 13)

  res = applyKeyboardAction({ lambda: base, curR: 0, curC: 0 }, 'Enter')
  assert.equal(res.changed, true)
  assert.equal(res.lambda[0], 0)

  res = applyKeyboardAction({ lambda: base, curR: 2, curC: 0 }, '+')
  assert.equal(res.changed, true)
  assert.equal(res.lambda[2], base[2] + 1)

  res = applyKeyboardAction({ lambda: base, curR: 2, curC: 0 }, '-')
  assert.equal(res.changed, true)
  assert.equal(res.lambda[2], base[2] - 1)

  res = applyKeyboardAction(state, 'Escape')
  assert.equal(res.handled, false)
  assert.equal(res.changed, false)

  // Preset selection
  const p = selectPreset('skew')
  assert.equal(p.activePresetId, 'skew')
  assert.deepEqual(p.lambda, PRESETS.skew.lambda)
  assert.notEqual(p.lambda, PRESETS.skew.lambda)

  const r = selectPreset('random', () => 0.25)
  assert.equal(r.activePresetId, null)
  assert.ok(isValidYoung(r.lambda))

  assert.equal(selectPreset('nonexistent'), null)
})

test('young-math public helpers remain valid after cleanup', () => {
  assert.equal(QUARTER_CELLS, 64)
  const rand = randomYoung(() => 0.5)
  assert.ok(isValidYoung(rand))
  assert.deepEqual(adjustRow(PRESETS.tight8.lambda, 3, 0), PRESETS.tight8.lambda)
  assert.equal(adjustRow(PRESETS.tight8.lambda, 3, 1)[3], 13)
  assert.equal(adjustRow(PRESETS.tight8.lambda, 3, -1)[3], 11)
  assert.ok(buildStaircasePath(PRESETS.tight8.lambda, 20, 22, 22).startsWith('M 322 22'))
})
