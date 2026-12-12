import { provenance, inspector } from './atlas.js'
import { assignLayers, runTestVector, renderNetworkCanvas, hitTestCanvas } from './records-viz.js'
import { renderFrontierChart, renderOverviewChart, drawValuesCanvas } from './records-charts.js'
import {
  formatCount,
  filterAndSortRecords,
  formatVerification,
  recordLink,
  networkJsonHref,
  routeUrl,
  parseInitialParams,
  pickInitialRecord,
  pickFamilyRecord,
  formatVariantSummary,
  formatPurposeText,
  formatStatsText,
  formatValuesReadout,
  formatWiringReadout,
} from './records-query.js'

export function initRecords(root) {
  if (!root) return

  const $ = (s) => root.querySelector(s)
  const all = (s) => [...root.querySelectorAll(s)]
  const rows = JSON.parse($('#records-data').textContent)
  const offline = location.protocol === 'file:'
  const local = JSON.parse(document.getElementById('local-networks')?.textContent || 'null')
  const params = parseInitialParams(location, offline)
  const current = pickInitialRecord(rows, params)

  const size = $('[data-size]')
  const order = $('[data-order]')
  const slider = $('[data-layer]')
  const play = $('[data-play]')
  const download = $('[data-download]')
  const bars = $('[data-values]')
  const wires = $('[data-wires]')
  const status = $('[data-status]')
  const zoom = $('[data-zoom]')
  const offset = $('[data-offset]')
  const view = $('[data-view]')
  const circuit = $('#circuit')

  let rec = current
  let model
  let trace
  let layout
  let wire = null
  let seed = 93
  let step = 0
  let timer
  let mode = 'values'
  let sortKey = 'N'
  let direction = 1
  let request = 0

  const family = () => rows.filter((r) => r.family === rec.family)

  function setViewerOpen(show) {
    circuit.hidden = !show
    view.setAttribute('aria-expanded', String(show))
    view.textContent = show ? 'Close viewer' : 'Circuit viewer'
  }

  function syncUrl() {
    const target = routeUrl(rec, { open: !circuit.hidden, offline })
    if (offline) location.replace(target)
    else history.replaceState(null, '', target)
  }

  function overview() {
    if (!$('.overview').open) return
    renderOverviewChart(
      $('[data-chart]'),
      $('[data-hint]'),
      family(),
      rec,
      $('[data-metric]').value,
      openRow,
    )
  }

  function showCircuit(show) {
    setViewerOpen(show)
    if (!show) stop()
    else draw()
    syncUrl()
    table()
  }

  function openRow(r) {
    setViewerOpen(true)
    select(r)
    root.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
    size.focus({ preventScroll: true })
  }

  function table() {
    const list = filterAndSortRecords(rows, {
      family: rec.family,
      filter: $('[data-filter]').value,
      maxSize: $('[data-max-size]').value,
      maxDepth: $('[data-max-depth]').value,
      sortKey,
      direction,
    })

    $('[data-heading]').textContent =
      rec.family === 'sorting' ? 'Sorting networks' : 'Median networks'
    $('[data-amount]').textContent = list.length + ' shown'

    all('[data-key]').forEach((b) => {
      const th = b.closest('th')
      if (b.dataset.key === sortKey) {
        th.setAttribute('aria-sort', direction === 1 ? 'ascending' : 'descending')
      } else {
        th.removeAttribute('aria-sort')
      }
    })

    $('tbody').replaceChildren(
      ...list.map((r) => {
        const tr = document.createElement('tr')
        if (!circuit.hidden && rec === r) tr.setAttribute('aria-current', 'true')

        const a = document.createElement('a')
        a.href = recordLink(r, offline)
        a.textContent = formatCount(r.N)
        a.setAttribute(
          'aria-label',
          'Open ' + r.N + ' inputs, ' + r.L + ' comparisons, ' + r.D + ' layers',
        )
        tr.insertCell().append(a)
        tr.insertCell().textContent = formatCount(r.L)
        tr.insertCell().textContent = r.D

        const extra = tr.insertCell()
        extra.className = 'extra'
        extra.textContent = formatVerification(r.verification)
        extra.title = r.verification

        const json = document.createElement('a')
        json.href = networkJsonHref(r, offline)
        json.download = r.id + '.json'
        json.textContent = 'JSON'
        json.setAttribute('aria-label', 'Download ' + r.id + '.json')
        json.onclick = (e) => e.stopPropagation()
        tr.insertCell().append(json)

        tr.onclick = (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return
          e.preventDefault()
          openRow(r)
        }
        return tr
      }),
    )
  }

  function controls() {
    const familyRows = family()
    const sizes = [...new Set(familyRows.map((r) => r.N))].sort((a, b) => a - b)
    const peers = familyRows.filter((r) => r.N === rec.N).sort((a, b) => a.L - b.L)

    size.replaceChildren(...sizes.map((n) => new Option(formatCount(n) + ' inputs', String(n))))
    size.value = String(rec.N)
    $('[data-prev]').disabled = rec.N === sizes[0]
    $('[data-next]').disabled = rec.N === sizes.at(-1)

    all('[data-family]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.family === rec.family)),
    )
    $('[data-count]').textContent = formatCount(rec.L)
    $('[data-depth]').textContent = rec.D
    $('[data-variants]').hidden = peers.length < 2
    $('[data-purpose]').hidden = peers.length >= 2

    if (peers.length > 1) {
      renderFrontierChart($('.frontier'), peers, rec, select)
      $('[data-cost]').textContent = formatVariantSummary(peers)
    } else {
      $('[data-purpose]').textContent = formatPurposeText(rec)
    }

    download.href = networkJsonHref(rec, offline)
    download.download = rec.id + '.json'
    provenance(root, rows, rec, openRow)

    $('[data-inspect]').onclick = () => {
      if (!model) return
      stop()
      const peer = rec === peers[0] ? (peers.at(-1) === rec ? null : peers.at(-1)) : peers[0]
      inspector(root, rec, peers, model, peer, order.value, seed, step)
    }

    $('[data-stats]').textContent = formatStatsText(rec)
    overview()
    slider.max = String(rec.D)
    for (const opt of zoom.options) opt.disabled = Number(opt.value) >= rec.N
    zoom.value = '0'
    offset.value = '0'
    table()
  }

  function draw() {
    if (!model || !trace || circuit.hidden) return
    slider.value = String(step)
    $('[data-progress]').textContent = 'Layer ' + step + ' / ' + rec.D
    $('[data-back]').disabled = step === 0
    $('[data-step]').disabled = step === rec.D

    if (mode === 'values') {
      drawValuesCanvas(bars, trace.states[step], rec, step === rec.D)
      $('[data-readout]').textContent = formatValuesReadout({
        rec,
        step,
        model,
        trace,
        orderLabel: order.selectedOptions[0].textContent,
      })
    } else {
      const windowSize = Number(zoom.value) || rec.N
      offset.max = rec.N - windowSize
      offset.hidden = windowSize === rec.N
      $('[data-clear]').hidden = wire == null
      layout = renderNetworkCanvas(wires, model, {
        colorMode: $('[data-color]').value,
        activeLayer: step - 1,
        showAllLayers: true,
        windowStart: +offset.value,
        windowSize,
        selectedWire: wire,
        trace,
      })
      $('[data-readout]').textContent = formatWiringReadout({ wire, model })
    }
  }

  function stop() {
    clearInterval(timer)
    timer = null
    play.querySelector('path').setAttribute('d', 'M6 3L21 12L6 21Z')
    play.setAttribute('aria-label', 'Play layers')
  }

  function jump(n) {
    stop()
    step = Math.max(0, Math.min(rec.D, n))
    draw()
  }

  function reset() {
    if (!model) return
    trace = runTestVector(model.structure.layers, rec.N, order.value, rec.family, seed)
    jump(0)
  }

  async function select(r, update = true) {
    if (!r) return
    const id = ++request
    stop()
    rec = r
    model = trace = null
    step = 0
    wire = null
    if (update) syncUrl()
    controls()
    status.hidden = false
    status.textContent = 'Loading network…'
    try {
      const data = local ? local[r.id] : await fetch(download.href).then((res) => res.json())
      if (id !== request) return
      model = { meta: r, data, structure: assignLayers(data.nw, r.N) }
      status.hidden = true
      reset()
    } catch (error) {
      if (id === request) {
        status.hidden = false
        status.textContent = 'Unable to load this network. Choose another design.'
      }
      console.error(error)
    }
  }

  view.onclick = () => showCircuit(circuit.hidden)
  $('.overview').ontoggle = overview
  $('[data-metric]').onchange = overview
  window.addEventListener('resize', overview)

  all('[data-family]').forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.family === rec.family) return
        $('[data-filter]').value = 'all'
        all('[data-max-size],[data-max-depth]').forEach((x) => (x.value = ''))
        select(pickFamilyRecord(rows, b.dataset.family, rec.N))
      }),
  )

  size.onchange = () => select(family().find((r) => r.N === Number(size.value)))
  $('[data-prev]').onclick = () => {
    size.selectedIndex--
    size.onchange()
  }
  $('[data-next]').onclick = () => {
    size.selectedIndex++
    size.onchange()
  }

  all('[data-mode]').forEach(
    (b) =>
      (b.onclick = () => {
        mode = b.dataset.mode
        all('[data-mode]').forEach((a) => a.setAttribute('aria-pressed', String(b === a)))
        wires.hidden = mode !== 'wiring'
        bars.hidden = !wires.hidden
        $('.wire-tools').hidden = wires.hidden
        draw()
      }),
  )

  play.onclick = () => {
    if (!model || timer) {
      stop()
      return
    }
    if (step === rec.D) jump(0)
    play.querySelector('path').setAttribute('d', 'M5 4H10V20H5Z M14 4H19V20H14Z')
    play.setAttribute('aria-label', 'Pause layers')
    timer = setInterval(
      () => {
        step++
        draw()
        if (step >= rec.D) stop()
      },
      Math.max(100, Math.min(270, 5400 / rec.D)),
    )
  }

  slider.oninput = () => jump(Number(slider.value))
  $('[data-step]').onclick = () => jump(step + 1)
  $('[data-back]').onclick = () => jump(step - 1)
  order.onchange = reset
  $('[data-mix]').onclick = () => {
    seed++
    order.value = 'random'
    reset()
  }
  $('[data-color]').onchange = draw
  zoom.onchange = () => {
    offset.value = '0'
    draw()
  }
  offset.oninput = draw

  wires.onclick = (e) => {
    const hit = hitTestCanvas(e.clientX, e.clientY, wires, layout)
    wire = hit.wire < 0 || wire === hit.wire ? null : hit.wire
    draw()
  }
  $('[data-clear]').onclick = () => {
    wire = null
    draw()
  }

  $('[data-link]').onclick = async (e) => {
    const btn = e.currentTarget
    const url = new URL(recordLink(rec, offline), location.href).href
    try {
      await navigator.clipboard.writeText(url)
      btn.textContent = 'Copied'
      setTimeout(() => (btn.textContent = 'Copy link'), 1400)
    } catch {
      window.prompt('Copy the link to this design', url)
    }
  }

  all('[data-max-size],[data-max-depth]').forEach((x) => (x.oninput = table))
  $('[data-filter]').onchange = table
  all('[data-key]').forEach(
    (b) =>
      (b.onclick = () => {
        direction = sortKey === b.dataset.key ? -direction : 1
        sortKey = b.dataset.key
        table()
      }),
  )

  new ResizeObserver(draw).observe($('.visual'))

  if (params.get('id') === current.id) {
    setViewerOpen(true)
  }
  select(current, false)
}
