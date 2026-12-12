// Sort_4_5_3. Independent comparisons share a layer.
export const pairs = [
  [0, 1],
  [2, 3],
  [0, 2],
  [1, 3],
  [1, 2],
]
export const bits = (n) => [...n.toString(2).padStart(4, '0')].map(Number)
export function run(input, disabled) {
  const values = input.slice()
  const stages = [values.slice()]
  pairs.forEach(([a, b], i) => {
    if (!disabled.has(i) && values[a] > values[b]) {
      ;[values[a], values[b]] = [values[b], values[a]]
    }
    stages.push(values.slice())
  })
  return stages
}
export const ordered = (values) => values.every((v, i) => !i || v >= values[i - 1])
export function failures(disabled) {
  return Array.from({ length: 16 }, (_, i) => bits(i)).filter(
    (row) => !ordered(run(row, disabled).at(-1)),
  )
}
