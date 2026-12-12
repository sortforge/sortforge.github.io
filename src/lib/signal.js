// An optimal five-input sorter in execution order.
export const gates = [
  [0, 3],
  [1, 4],
  [0, 2],
  [1, 3],
  [0, 1],
  [2, 4],
  [1, 2],
  [3, 4],
  [2, 3],
]
export const initialOrder = [5, 3, 4, 1, 2]

export function routeFrames(values) {
  const frames = [values.slice()]
  for (const [a, b] of gates) {
    const row = frames.at(-1).slice()
    if (row[a] > row[b]) [row[a], row[b]] = [row[b], row[a]]
    frames.push(row)
  }
  return frames
}
