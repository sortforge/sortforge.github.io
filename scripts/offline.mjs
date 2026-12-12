// Make a file:// edition for local reading. The deployable dist/ stays unchanged.
import { buildSync } from 'esbuild'
import { cpSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, relative, join } from 'node:path'

const read = (f) => readFileSync(join('dist', f), 'utf8')
// file:// cannot resolve ES module imports. Bundle shared chunks into each
// entry so figures also run when the reader opens the archive directly.
const bundled = new Map()
function inline(src) {
  if (src.startsWith('_astro/page.')) return ''
  if (!bundled.has(src)) {
    const result = buildSync({
      entryPoints: [join('dist', src)],
      bundle: true,
      format: 'esm',
      write: false,
      minify: true,
    })
    bundled.set(src, result.outputFiles[0].text.replaceAll('</script>', '<\\/script>'))
  }
  return '<script type="module">' + bundled.get(src) + '</script>'
}
cpSync('dist', 'offline', { recursive: true })
const circuits = readdirSync('dist/networks').filter((f) => f.endsWith('.json'))
const dataset = Object.fromEntries(
  circuits.map((file) => [file.slice(0, -5), JSON.parse(read('networks/' + file))]),
)
for (const file of readdirSync('dist', { recursive: true }).filter((f) => f.endsWith('.html'))) {
  const prefix = relative(dirname(file), '.') || '.'
  let html = read(file)
    .replace(/<script type="module" src="\/(.*?)"><\/script>/g, (_, src) => inline(src))
    .replaceAll(
      /(href|src)="\/(?!\/)([^"?#]*)([^"]*)"/g,
      (_, key, path, suffix) =>
        key +
        '="' +
        prefix +
        '/' +
        path +
        (!path || path.endsWith('/') ? 'index.html' : '') +
        suffix +
        '"',
    )
  if (file === 'records/index.html') {
    const json = JSON.stringify(dataset).replaceAll('<', '\\u003c')
    html = html.replace(
      '</body>',
      '<script type="application/json" id="local-networks">' + json + '</script></body>',
    )
  }
  writeFileSync('offline/' + file, html)
}
for (const file of readdirSync('dist/_astro').filter((f) => f.endsWith('.css'))) {
  writeFileSync(
    'offline/_astro/' + file,
    read('_astro/' + file).replaceAll('url(/_astro/', 'url(./'),
  )
}
