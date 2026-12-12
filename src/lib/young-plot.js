import { SIZE, HALF } from './young-math.js'

export const GRID16 = Object.freeze({
  size: SIZE,
  cell: 20,
  origin: 22,
  viewWidth: 364,
  viewHeight: 352,
  notchInset: 2,
  notchSize: 16,
  notchSignX: 353,
  notchSignYOffset: 4,
})

export const GRID8 = Object.freeze({
  size: HALF,
  cell: 20,
  origin: 2,
  viewWidth: 164,
  viewHeight: 164,
})

export const QUARTERS = Object.freeze([
  Object.freeze({ key: '00', label: 'M₀₀', parity: '(0,0)', a: 0, b: 0 }),
  Object.freeze({ key: '01', label: 'M₀₁', parity: '(0,1)', a: 0, b: 1 }),
  Object.freeze({ key: '10', label: 'M₁₀', parity: '(1,0)', a: 1, b: 0 }),
  Object.freeze({ key: '11', label: 'M₁₁', parity: '(1,1)', a: 1, b: 1 }),
])

// Corner plot geometry: x = min(z11, 64 - z00) in [0, 32], y = |Δ| in [0, 8]
export const PLOT = Object.freeze({
  left: 34,
  right: 346,
  top: 14,
  bottom: 122,
  width: 312,
  height: 108,
  maxX: 32,
  maxY: 8,
})

export function plotX(x) {
  return +(PLOT.left + (x / PLOT.maxX) * PLOT.width).toFixed(2)
}

export function plotY(y) {
  return +(PLOT.bottom - (y / PLOT.maxY) * PLOT.height).toFixed(2)
}

export function buildCornerPlotGeometry() {
  const curvePts = []
  for (let step = 0; step <= 28; step++) {
    const yVal = 1 + step * 0.25
    const xVal = (yVal * (yVal - 1)) / 2
    curvePts.push(`${plotX(xVal)},${plotY(yVal)}`)
  }
  const parabolaD = `M ${curvePts.join(' L ')}`
  const forbiddenD = `M ${plotX(0)},${plotY(1)} L ${curvePts.join(' L ')} L ${plotX(0)},${plotY(8)} Z`
  const tightLattice = [2, 3, 4, 5, 6, 7, 8].map((d) => {
    const x = (d * (d - 1)) / 2
    return { d, x, cx: plotX(x), cy: plotY(d) }
  })
  return { parabolaD, forbiddenD, tightLattice }
}

export function cellPosition(r, c, grid) {
  return {
    x: grid.origin + c * grid.cell,
    y: grid.origin + r * grid.cell,
  }
}

export function notchLayout(notch) {
  const pos = cellPosition(notch.r, notch.c, GRID16)
  const isPos = notch.sign > 0
  return {
    x: pos.x + GRID16.notchInset,
    y: pos.y + GRID16.notchInset,
    size: GRID16.notchSize,
    signX: GRID16.notchSignX,
    signY: GRID16.origin + (notch.pair * 2 + 1) * GRID16.cell + GRID16.notchSignYOffset,
    signText: isPos ? '+' : '−',
    cls: isPos ? 'is-pos' : 'is-neg',
  }
}

export function pointerToGridCell(clientX, clientY, rect, grid) {
  if (!rect || !rect.width || !rect.height) return null
  const sx = ((clientX - rect.left) / rect.width) * grid.viewWidth
  const sy = ((clientY - rect.top) / rect.height) * grid.viewHeight
  const c = Math.floor((sx - grid.origin) / grid.cell)
  const r = Math.floor((sy - grid.origin) / grid.cell)
  if (r < 0 || r >= grid.size || c < 0 || c >= grid.size) return null
  return { r, c }
}

export function grid16ToQuarter(r, c) {
  return {
    key: `${r & 1}${c & 1}`,
    qi: r >> 1,
    qj: c >> 1,
  }
}

export function quarterToGrid16(qi, qj, a, b) {
  return {
    r: 2 * qi + a,
    c: 2 * qj + b,
  }
}

export function formatDelta(delta) {
  return delta > 0 ? `+${delta}` : String(delta)
}

export function formatBadge(analysis) {
  return analysis.tight ? 'TIGHT' : `SLACK ${analysis.slack}`
}

export function quarterAriaLabel(quarter, z) {
  return `Quarter ${quarter.label} ${quarter.parity}, ${z} of 64 zeros`
}

export function formatAnnouncement(analysis) {
  return (
    `Total zeros ${analysis.total} of 256. Quarters ${analysis.z00}, ${analysis.z01}, ${analysis.z10}, ${analysis.z11}. ` +
    `Delta ${analysis.delta}. Bound ${analysis.lhs} less than or equal to ${analysis.rhs}${analysis.tight ? ', tight' : ''}.`
  )
}
