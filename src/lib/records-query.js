/**
 * Pure query, formatting, scoring, and route helpers for the Records catalog.
 */

export const formatCount = (n) => n.toLocaleString('en-US')

export function efficiencyScore(record, metric) {
  if (metric === 'work') return record.L / record.N
  if (metric === 'depth') return record.D / Math.log2(record.N)
  return record.L / (record.N * Math.log2(record.N))
}

export function filterAndSortRecords(
  rows,
  { family, filter = 'all', maxSize = Infinity, maxDepth = Infinity, sortKey = 'N', direction = 1 },
) {
  const sizeLimit = Number(maxSize) || Infinity
  const depthLimit = Number(maxDepth) || Infinity
  const filtered = rows
    .filter((r) => r.family === family)
    .filter((r) => r.L <= sizeLimit && r.D <= depthLimit)
    .filter((r) =>
      filter === 'all' ? true : filter === 'multiple' ? r.paretoGroupSize > 1 : Boolean(r[filter]),
    )

  filtered.sort((a, b) => direction * (a[sortKey] - b[sortKey]) || a.N - b.N || a.L - b.L)
  return filtered
}

export function formatVerification(verification) {
  if (verification.startsWith('Exact modular')) return 'Modular proof, Lean 4'
  if (verification.includes('wire-fix')) return 'Wire fixing from Sort_768'
  return verification.replace(/ 2\^\d+| UNSAT| \([\d.]+s\)| EXACT_CG64_PASS/g, '')
}

export function recordLink(record, offline) {
  return (offline ? './index.html' : '/records/') + '?id=' + record.id
}

export function networkJsonHref(record, offline) {
  return (offline ? '../' : '/') + 'networks/' + record.id + '.json'
}

export function routeUrl(record, { open, offline }) {
  if (offline) {
    return open ? '#id=' + record.id : '#family=' + record.family
  }
  if (open) return recordLink(record, false)
  return '/records/' + (record.family === 'median' ? '?family=median' : '')
}

export function parseInitialParams(locationLike, offline) {
  const raw =
    offline && /^#(id|family)=/.test(locationLike.hash || '')
      ? locationLike.hash.slice(1)
      : locationLike.search || ''
  return new URLSearchParams(raw)
}

export function pickInitialRecord(rows, params) {
  return (
    rows.find((r) => r.id === params.get('id')) ||
    (params.get('family') === 'median' && rows.find((r) => r.family === 'median')) ||
    rows.find((r) => r.id === 'Sort_256_3639_41') ||
    rows[0]
  )
}

export function pickFamilyRecord(rows, targetFamily, currentN) {
  const options = rows.filter((r) => r.family === targetFamily)
  const preferredN = targetFamily === 'sorting' ? 256 : 29
  return (
    options.find((r) => r.N === currentN) || options.find((r) => r.N === preferredN) || options[0]
  )
}

export function formatVariantSummary(peers) {
  const last = peers.at(-1)
  return (
    peers.length +
    ' constructions. Minimum size ' +
    formatCount(peers[0].L) +
    ' at depth ' +
    peers[0].D +
    '. Minimum depth ' +
    last.D +
    ' at size ' +
    formatCount(last.L) +
    '.'
  )
}

export function formatPurposeText(rec) {
  if (rec.family === 'median') {
    return (
      'Median selection. Only the central output' + (rec.N % 2 ? ' is' : 's are') + ' constrained.'
    )
  }
  return 'One archived construction for ' + rec.N + ' inputs.'
}

export function formatStatsText(rec) {
  return [
    rec.id,
    'Archive verification · ' + rec.verification,
    'Longest connection spans ' + rec.maxSpan + ' wires',
    rec.symmetric ? 'Dual symmetry' : 'Asymmetric layout',
  ].join('\n')
}

export function formatValuesReadout({ rec, step, model, trace, orderLabel }) {
  if (step === rec.D) {
    if (rec.family === 'sorting') {
      return 'In order. ' + formatCount(rec.L) + ' comparisons.'
    }
    const middle = trace.medianIndices.map((i) => trace.states[step][i]).sort((a, b) => a - b)
    return 'Output ' + (rec.N % 2 ? 'middle value' : 'middle values') + ' · ' + middle.join(' and ')
  }
  if (step === 0) {
    return formatCount(rec.N) + ' inputs · ' + orderLabel
  }
  const count = model.structure.layers[step - 1]?.gates.length || 0
  return count + ' comparators in layer ' + step + '.'
}

export function formatWiringReadout({ wire, model }) {
  if (wire === null) return 'Wire indices start at zero.'
  return 'Wire ' + wire + ' participates in ' + model.structure.wireDegrees[wire] + ' comparisons.'
}
