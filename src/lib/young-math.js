export const SIZE = 16
export const HALF = 8
export const QUARTER_CELLS = HALF * HALF // 64

export const PRESETS = {
  example: {
    id: 'example',
    button: 'Example',
    label: 'Rows 5, 4, 3',
    description: 'Twelve zeros split into groups of 5, 3, 2 and 2',
    lambda: [5, 4, 3, ...Array(SIZE - 3).fill(0)],
  },
  tight8: {
    id: 'tight8',
    button: 'Staircase',
    label: 'Tight Δ=8',
    description: 'Maximal staircase: |Δ|=8, 8·7/2 = 28 = min(d, 64−a)',
    lambda: [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
  },
  corner5: {
    id: 'corner5',
    button: 'Corner',
    label: 'Corner Δ=5',
    description: 'Top-left corner: d = 10 caps |Δ|=5 (5·4/2 = 10)',
    lambda: [9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0],
  },
  balanced0: {
    id: 'balanced0',
    button: 'Balanced',
    label: 'Balanced Δ=0',
    description: 'Even-block staircase: all four quarters match (Δ=0)',
    lambda: [14, 14, 12, 12, 10, 10, 8, 8, 6, 6, 4, 4, 2, 2, 0, 0],
  },
  skew: {
    id: 'skew',
    button: 'Column',
    label: 'Linear Skew',
    description: '1-wide column: a−b = 8 and d = 0 forces |Δ| ≤ 1',
    lambda: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
  },
}

/**
 * Validate that lambda is a valid 16×16 Young diagram row-length vector:
 * 16 >= lambda[0] >= lambda[1] >= ... >= lambda[15] >= 0.
 */
export function isValidYoung(lambda) {
  if (!Array.isArray(lambda) || lambda.length !== SIZE) return false
  for (let r = 0; r < SIZE; r++) {
    const v = lambda[r]
    if (!Number.isInteger(v) || v < 0 || v > SIZE) return false
    if (r > 0 && v > lambda[r - 1]) return false
  }
  return true
}

/**
 * Paint (r, c) and all cells (r', c') with r' <= r, c' <= c to 0 (filled),
 * preserving monotonicity 16 >= lambda[0] >= ... >= lambda[15] >= 0.
 */
export function paintZero(lambda, r, c) {
  const next = lambda.slice()
  const target = Math.min(SIZE, Math.max(0, c + 1))
  for (let i = 0; i <= r && i < SIZE; i++) {
    if (next[i] < target) next[i] = target
  }
  return next
}

/**
 * Clear (r, c) and all cells (r', c') with r' >= r, c' >= c to 1 (unfilled),
 * preserving monotonicity 16 >= lambda[0] >= ... >= lambda[15] >= 0.
 */
export function clearOne(lambda, r, c) {
  const next = lambda.slice()
  const target = Math.min(SIZE, Math.max(0, c))
  for (let i = Math.max(0, r); i < SIZE; i++) {
    if (next[i] > target) next[i] = target
  }
  return next
}

/**
 * Monotonically adjust row r by +1 or -1.
 */
export function adjustRow(lambda, r, delta) {
  if (r < 0 || r >= SIZE || delta === 0) return lambda.slice()
  if (delta > 0) {
    const nextLen = Math.min(SIZE, lambda[r] + 1)
    return nextLen > 0 ? paintZero(lambda, r, nextLen - 1) : lambda.slice()
  }
  return clearOne(lambda, r, Math.max(0, lambda[r] - 1))
}

/**
 * Generate a uniform random 16×16 Young diagram via a uniform random
 * 32-step lattice path (16 Up, 16 Right) from (16, 0) to (0, 16).
 */
export function randomYoung(rng = Math.random) {
  // 1 = Up, 0 = Right
  const steps = new Array(SIZE * 2).fill(0).fill(1, 0, SIZE)

  // Fisher-Yates shuffle
  for (let i = steps.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = steps[i]
    steps[i] = steps[j]
    steps[j] = tmp
  }

  const lambda = new Array(SIZE).fill(0)
  let row = SIZE
  let col = 0
  for (let i = 0; i < steps.length; i++) {
    if (steps[i] === 0) {
      col += 1
    } else {
      row -= 1
      lambda[row] = col
    }
  }
  return lambda
}

/**
 * Compute full parity quarter-split, linear skew bounds, row-pair notches,
 * and Van Voorhis's Quadratic Parity-Corner Inequality metrics.
 */
export function analyzeYoung(lambda) {
  const q00 = new Array(HALF)
  const q01 = new Array(HALF)
  const q10 = new Array(HALF)
  const q11 = new Array(HALF)

  let z00 = 0
  let z01 = 0
  let z10 = 0
  let z11 = 0

  const notches = []

  for (let i = 0; i < HALF; i++) {
    const evenLen = lambda[2 * i]
    const oddLen = lambda[2 * i + 1]

    const p = (evenLen + 1) >> 1
    const q = evenLen >> 1
    const u = (oddLen + 1) >> 1
    const v = oddLen >> 1

    q00[i] = p
    q01[i] = q
    q10[i] = u
    q11[i] = v

    z00 += p
    z01 += q
    z10 += u
    z11 += v

    const contrib = p + v - (q + u) // -1, 0, or +1
    if (contrib !== 0) {
      // +1: exposed even-row/even-col corner notch in M_00; -1: odd-row/even-col in M_10
      const isPos = contrib === 1
      notches.push({
        pair: i,
        sign: contrib,
        r: 2 * i + (isPos ? 0 : 1),
        c: (isPos ? evenLen : oddLen) - 1,
        quarter: isPos ? '00' : '10',
        qi: i,
        qj: (isPos ? p : u) - 1,
      })
    }
  }

  const total = z00 + z01 + z10 + z11
  const skews = {
    s00_01: z00 - z01,
    s00_10: z00 - z10,
    s01_11: z01 - z11,
    s10_11: z10 - z11,
  }

  const delta = z00 + z11 - (z01 + z10)
  const absDelta = Math.abs(delta)
  const lhs = absDelta <= 1 ? 0 : (absDelta * (absDelta - 1)) / 2
  const z00Comp = QUARTER_CELLS - z00
  const rhs = Math.min(z11, z00Comp)
  const slack = rhs - lhs
  const tight = absDelta >= 2 && lhs === rhs

  const linearValid = Object.values(skews).every((s) => s >= 0 && s <= HALF)
  const quadraticValid = lhs <= rhs && rhs <= 32

  return {
    lambda: lambda.slice(),
    quarters: {
      '00': { rows: q00, z: z00 },
      '01': { rows: q01, z: z01 },
      10: { rows: q10, z: z10 },
      11: { rows: q11, z: z11 },
    },
    z00,
    z01,
    z10,
    z11,
    z00Comp,
    total,
    skews,
    delta,
    absDelta,
    lhs,
    rhs,
    slack,
    tight,
    notches,
    linearValid,
    quadraticValid,
  }
}

/**
 * Build an SVG path string tracing the monotone staircase boundary of a
 * Young diagram with row-lengths `rows` inside a grid of `rows.length` rows
 * and `cellSize` px per cell, starting at `(ox, oy)`.
 */
export function buildStaircasePath(rows, cellSize, ox = 0, oy = 0) {
  const n = rows.length
  let d = `M ${ox + rows[0] * cellSize} ${oy}`
  for (let r = 0; r < n; r++) {
    const x = ox + rows[r] * cellSize
    const yNext = oy + (r + 1) * cellSize
    d += ` V ${yNext}`
    if (r + 1 < n) {
      const xNext = ox + rows[r + 1] * cellSize
      if (xNext !== x) d += ` H ${xNext}`
    } else if (rows[r] > 0) {
      d += ` H ${ox}`
    }
  }
  return d
}
