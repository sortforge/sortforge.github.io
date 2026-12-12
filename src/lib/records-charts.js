/**
 * SVG and Canvas chart renderers for the SortForge Records Explorer.
 */
import { efficiencyScore, formatCount } from './records-query.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
const VALUE_BAR_COLORS = ['#ee4131', '#ff633e', '#ff8137', '#ffa432', '#ffdb55']

export function svg(tag, attrs, label) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, value)
  }
  if (label != null) node.textContent = label
  return node
}

export function renderFrontierChart(container, group, rec, choose) {
  const points = group.toSorted((a, b) => a.D - b.D)
  const first = points[0]
  const last = points.at(-1)
  const chart = svg('svg', {
    viewBox: '0 0 360 172',
    role: 'group',
    'aria-label': 'Comparisons by number of layers. Choose a design.',
  })

  const x = (r) => 58 + (282 * (r.D - first.D)) / (last.D - first.D || 1)
  const y = (r) => 17 + (95 * (first.L - r.L)) / (first.L - last.L || 1)

  for (const p of [first, last]) {
    chart.append(
      svg('path', {
        d: 'M50 ' + y(p) + 'H348',
        stroke: 'var(--rule)',
        'stroke-dasharray': '3 4',
      }),
    )
    chart.append(
      svg('text', { x: 0, y: y(p) + 4, style: 'font:12px var(--mono)' }, formatCount(p.L)),
    )
  }

  chart.append(
    svg('polyline', {
      points: points.map((p) => x(p) + ',' + y(p)).join(' '),
      fill: 'none',
      stroke: 'var(--ink)',
      'stroke-width': 2,
    }),
  )

  for (const p of points) {
    const active = p === rec
    const node = svg('g', {
      transform: 'translate(' + x(p) + ' ' + y(p) + ')',
      role: 'button',
      tabindex: 0,
      'aria-pressed': active,
      'aria-label': p.D + ' layers, ' + p.L + ' comparisons',
    })
    node.append(svg('title', {}, formatCount(p.L) + ' comparisons in ' + p.D + ' layers'))
    const width = Math.min(44, 282 / (last.D - first.D || 1))
    node.append(svg('rect', { x: -width / 2, y: -y(p), width, height: 149, fill: 'transparent' }))
    node.append(
      svg('circle', {
        r: active ? 10 : 6,
        fill: active ? 'var(--red)' : 'var(--ink)',
        stroke: 'var(--paper)',
        'stroke-width': 2,
      }),
    )
    node.append(
      svg(
        'text',
        { y: 140 - y(p), style: 'font:500 13px var(--mono)', 'text-anchor': 'middle' },
        p.D,
      ),
    )
    node.onclick = () => choose(p)
    node.onkeydown = (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        choose(p)
        container.querySelector('[aria-pressed=true]')?.focus()
      }
    }
    chart.append(node)
  }

  chart.append(
    svg(
      'text',
      { x: 199, y: 164, 'text-anchor': 'middle', style: 'font:13px var(--sans)' },
      'Layers',
    ),
  )
  container.replaceChildren(chart)
}

export function renderOverviewChart(box, hint, list, rec, metric, onSelect) {
  const W = box.clientWidth || 720
  const H = W > 660 ? 300 : 235
  const svgPlot = svg('svg', {
    viewBox: '0 0 ' + W + ' ' + H,
    role: 'group',
    'aria-label': 'Network efficiency by input count',
  })

  const score = (r) => efficiencyScore(r, metric)
  const sizes = list.map((r) => r.N)
  const lo = Math.min(...sizes)
  const hi = Math.max(...sizes)
  const scores = list.map(score)
  const a = Math.min(...scores)
  const b = Math.max(...scores)
  const xSpan = Math.log(hi / lo) || 1
  const ySpan = b - a || 1
  const x = (n) => 54 + ((W - 80) * Math.log(n / lo)) / xSpan
  const y = (v) => H - 54 - ((H - 78) * (v - a)) / ySpan

  const label = (lx, ly, text, anchor = 'middle') =>
    svg(
      'text',
      { x: lx, y: ly, 'text-anchor': anchor, style: 'font:12px var(--mono);fill:var(--ink)' },
      text,
    )

  for (let i = 0; i < 5; i++) {
    const v = a + ((b - a) * i) / 4
    svgPlot.append(
      label(38, y(v) + 4, v.toFixed(2), 'end'),
      svg('path', { d: 'M48 ' + y(v) + 'H' + (W - 14), stroke: 'var(--rule)' }),
    )
  }

  let prev = -Infinity
  for (const n of [...new Set(sizes)].sort((v, w) => v - w)) {
    if (x(n) - prev < 49 || (n !== hi && x(hi) - x(n) < 52)) continue
    svgPlot.append(label(x(n), H - 25, n))
    prev = x(n)
  }
  svgPlot.append(label(W / 2, H - 3, 'Inputs · log scale'))

  hint.textContent = 'One point per circuit.'
  for (const r of list) {
    const value =
      formatCount(r.N) +
      ' inputs, ' +
      formatCount(r.L) +
      ' comparisons, ' +
      r.D +
      ' layers. Score ' +
      score(r).toFixed(3)
    const point = svg('circle', {
      cx: x(r.N),
      cy: y(score(r)),
      r: r === rec ? 8 : 5,
      fill: r === rec ? 'var(--ink)' : 'var(--red)',
      stroke: 'var(--paper)',
      'stroke-width': 1,
      role: 'button',
      'aria-label': value,
      tabindex: 0,
    })
    point.onpointerenter = point.onfocus = () => {
      hint.textContent = value
    }
    point.onclick = () => onSelect(r)
    point.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onSelect(r)
      }
    }
    svgPlot.append(point)
  }

  box.replaceChildren(svgPlot)
}

export function drawValuesCanvas(canvas, values, meta, mark) {
  const ratio = Math.max(1, Math.min(devicePixelRatio, 3))
  const w = Math.round(canvas.clientWidth * ratio)
  const h = Math.round(canvas.clientHeight * ratio)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }

  const c = canvas.getContext('2d')
  c.clearRect(0, 0, w, h)

  const pad = w * 0.035
  const dx = (w - pad * 2) / values.length
  const gap = dx > 3 ? Math.min(dx * 0.21, 3 * ratio) : 0
  const max = Math.max(1, ...values)

  for (let i = 0; i < values.length; i++) {
    const t = values[i] / max
    const height = h * (0.035 + 0.8 * t)
    const median = mark && meta.family === 'median' && Math.abs(i - (values.length - 1) / 2) < 1
    c.fillStyle = median ? '#fffbf1' : VALUE_BAR_COLORS[Math.min(4, Math.floor(t * 5))]
    c.fillRect(pad + i * dx, h * 0.92 - height, Math.max(1, dx - gap), height)
    if (median) {
      const x = pad + dx * (i + 0.5)
      c.fillRect(x - 2 * ratio, h * 0.05, 4 * ratio, h * 0.89)
    }
  }
}
