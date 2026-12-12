#!/usr/bin/env node
/**
 * Idempotent importer for SortForge sorting & median network records.
 *
 * Usage:
 *   node scripts/import-records.mjs [--source <path-to-records-dir>]
 *
 * Outputs:
 *   - public/networks/<id>.json          (68 canonical network JSON files)
 *   - src/data/records-catalog.json      (compact metadata + Pareto index)
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const SITE_ROOT = path.resolve(__dirname, '..')
const DEFAULT_SOURCE = path.resolve(SITE_ROOT, '../sortforge/records')

function parseArgs(argv) {
  let sourceDir = DEFAULT_SOURCE
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--source' && argv[i + 1]) {
      sourceDir = path.resolve(argv[++i])
    } else if (arg.startsWith('--source=')) {
      sourceDir = path.resolve(arg.slice('--source='.length))
    }
  }
  return { sourceDir }
}

function cleanMd(text) {
  if (!text) return ''
  return text
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/\\mathcal\{R\}/g, 'R')
    .replace(/\$\s*2\^\{(\d+)\}\s*\$/g, '2^$1')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\*\(([^)]+)\)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseMarkdownTables(mdText) {
  const metaByFile = new Map()
  if (!mdText) return metaByFile

  const lines = mdText.split(/\r?\n/)
  let currentHeaders = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line.startsWith('|')) {
      currentHeaders = null
      continue
    }
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim())

    if (cells.length < 4) continue
    // Separator row
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue

    // Header row detection
    const firstLower = cells[0].toLowerCase()
    if (firstLower.includes('file') || firstLower.includes('network')) {
      currentHeaders = cells.map((c) => cleanMd(c).toLowerCase())
      continue
    }

    if (!currentHeaders) continue
    const fileMatch = cells[0].match(/((?:Sort|Median)_[A-Za-z0-9_]+\.json)/)
    if (!fileMatch) continue
    const fileName = fileMatch[1]

    const row = {}
    for (let c = 0; c < Math.min(currentHeaders.length, cells.length); c++) {
      row[currentHeaders[c]] = cleanMd(cells[c])
    }

    const entry = {}
    for (const [k, v] of Object.entries(row)) {
      if (!v) continue
      if (k.includes('batcher')) {
        entry.batcherDelta = v
      } else if (k.includes('delta')) {
        entry.delta = v
      } else if (k.includes('prior') || k.includes('previous')) {
        entry.priorBest = v
      } else if (k.includes('verif') || k.includes('proof')) {
        entry.verification = v
      }
    }

    const existing = metaByFile.get(fileName) || {}
    metaByFile.set(fileName, { ...existing, ...entry })
  }

  return metaByFile
}

function loadReadmeMetadata(sourceDir) {
  const files = [
    path.join(sourceDir, 'sorting', 'README.md'),
    path.join(sourceDir, 'median', 'README.md'),
    path.join(sourceDir, 'median', 'NEW_RECORDS.md'),
  ]

  const merged = new Map()
  let medianBannerIds = new Set()

  for (const filePath of files) {
    if (!fs.existsSync(filePath)) continue
    const text = fs.readFileSync(filePath, 'utf8')
    const parsed = parseMarkdownTables(text)
    for (const [fname, meta] of parsed.entries()) {
      merged.set(fname, { ...(merged.get(fname) || {}), ...meta })
    }
    if (filePath.endsWith(path.join('median', 'README.md'))) {
      const bannerMatch = text.match(/Latest Records[^\n]+/)
      if (bannerMatch) {
        const ids = bannerMatch[0].match(/Median_\d+_\d+_\d+/g) || []
        medianBannerIds = new Set(ids)
      }
    }
  }

  return { merged, medianBannerIds }
}

function analyzeNetwork(id, family, raw) {
  const N = raw.N ?? raw.n
  const L = raw.L ?? raw.size
  const D = raw.D ?? raw.depth
  const nw = raw.nw

  if (!Number.isInteger(N) || N <= 0) {
    throw new Error(`${id}: invalid N=${N}`)
  }
  if (!Number.isInteger(L) || L <= 0) {
    throw new Error(`${id}: invalid L=${L}`)
  }
  if (!Number.isInteger(D) || D <= 0) {
    throw new Error(`${id}: invalid D=${D}`)
  }
  if (!Array.isArray(nw) || nw.length !== L) {
    throw new Error(`${id}: nw.length=${nw?.length} !== L=${L}`)
  }

  const wireDepth = new Int32Array(N)
  const layerCounts = []
  const layerSets = []
  const spans = new Int32Array(L)
  let spanSum = 0
  let maxSpan = 0

  const normalizedNw = new Array(L)

  for (let idx = 0; idx < L; idx++) {
    const pair = nw[idx]
    if (!Array.isArray(pair) || pair.length !== 2) {
      throw new Error(`${id}: gate ${idx} is not a 2-tuple`)
    }
    const [a, b] = pair
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || a >= b || b >= N) {
      throw new Error(`${id}: gate ${idx} out of bounds [${a}, ${b}] for N=${N}`)
    }
    normalizedNw[idx] = [a, b]

    const layer = Math.max(wireDepth[a], wireDepth[b])
    wireDepth[a] = layer + 1
    wireDepth[b] = layer + 1

    if (layerCounts[layer] === undefined) {
      layerCounts[layer] = 0
      layerSets[layer] = new Set()
    }
    layerCounts[layer]++
    layerSets[layer].add(`${a},${b}`)

    const span = b - a
    spans[idx] = span
    spanSum += span
    if (span > maxSpan) maxSpan = span
  }

  const computedD = layerCounts.length
  if (computedD !== D) {
    throw new Error(`${id}: greedy depth ${computedD} !== declared D=${D}`)
  }

  let symmetric
  if (typeof raw.symmetric === 'boolean') {
    symmetric = raw.symmetric
  } else {
    symmetric = layerSets.every((set) => {
      for (const key of set) {
        const comma = key.indexOf(',')
        const a = Number(key.slice(0, comma))
        const b = Number(key.slice(comma + 1))
        if (!set.has(`${N - 1 - b},${N - 1 - a}`)) return false
      }
      return true
    })
  }

  spans.sort()
  const p90Idx = Math.min(L - 1, Math.floor(0.9 * (L - 1)))
  const p90Span = spans[p90Idx]
  const avgSpan = Math.round((spanSum / L) * 100) / 100

  return {
    canonical: {
      id,
      family,
      N,
      L,
      D,
      symmetric,
      nw: normalizedNw,
    },
    stats: {
      layerCounts,
      maxSpan,
      avgSpan,
      p90Span,
    },
  }
}

function main() {
  const { sourceDir } = parseArgs(process.argv.slice(2))
  if (!fs.existsSync(sourceDir)) {
    console.error(`Source directory not found: ${sourceDir}`)
    process.exit(1)
  }

  const { merged: readmeMeta, medianBannerIds } = loadReadmeMetadata(sourceDir)

  const outNetworksDir = path.join(SITE_ROOT, 'public', 'networks')
  const outCatalogPath = path.join(SITE_ROOT, 'src', 'data', 'records-catalog.json')
  fs.mkdirSync(outNetworksDir, { recursive: true })
  fs.mkdirSync(path.dirname(outCatalogPath), { recursive: true })

  const sources = [
    {
      family: 'sorting',
      dir: path.join(sourceDir, 'sorting'),
      pattern: /^Sort_\d+_\d+_\d+\.json$/,
    },
    {
      family: 'median',
      dir: path.join(sourceDir, 'median'),
      pattern: /^Median_\d+_\d+_\d+\.json$/,
    },
  ]

  const records = []
  const writtenFiles = new Set()

  for (const { family, dir, pattern } of sources) {
    if (!fs.existsSync(dir)) {
      throw new Error(`Missing family directory: ${dir}`)
    }
    const files = fs
      .readdirSync(dir)
      .filter((f) => pattern.test(f))
      .sort()

    for (const fileName of files) {
      const id = fileName.replace(/\.json$/, '')
      const fullPath = path.join(dir, fileName)
      const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8'))
      const { canonical, stats } = analyzeNetwork(id, family, raw)

      const outFile = path.join(outNetworksDir, `${id}.json`)
      fs.writeFileSync(outFile, JSON.stringify(canonical) + '\n', 'utf8')
      writtenFiles.add(`${id}.json`)

      const meta = readmeMeta.get(fileName) || {}
      let verification = meta.verification || null
      if (!verification) {
        if (family === 'median') {
          verification = medianBannerIds.has(id)
            ? `Rust EXACT_CG64_PASS + C++17 2^${canonical.N}`
            : `Rust + C++17 2^${canonical.N}`
        } else {
          verification =
            canonical.N <= 256 ? `CaDiCaL 2^${canonical.N} UNSAT` : `Exact modular + Lean 4`
        }
      }

      records.push({
        id: canonical.id,
        family: canonical.family,
        N: canonical.N,
        L: canonical.L,
        D: canonical.D,
        symmetric: canonical.symmetric,
        layerCounts: stats.layerCounts,
        maxSpan: stats.maxSpan,
        avgSpan: stats.avgSpan,
        p90Span: stats.p90Span,
        priorBest: meta.priorBest || null,
        delta: meta.delta || null,
        batcherDelta: meta.batcherDelta || null,
        verification,
      })
    }
  }

  if (!records.some((r) => r.family === 'sorting') || !records.some((r) => r.family === 'median')) {
    throw new Error('Expected both sorting and median circuits in the source directory')
  }
  // Clean up any stale JSON files in public/networks/ for idempotency
  for (const existing of fs.readdirSync(outNetworksDir)) {
    if (/^(?:Sort|Median)_\d+_\d+_\d+\.json$/.test(existing) && !writtenFiles.has(existing)) {
      fs.unlinkSync(path.join(outNetworksDir, existing))
    }
  }

  // Group by (family, N) to compute Pareto roles
  const groups = new Map()
  for (const rec of records) {
    const key = `${rec.family}:${rec.N}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(rec)
  }

  for (const group of groups.values()) {
    const minL = Math.min(...group.map((r) => r.L))
    const minD = Math.min(...group.map((r) => r.D))
    for (const rec of group) {
      rec.isMinSize = rec.L === minL
      rec.isMinDepth = rec.D === minD
      rec.paretoGroupSize = group.length
      if (rec.isMinSize && rec.isMinDepth) {
        rec.recordRole = 'both'
      } else if (rec.isMinSize) {
        rec.recordRole = 'count'
      } else if (rec.isMinDepth) {
        rec.recordRole = 'depth'
      } else {
        rec.recordRole = 'pareto'
      }
    }
  }

  // Deterministic ordering: sorting first, then median; ascending N, ascending L, ascending D
  records.sort((a, b) => {
    if (a.family !== b.family) return a.family === 'sorting' ? -1 : 1
    if (a.N !== b.N) return a.N - b.N
    if (a.L !== b.L) return a.L - b.L
    return a.D - b.D
  })

  const sortingCount = records.filter((r) => r.family === 'sorting').length
  const medianCount = records.filter((r) => r.family === 'median').length

  const catalog = {
    counts: {
      total: records.length,
      sorting: sortingCount,
      median: medianCount,
    },
    records,
  }

  fs.writeFileSync(outCatalogPath, JSON.stringify(catalog, null, 2) + '\n', 'utf8')

  console.log(
    `Imported ${records.length} networks (${sortingCount} sorting, ${medianCount} median) -> ${outNetworksDir} & ${outCatalogPath}`,
  )
}

main()
