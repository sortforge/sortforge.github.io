import refs from '../data/references.json' with { type: 'json' }
import { assignLayers, runTestVector, renderNetworkCanvas } from './records-viz.js'

export function reference(r) {
  const pairs = refs[r.family][r.N]
  if (pairs) {
    const budgets = pairs.filter(([, d]) => d <= r.D).sort(([a], [b]) => a - b)
    if (budgets.length) return { L: budgets[0][0], D: budgets[0][1], name: 'Dobbelaere' }
  }
  if (r.family === 'sorting' && Number.isInteger(Math.log2(r.N))) {
    const n = r.N,
      k = Math.log2(n)
    return { L: (n * k * (k - 1)) / 4 + n - 1, D: (k * (k + 1)) / 2, name: 'Batcher' }
  }
  return null
}
export function tracePath(layers, states, index) {
  const path = [index]
  layers.forEach(({ gates }, l) => {
    for (const [a, b] of gates) {
      if ((a === index || b === index) && states[l][a] > states[l][b]) {
        index = index === a ? b : a
        break
      }
    }
    path.push(index)
  })
  return path
}
export function provenance(root, rows, rec, choose) {
  const $ = (s) => root.querySelector(s)
  const base =
    'https://github.com/sortforge/sortforge/blob/841aa0f14e02e451ed51df545cfa8139199b29a8/records/'
  const path = rec.family + '/' + rec.id + '.json'
  $('[data-source]').href = base + path
  $('[data-method]').onclick = (e) => {
    e.preventDefault()
    $('.context details').open = true
    $('#references').scrollIntoView()
    $('.context summary').focus({ preventScroll: true })
  }
  $('[data-evidence]').href = base + rec.family + '/README.md'
  $('[data-verify]').textContent =
    rec.family === 'median'
      ? 'g++ -O3 -std=c++17 scripts/verify_exact_median.cpp -o /tmp/verify_median\n/tmp/verify_median records/' +
        path
      : './scripts/build-cadical.sh\npython3 scripts/verify_sat.py sort records/' + path
  $('[data-kind]').textContent =
    rec.N > 256
      ? 'The archive uses a modular argument at this size. The command below attempts a separate full SAT check, which can be expensive.'
      : 'Run this from the SortForge checkout to check all binary inputs.'
  const ref = reference(rec)
  $('[data-prior]').textContent = ref
    ? ref.name +
      ' · ' +
      ref.L.toLocaleString('en-US') +
      ' comparisons in ' +
      ref.D +
      ' layers. ' +
      (rec.L === ref.L
        ? 'Same size.'
        : Math.abs(rec.L - ref.L) + ' ' + (rec.L < ref.L ? 'fewer' : 'more') + ' here.')
    : 'No matching external reference in this snapshot.'
  $('[data-history]').hidden = rec.family !== 'sorting'
  const list = rows
    .filter((r) => r.family === rec.family)
    .map((r) => [r, reference(r)])
    .filter(([, v]) => v)
  const limit = Math.max(0.0001, ...list.map(([r, v]) => Math.abs(r.L - v.L) / v.L))
  const chart = $('[data-refs]')
  chart.replaceChildren(
    ...list.map(([r, v]) => {
      const btn = document.createElement('button')
      const delta = r.L - v.L
      btn.dataset.sign = String(Math.sign(delta))
      btn.style.setProperty('--extent', (Math.abs(delta) / v.L / limit) * 47 + '%')
      btn.setAttribute('aria-current', String(r === rec))
      btn.innerHTML =
        '<span>' +
        r.N +
        ' / ' +
        r.D +
        '</span><i></i><span>' +
        v.L +
        ' / ' +
        r.L +
        '</span><b>' +
        (delta > 0 ? '+' : '') +
        delta +
        '</b>'
      btn.onclick = () => choose(r)
      return btn
    }),
  )
}
export function inspector(root, rec, peers, model, peer, order, seed, step) {
  const dialog = root.querySelector('dialog'),
    $ = (s) => dialog.querySelector(s)
  const select = $('[data-other]'),
    slider = $('[data-scrub]'),
    wire = $('[data-follow]')
  const charts = [...dialog.querySelectorAll('figure')]
  const caption = $('[data-trace]'),
    isolate = $('[data-only]')
  wire.max = rec.N - 1
  wire.value = String(Math.min(7, rec.N - 1))
  select.replaceChildren(
    new Option('Single circuit', ''),
    ...peers
      .filter((r) => r !== rec)
      .map((r) => new Option(r.L + ' comparisons · ' + r.D + ' layers', r.id)),
  )
  select.disabled = peers.length < 2
  select.value = peer?.id || ''
  let models = [],
    pending = 0
  function paint() {
    if (!models.length) return
    const layer = +slider.value
    $('[data-step-label]').textContent = 'Layer ' + layer + ' / ' + slider.max
    const start = Math.min(rec.N - 1, Math.max(0, Math.floor(+wire.value)))
    const locations = []
    models.forEach(({ circuit, trace }, index) => {
      const { meta, structure } = circuit
      const panel = charts[index],
        n = Math.min(meta.D, layer)
      const path = tracePath(structure.layers, trace.states, start)
      const w = path[n]
      panel.querySelector('figcaption').textContent =
        meta.L.toLocaleString('en-US') + ' comparisons · ' + n + ' / ' + meta.D + ' layers'
      locations.push('wire ' + w)
      const zoom = $('[data-magnify]').checked ? Math.min(32, meta.N) : meta.N
      renderNetworkCanvas(panel.querySelector('canvas'), circuit, {
        activeLayer: n - 1,
        colorMode: 'layer',
        trace,
        selectedWire: null,
        path,
        step: n,
        only: isolate.checked,
        windowSize: zoom,
        windowStart: Math.max(0, w - 16),
        height: Math.max(
          152,
          Math.min(
            820,
            (innerHeight - (innerWidth < 760 ? 350 : 280)) /
              (models.length === 2 && innerWidth < 760 ? 2 : 1),
          ),
        ),
      })
    })
    caption.textContent =
      'Input ' +
      start +
      ' carries ' +
      models[0].trace.states[0][start] +
      '. After ' +
      layer +
      ' layers it’s on ' +
      (new Set(locations).size === 1 && models.length === 2
        ? locations[0] + ' in both circuits'
        : locations.join(' and ')) +
      '.'
  }
  async function refresh() {
    const ticket = ++pending
    const other = peers.find((r) => r.id === select.value)
    let all = [model]
    if (other) {
      const embedded = document.getElementById('local-networks')
      try {
        const data = embedded
          ? JSON.parse(embedded.textContent)[other.id]
          : await fetch('/networks/' + other.id + '.json').then((r) => r.json())
        if (ticket !== pending || !dialog.open) return
        all.push({ meta: other, data, structure: assignLayers(data.nw, rec.N) })
      } catch {
        caption.textContent = 'Could not load this comparison.'
        return
      }
    }
    models = all.map((circuit) => ({
      circuit,
      trace: runTestVector(circuit.structure.layers, rec.N, order, rec.family, seed),
    }))
    charts[1].hidden = !other
    slider.max = Math.max(...models.map(({ circuit }) => circuit.meta.D))
    paint()
  }
  if (!dialog.open) dialog.showModal()
  document.body.style.overflow = 'hidden'
  slider.max = rec.D
  slider.value = step
  $('button').onclick = () => dialog.close()
  slider.oninput = wire.oninput = isolate.onchange = $('[data-magnify]').onchange = paint
  select.onchange = refresh
  $('[data-left]').onclick = () => {
    slider.stepDown()
    paint()
  }
  $('[data-right]').onclick = () => {
    slider.stepUp()
    paint()
  }
  const resize = () => {
    if (models.length) paint()
  }
  window.addEventListener('resize', resize)
  dialog.onclose = () => {
    pending++
    document.body.style.overflow = ''
    window.removeEventListener('resize', resize)
  }
  refresh()
}
