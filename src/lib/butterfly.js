// Iterate on a uniform grid. Symmetry lets us evaluate only the lower half at each depth.
export function butterfly(n = 65536, depth = 80) {
  const variance = new Float64Array(n + 1)
  let a = new Float64Array(n + 1),
    b = a.slice()
  const out = [0]
  for (let i = 0; i <= n; i++) variance[i] = (i / n) * (1 - i / n)
  const read = (x) => {
    const i = Math.min(n - 1, Math.floor(x))
    return a[i] + (x - i) * (a[i + 1] - a[i])
  }
  for (let d = 0; d < depth; d++) {
    for (let i = 0; i <= n / 2; i++) {
      const delta = n * variance[i]
      b[i] = b[n - i] = variance[i] + (read(i - delta) + read(i + delta)) / 2
    }
    ;[a, b] = [b, a]
    out.push(a[n / 2])
  }
  return out
}
