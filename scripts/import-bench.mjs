#!/usr/bin/env node
/**
 * Parse all 15 sorting benchmark tables from ttsort/bench/README.md
 * (6 sort-research-rs + 9 eBACS / SUPERCOP 2026) into src/data/bench-data.json.
 *
 * Deterministic, zero manual transcription, strict validation.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SOURCE_PATH = process.argv[2] || path.resolve(__dirname, '../../ttsort/bench/README.md')
const OUTPUT_PATH = path.resolve(__dirname, '../src/data/bench-data.json')

const ARCH_META = {
  'x86-64 AVX-512': {
    id: 'avx512',
    label: 'x86-64 AVX-512',
    shortLabel: 'AVX-512',
    unit: 'cyc/el',
    unitLong: 'cycles / element',
  },
  'x86-64 AVX2': {
    id: 'avx2',
    label: 'x86-64 AVX2',
    shortLabel: 'AVX2',
    unit: 'cyc/el',
    unitLong: 'cycles / element',
  },
  'ARM64 NEON': {
    id: 'neon',
    label: 'ARM64 NEON',
    shortLabel: 'ARM64 NEON',
    unit: 'ns/el',
    unitLong: 'ns / element',
  },
}

function parseRow(line) {
  const trimmed = line.trim()
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return null
  return trimmed
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim())
}

function isSeparatorRow(cells) {
  return cells.every((c) => /^:?-{3,}:?$/.test(c))
}

function parseMarkdown(md) {
  const lines = md.split(/\r?\n/)

  const rawSuites = {
    srr: new Map(),
    supercop: new Map(),
  }

  let currentSuite = null
  let currentArch = null
  let currentUnit = null
  let currentType = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    const h2 = line.match(/^##\s+(.+)$/)
    if (h2) {
      const title = h2[1].trim()
      if (title === 'eBACS / SUPERCOP 2026') {
        currentSuite = 'supercop'
      } else if (title === 'sort-research-rs') {
        currentSuite = 'srr'
      } else {
        currentSuite = null
      }
      currentArch = null
      currentUnit = null
      currentType = null
      continue
    }

    if (!currentSuite) continue

    const h3 = line.match(/^###\s+(.+?)\s+\(([^)]+)\)\s*$/)
    if (h3) {
      currentArch = h3[1].trim()
      currentUnit = h3[2].trim()
      currentType = null
      continue
    }

    const h4 = line.match(/^####\s+`([^`]+)`\s*$/)
    if (h4) {
      currentType = h4[1].trim()
      continue
    }

    // Start of a markdown table
    if (currentArch && currentType && line.trim().startsWith('|')) {
      const headers = parseRow(line)
      if (!headers || headers[0] !== 'N') {
        throw new Error(`Unexpected table header at line ${i + 1}: ${line}`)
      }
      const sepLine = lines[i + 1] ?? ''
      const sepCells = parseRow(sepLine)
      if (!sepCells || !isSeparatorRow(sepCells)) {
        throw new Error(`Missing table separator at line ${i + 2}`)
      }

      i += 2
      const rows = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = parseRow(lines[i])
        if (!cells || cells.length !== headers.length) {
          throw new Error(
            `Column count mismatch at line ${i + 1}: expected ${headers.length}, got ${cells?.length}`,
          )
        }
        rows.push(cells)
        i++
      }
      i-- // outer loop increments

      const archMeta = ARCH_META[currentArch]
      if (!archMeta) {
        throw new Error(`Unknown architecture heading: ${currentArch}`)
      }
      if (archMeta.unit !== currentUnit) {
        throw new Error(
          `Unit mismatch for ${currentArch}: expected ${archMeta.unit}, got ${currentUnit}`,
        )
      }

      const lengths = rows.map((r) => {
        const n = Number(r[0])
        if (!Number.isInteger(n) || n <= 0) {
          throw new Error(
            `Invalid N value "${r[0]}" in ${currentSuite}/${currentArch}/${currentType}`,
          )
        }
        return n
      })

      const series = []
      const ratios = []

      for (let col = 1; col < headers.length; col++) {
        const colName = headers[col]
        if (colName.startsWith('vs ')) {
          ratios.push({
            label: colName,
            raw: rows.map((r) => r[col]),
          })
        } else {
          const raw = rows.map((r) => r[col])
          const values = raw.map((cell, rowIdx) => {
            const num = Number(cell)
            if (!Number.isFinite(num)) {
              throw new Error(
                `Non-numeric value "${cell}" for ${colName} at N=${lengths[rowIdx]} in ${currentSuite}/${currentArch}/${currentType}`,
              )
            }
            return num
          })
          series.push({
            id: colName,
            label: colName,
            values,
            raw,
          })
        }
      }

      const typeId = currentType.replace(/^crypto_sort\//, '')
      const archMap = rawSuites[currentSuite]
      if (!archMap.has(archMeta.id)) {
        archMap.set(archMeta.id, {
          ...archMeta,
          types: [],
        })
      }
      archMap.get(archMeta.id).types.push({
        id: typeId,
        label: typeId,
        heading: currentType,
        lengths,
        series,
        ratios,
      })

      currentType = null
    }
  }

  const archOrder = ['avx512', 'avx2', 'neon']
  const buildArchs = (archMap) =>
    archOrder.map((id) => {
      const a = archMap.get(id)
      if (!a) throw new Error(`Missing architecture ${id}`)
      return a
    })

  return {
    source: 'https://github.com/sortforge/ttsort/tree/main/bench',
    methodology: 'Interleaved medians after warmup.',
    suites: [
      {
        id: 'srr',
        label: 'sort-research-rs',
        sublabel: 'random',
        note: 'Random inputs. Only ttsort uses a fixed schedule in this comparison.',
        archs: buildArchs(rawSuites.srr),
      },
      {
        id: 'supercop',
        label: 'SUPERCOP 2026',
        sublabel: 'crypto_sort · djbsort',
        note: 'eBACS / SUPERCOP 2026 constant-time crypto_sort harness (std::sort included on x86-64 for reference).',
        archs: buildArchs(rawSuites.supercop),
      },
    ],
  }
}

function validate(data) {
  let tableCount = 0
  const expectedCounts = { srr: { types: 2, rows: 8 }, supercop: { types: 3, rows: 11 } }

  for (const suite of data.suites) {
    const exp = expectedCounts[suite.id]
    if (!exp) throw new Error(`Unexpected suite ${suite.id}`)
    if (suite.archs.length !== 3) {
      throw new Error(`Suite ${suite.id} has ${suite.archs.length} archs, expected 3`)
    }
    for (const arch of suite.archs) {
      if (arch.id === 'neon' && arch.unit !== 'ns/el') {
        throw new Error(`ARM64 NEON must use ns/el, got ${arch.unit}`)
      }
      if (arch.id !== 'neon' && arch.unit !== 'cyc/el') {
        throw new Error(`${arch.id} must use cyc/el, got ${arch.unit}`)
      }
      if (arch.types.length !== exp.types) {
        throw new Error(
          `Suite ${suite.id}/${arch.id} has ${arch.types.length} types, expected ${exp.types}`,
        )
      }
      for (const t of arch.types) {
        tableCount++
        if (t.lengths.length !== exp.rows) {
          throw new Error(
            `${suite.id}/${arch.id}/${t.id} has ${t.lengths.length} rows, expected ${exp.rows}`,
          )
        }
        for (const s of t.series) {
          if (s.values.length !== exp.rows || s.values.some((v) => !Number.isFinite(v))) {
            throw new Error(`Invalid series ${s.id} in ${suite.id}/${arch.id}/${t.id}`)
          }
        }
      }
    }
  }

  if (tableCount !== 15) {
    throw new Error(`Expected 15 tables, parsed ${tableCount}`)
  }
  return tableCount
}

const markdown = fs.readFileSync(SOURCE_PATH, 'utf8')
const data = parseMarkdown(markdown)
const tableCount = validate(data)

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true })
fs.writeFileSync(OUTPUT_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8')

console.log(`Imported ${tableCount} benchmark tables -> ${OUTPUT_PATH}`)
for (const suite of data.suites) {
  for (const arch of suite.archs) {
    const summary = arch.types
      .map((t) => `${t.id}(${t.lengths.length} rows, ${t.series.length} series)`)
      .join(', ')
    console.log(`  [${suite.id}] ${arch.label} (${arch.unit}): ${summary}`)
  }
}
