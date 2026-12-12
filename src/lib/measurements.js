const palette = [
  '#ed3e28',
  '#13162b',
  '#bd7021',
  '#486d65',
  '#82508b',
  '#8b4930',
  '#4867a6',
  '#7c7853',
]
const fmt = (n) => n.toLocaleString('en-US')
function mark(parent, name, attrs, content) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  if (content != null) el.textContent = content
  parent.append(el)
  return el
}
export function showBench(root) {
  const $ = (sel) => root.querySelector(sel)
  const [suite, arch, type] = root.querySelectorAll('select')
  const suites = JSON.parse($('script').textContent)
  const chart = $('svg'),
    key = $('.legend'),
    table = $('table'),
    toggle = $('[data-sf-table-toggle]'),
    log = $('[data-log]')
  let dataset,
    focus = 1024,
    axis = [],
    visible = new Set(),
    guide
  function inspect(i) {
    const { lengths, series } = dataset
    focus = lengths[i]
    guide.setAttribute('transform', 'translate(' + axis[i] + ' 0)')
    const values = [
      fmt(focus) + ' integers',
      ...series.flatMap((s, n) => (visible.has(n) ? [s.label + ' ' + s.raw[i]] : [])),
    ]
    $('output').replaceChildren(
      ...values.map((v) => {
        const el = document.createElement('span')
        el.textContent = v
        return el
      }),
    )
    Array.from(table.rows).forEach((row, n) => row.classList.toggle('selected', n === i + 1))
  }
  function plot() {
    const w = chart.clientWidth
    if (!w || !dataset) return
    const h = w < 550 ? 235 : 320
    const { lengths, series } = dataset
    const values = series.flatMap((s, i) => (visible.has(i) ? s.values : []))
    const low = log.checked ? Math.floor(Math.log2(Math.min(...values))) : 0
    const high = log.checked ? Math.ceil(Math.log2(Math.max(...values))) : Math.max(...values)
    const step = log.checked
      ? Math.max(1, Math.ceil((high - low) / 5))
      : [0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find(
          (v) => v * 5 >= high,
        ) || Math.ceil(high / 5)
    const top = Math.max(low + step, low + Math.ceil((high - low) / step) * step)
    const y = (v) => h - 42 - ((v - low) / (top - low)) * (h - 57)
    const yValue = (v) => y(log.checked ? Math.log2(v) : v)
    const ll = Math.log2(lengths[0]),
      rr = Math.log2(lengths.at(-1))
    axis = lengths.map((n) => 46 + ((w - 68) * (Math.log2(n) - ll)) / (rr - ll))
    chart.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
    chart.replaceChildren()
    const text = (x, y, t, align = 'middle') =>
      mark(chart, 'text', { x, y, fill: '#535466', 'font-size': 12, 'text-anchor': align }, t)
    for (let v = low; v <= top; v += step) {
      text(34, y(v) + 4, log.checked ? Number((2 ** v).toPrecision(3)) : v, 'end')
      mark(chart, 'path', { d: 'M42 ' + y(v) + 'H' + (w - 14), stroke: '#13162b30' })
    }
    let last = -100
    lengths.forEach((v, i) => {
      if (
        v === 761 ||
        (i !== lengths.length - 1 && (axis[i] - last < 36 || axis.at(-1) - axis[i] < 44))
      )
        return
      text(axis[i], h - 16, v >= 1024 ? v / 1024 + 'K' : v)
      last = axis[i]
    })
    guide = mark(chart, 'g', {})
    mark(guide, 'path', { d: 'M0 5V' + (h - 42), stroke: '#13162b70', 'stroke-dasharray': '3 3' })
    series.forEach((s, i) => {
      const active = visible.has(i)
      key.children[i].setAttribute('aria-pressed', String(active))
      if (!active) return
      const color = palette[i % palette.length]
      mark(chart, 'polyline', {
        points: s.values.map((v, j) => axis[j] + ',' + yValue(v)).join(' '),
        fill: 'none',
        stroke: color,
        'stroke-width': 2.5,
      })
      s.values.forEach((v, j) =>
        mark(chart, 'circle', {
          cx: axis[j],
          cy: yValue(v),
          r: 5,
          fill: color,
          stroke: '#fffbf1',
          'stroke-width': 1.5,
        }),
      )
    })
    inspect(Math.max(0, lengths.indexOf(focus)))
  }
  function choose(reset) {
    const a = suites[suite.selectedIndex].archs[arch.selectedIndex]
    if (reset) type.replaceChildren(...a.types.map((t) => new Option(t.label, t.id)))
    dataset = a.types[type.selectedIndex]
    const { series, lengths } = dataset
    const other = series.findIndex((s) => s.id === 'vqsort' || s.id.includes('djbsort'))
    visible = new Set([0, other > 0 ? other : 1])
    $('[data-sf-unit]').textContent = (a.id === 'neon' ? 'Nanoseconds' : 'Cycles') + ' per integer'
    key.replaceChildren(
      ...series.map((s, i) => {
        const btn = document.createElement('button')
        btn.style.setProperty('--c', palette[i % palette.length])
        btn.textContent = s.label
        btn.onclick = () => {
          if (visible.has(i)) {
            if (visible.size > 1) visible.delete(i)
          } else visible.add(i)
          plot()
        }
        return btn
      }),
    )
    table.replaceChildren()
    function row(cells) {
      const tr = table.insertRow()
      cells.forEach((v, i) => {
        const el = document.createElement(!i || tr.rowIndex === 0 ? 'th' : 'td')
        el.textContent = v
        tr.append(el)
      })
    }
    row(['Length', ...series.map((s) => s.label)])
    lengths.forEach((n, j) => row([fmt(n), ...series.map((s) => s.raw[j])]))
    plot()
  }
  suite.onchange = arch.onchange = () => choose(true)
  type.onchange = () => choose(false)
  toggle.onclick = () => {
    const pane = $('[data-sf-table]')
    pane.hidden = !pane.hidden
    toggle.setAttribute('aria-expanded', String(!pane.hidden))
    toggle.textContent = pane.hidden ? 'All results' : 'Hide table'
  }
  log.onchange = plot
  chart.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    inspect(
      Math.max(
        0,
        Math.min(
          axis.length - 1,
          dataset.lengths.indexOf(focus) + (e.key === 'ArrowRight' ? 1 : -1),
        ),
      ),
    )
  }
  chart.onpointerdown = chart.onpointermove = (e) => {
    const x = e.clientX - chart.getBoundingClientRect().left
    inspect(axis.reduce((k, v, i) => (Math.abs(x - v) < Math.abs(x - axis[k]) ? i : k), 0))
  }
  choose(true)
  new ResizeObserver(plot).observe(chart)
}
