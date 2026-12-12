// The record interleaves four parity classes, with row parity in the low bit.
export const wire = (row, col) => 32 * (row >> 1) + 2 * col + (row & 1)
export function boardStates(nw, input) {
  const states = [input.slice()]
  let i = 0
  for (const end of [960, 1920, 2804, 3639]) {
    const next = states.at(-1).slice()
    for (; i < end; i++) {
      const [a, b] = nw[i]
      if (next[a] > next[b]) [next[a], next[b]] = [next[b], next[a]]
    }
    states.push(next)
  }
  return states
}
