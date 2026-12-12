export function replay(values, steps) {
  const frames = [values.slice()]
  for (const [kind, a, b, order] of steps) {
    const prev = frames.at(-1),
      next = prev.slice()
    const wire = (i) => (i < 16 ? a : b) * 16 + (i % 16)
    if (kind === 'minmax') {
      for (let j = 0; j < 16; j++) {
        const x = wire(j),
          y = wire(j + 16)
        if (prev[x] > prev[y]) [next[x], next[y]] = [prev[y], prev[x]]
      }
    } else order.forEach((v, i) => (next[wire(i)] = prev[wire(v)]))
    frames.push(next)
  }
  return frames
}
