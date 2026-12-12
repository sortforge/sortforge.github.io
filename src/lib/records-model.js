/**
 * Pure network structure and simulation helpers for SortForge Records Explorer:
 * - Exact greedy parallel layer assignment
 * - Deterministic PRNG and test-vector simulation & verification (Sorting + Median)
 */

export function assignLayers(nw, N) {
  const wireDepth = new Int32Array(N)
  const wireDegrees = new Int32Array(N)
  const wirePartners = Array.from({ length: N }, () => [])
  const layers = []

  for (let i = 0; i < nw.length; i++) {
    const [a, b] = nw[i]
    const layerIdx = Math.max(wireDepth[a], wireDepth[b])
    wireDepth[a] = layerIdx + 1
    wireDepth[b] = layerIdx + 1
    wireDegrees[a]++
    wireDegrees[b]++

    if (!layers[layerIdx]) {
      layers[layerIdx] = {
        index: layerIdx,
        gates: [],
        minSpan: Infinity,
        maxSpan: 0,
        spanSum: 0,
      }
    }
    const layer = layers[layerIdx]
    const span = b - a
    layer.gates.push([a, b])
    if (span < layer.minSpan) layer.minSpan = span
    if (span > layer.maxSpan) layer.maxSpan = span
    layer.spanSum += span

    wirePartners[a].push({ layer: layerIdx, partner: b, other: b })
    wirePartners[b].push({ layer: layerIdx, partner: a, other: a })
  }

  for (let l = 0; l < layers.length; l++) {
    const layer = layers[l]
    layer.avgSpan = layer.gates.length
      ? Math.round((layer.spanSum / layer.gates.length) * 10) / 10
      : 0
  }

  return {
    layers,
    depth: layers.length,
    wireDegrees,
    wirePartners,
  }
}

function mulberry32(seed) {
  let t = seed >>> 0
  return function () {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function buildTestInput(N, mode, seed) {
  const input = new Int32Array(N)
  if (mode === 'reversed') {
    for (let i = 0; i < N; i++) input[i] = N - 1 - i
    return input
  }
  if (mode === 'step01') {
    const split = Math.floor(N / 2)
    for (let i = 0; i < N; i++) input[i] = i < split ? 1 : 0
    return input
  }
  if (mode === 'random') {
    const rng = mulberry32(seed)
    for (let i = 0; i < N; i++) input[i] = i
    for (let i = N - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      const tmp = input[i]
      input[i] = input[j]
      input[j] = tmp
    }
    return input
  }
  return null
}

function verifyOutput(out, sorted, N, family) {
  if (family === 'sorting') {
    let ok = true
    for (let i = 0; i < N - 1; i++) {
      if (out[i] > out[i + 1]) {
        ok = false
        break
      }
    }
    return {
      ok,
      label: ok ? 'Output sorted' : 'Sort check failed',
      medianIndices: [],
    }
  }

  if (N % 2 === 1) {
    const m = Math.floor(N / 2)
    const ok = out[m] === sorted[m]
    return {
      ok,
      label: ok
        ? `Median wire w${m} = ${out[m]}`
        : `Median wire w${m} = ${out[m]} (expected ${sorted[m]})`,
      medianIndices: [m],
    }
  }

  const lo = N / 2 - 1
  const hi = N / 2
  const a = Math.min(out[lo], out[hi])
  const b = Math.max(out[lo], out[hi])
  const ok = a === sorted[lo] && b === sorted[hi]
  return {
    ok,
    label: ok ? `Median wires w${lo}–w${hi} = {${a}, ${b}}` : `Median wires w${lo}–w${hi} mismatch`,
    medianIndices: [lo, hi],
  }
}

export function runTestVector(layers, N, mode, family, seed = 42) {
  if (!mode || mode === 'off') return null

  const input = buildTestInput(N, mode, seed)
  if (!input) return null

  const states = new Array(layers.length + 1)
  states[0] = input.slice()
  const cur = input.slice()

  for (let l = 0; l < layers.length; l++) {
    const gates = layers[l].gates
    for (let g = 0; g < gates.length; g++) {
      const a = gates[g][0]
      const b = gates[g][1]
      if (cur[a] > cur[b]) {
        const tmp = cur[a]
        cur[a] = cur[b]
        cur[b] = tmp
      }
    }
    states[l + 1] = cur.slice()
  }

  const out = states[layers.length]
  const sorted = input.slice().sort((x, y) => x - y)
  const { ok, label, medianIndices } = verifyOutput(out, sorted, N, family)

  return {
    mode,
    states,
    ok,
    label,
    medianIndices,
    isBinary: mode === 'step01',
    maxVal: mode === 'step01' ? 1 : Math.max(1, N - 1),
  }
}
