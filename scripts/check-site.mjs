import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'

const output = 'dist'
const origin = new URL(process.env.SITE_URL || 'https://sortforge.github.io/').origin
const files = readdirSync(output, { recursive: true })
const pages = files.filter((path) => path.endsWith('.html'))
const read = (path) => readFileSync(join(output, path), 'utf8')
const findings = new Set()

const downloads = [
  'bench.c',
  'benchmarks.json',
  'kernel.txt',
  'merger.py',
  'results.csv',
  'run.py',
  'trace.json',
]
assert.deepEqual(
  readdirSync(join(output, 'experiment')).sort(),
  downloads,
  'Unexpected experiment files',
)

for (const path of files.filter((file) => /\.(html|txt|json|csv|js|py)$/.test(file))) {
  if (
    /(?:\/home\/[^/\s]+\/|\/Users\/[^/\s]+\/|^Model name:|^Hypervisor vendor:|^Linux-\d+\.\d+\.)/im.test(
      read(path),
    )
  ) {
    findings.add(path + ' contains host metadata')
  }
}

// Astro emits double-quoted attributes. Ignore markup inside scripts and examples.
for (const path of pages) {
  const html = read(path).replaceAll(/<script\b([^>]*)>[\s\S]*?<\/script>/gi, '<script$1></script>')
  const url = new URL(path.replace(/index\.html$/, ''), origin)
  if (!html.includes(`rel="canonical" href="${url.href}"`))
    findings.add(path + ' has no matching canonical')
  for (const [, value] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const target = new URL(value.replaceAll('&amp;', '&'), url)
    if (target.origin !== origin) continue
    const file =
      decodeURIComponent(target.pathname.slice(1)) +
      (target.pathname.endsWith('/') ? 'index.html' : '')
    if (!existsSync(join(output, file))) {
      findings.add(path + ' links to missing ' + value)
      continue
    }
    const hash = decodeURIComponent(target.hash.slice(1))
    if (hash && file.endsWith('.html') && !read(file).includes('id="' + hash + '"'))
      findings.add(path + ' links to missing anchor ' + value)
    const network = target.searchParams.get('id')
    if (
      file === 'records/index.html' &&
      network &&
      !files.includes('networks/' + network + '.json')
    )
      findings.add('Unknown network ' + network)
  }
}
assert(pages.includes('index.html'))
assert.deepEqual([...findings], [])
console.log('Verified internal links and canonical URLs on ' + pages.length + ' pages.')
