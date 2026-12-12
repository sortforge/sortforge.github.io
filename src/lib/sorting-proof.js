import { pairs, run } from '../sorter.mjs'

export function permutations(list) {
  if (list.length < 2) return [list]
  return list.flatMap((v, i) =>
    permutations(list.filter((_, j) => j !== i)).map((rest) => [v, ...rest]),
  )
}
export function survivingOrders() {
  // After each move retain one representative per output. A later comparator
  // can create an order that was absent before it, so also move the bars.
  const inputs = permutations([1, 2, 3, 4])
  const runs = inputs.map((input) => run(input, new Set()))
  const frames = [inputs]
  for (let turn = 1; turn <= pairs.length; turn++) {
    const seen = new Set()
    frames.push(
      frames[turn - 1].map((prior, id) => {
        if (!prior) return null
        const out = runs[id][turn]
        const key = out.join('')
        if (seen.has(key)) return null
        seen.add(key)
        return out
      }),
    )
  }
  return frames
}
// The drawing evaluates the paper's rational Hermite spline in floating point.
// The independent certificate verifier uses exact rational arithmetic.
export function makePotential(rows) {
  const knots = rows.map((row) =>
    row.map((q) => {
      const [a, b] = q.split('/')
      return Number(a) / Number(b)
    }),
  )
  return function h(p) {
    const t = Math.min(p, 1 - p)
    const i = knots.findIndex(([x]) => x >= t)
    if (i === 0) return 0
    const [x0, y0, m0] = knots[i - 1],
      [x1, y1, m1] = knots[i]
    const w = x1 - x0,
      u = (t - x0) / w
    return (
      (1 - u) ** 2 * ((1 + 2 * u) * y0 + u * w * m0) + u * u * ((3 - 2 * u) * y1 + (u - 1) * w * m1)
    )
  }
}
