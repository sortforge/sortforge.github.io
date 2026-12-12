import {
  SIZE,
  HALF,
  PRESETS,
  paintZero,
  clearOne,
  adjustRow,
  randomYoung,
  analyzeYoung,
  buildStaircasePath,
} from './young-math.js'
import {
  GRID16,
  GRID8,
  QUARTERS,
  plotX,
  plotY,
  cellPosition,
  notchLayout,
  pointerToGridCell,
  grid16ToQuarter,
  quarterToGrid16,
  formatDelta,
  formatBadge,
  quarterAriaLabel,
  formatAnnouncement,
} from './young-plot.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
const mountedRoots = new WeakSet()

export function resolveDragMode(lambda, r, c) {
  return c < lambda[r] ? 'one' : 'zero'
}

export function applyDragStep(lambda, dragMode, r, c) {
  return dragMode === 'zero' ? paintZero(lambda, r, c) : clearOne(lambda, r, c)
}

export function applyKeyboardAction(state, key) {
  let { lambda, curR, curC } = state
  let handled = true
  let changed = false

  if (key === 'ArrowUp') curR = Math.max(0, curR - 1)
  else if (key === 'ArrowDown') curR = Math.min(SIZE - 1, curR + 1)
  else if (key === 'ArrowLeft') curC = Math.max(0, curC - 1)
  else if (key === 'ArrowRight') curC = Math.min(SIZE - 1, curC + 1)
  else if (key === ' ' || key === 'Enter') {
    lambda = curC < lambda[curR] ? clearOne(lambda, curR, curC) : paintZero(lambda, curR, curC)
    changed = true
  } else if (key === '+' || key === '=') {
    lambda = adjustRow(lambda, curR, 1)
    changed = true
  } else if (key === '-' || key === '_') {
    lambda = adjustRow(lambda, curR, -1)
    changed = true
  } else {
    handled = false
  }

  return { handled, changed, lambda, curR, curC }
}

export function selectPreset(id, rng = Math.random) {
  if (id === 'random') {
    return { lambda: randomYoung(rng), activePresetId: null }
  }
  if (PRESETS[id]) {
    return { lambda: PRESETS[id].lambda.slice(), activePresetId: id }
  }
  return null
}

function cacheWidgetDom(root) {
  const cells16 = Array.from({ length: SIZE }, () => new Array(SIZE))
  root.querySelectorAll('[data-cells16] .y-cell').forEach((el) => {
    cells16[Number(el.dataset.r)][Number(el.dataset.c)] = el
  })

  const quarters = {}
  for (const q of QUARTERS) {
    const cells = Array.from({ length: HALF }, () => new Array(HALF))
    root.querySelectorAll(`[data-cells8="${q.key}"] .y-cell`).forEach((el) => {
      cells[Number(el.dataset.qi)][Number(el.dataset.qj)] = el
    })
    quarters[q.key] = {
      meta: q,
      svg: root.querySelector(`[data-grid8="${q.key}"]`),
      cells,
      stair: root.querySelector(`[data-stair8="${q.key}"]`),
      hover: root.querySelector(`[data-hover8="${q.key}"]`),
      count: root.querySelector(`[data-q-count="${q.key}"]`),
    }
  }

  const metric = {}
  root.querySelectorAll('[data-m]').forEach((el) => {
    metric[el.dataset.m] = el
  })

  return {
    grid16: root.querySelector('[data-grid16]'),
    stair16: root.querySelector('[data-stair16]'),
    notches16: root.querySelector('[data-notches16]'),
    hover16: root.querySelector('[data-hover16]'),
    kbd16: root.querySelector('[data-kbd16]'),
    liveEl: root.querySelector('[data-live]'),
    notchBtn: root.querySelector('[data-notch-toggle]'),
    presetBtns: Array.from(root.querySelectorAll('[data-preset]')),
    cells16,
    quarters,
    metric,
    plot: {
      vx: root.querySelector('[data-plot-vx]'),
      hx: root.querySelector('[data-plot-hx]'),
      dot: root.querySelector('[data-plot-dot]'),
      halo: root.querySelector('[data-plot-halo]'),
    },
  }
}

function createHoverController(dom) {
  function updateCursor(r, c) {
    const pos = cellPosition(r, c, GRID16)
    dom.kbd16.setAttribute('x', String(pos.x))
    dom.kbd16.setAttribute('y', String(pos.y))
  }

  function clearHover() {
    dom.hover16.setAttribute('visibility', 'hidden')
    for (const q of QUARTERS) {
      dom.quarters[q.key].hover.setAttribute('visibility', 'hidden')
    }
  }

  function setHover(r, c) {
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) {
      clearHover()
      return
    }
    const pos16 = cellPosition(r, c, GRID16)
    dom.hover16.setAttribute('x', String(pos16.x))
    dom.hover16.setAttribute('y', String(pos16.y))
    dom.hover16.setAttribute('visibility', 'visible')

    const { key, qi, qj } = grid16ToQuarter(r, c)
    for (const q of QUARTERS) {
      const hoverEl = dom.quarters[q.key].hover
      if (q.key === key) {
        const pos8 = cellPosition(qi, qj, GRID8)
        hoverEl.setAttribute('x', String(pos8.x))
        hoverEl.setAttribute('y', String(pos8.y))
        hoverEl.setAttribute('visibility', 'visible')
      } else {
        hoverEl.setAttribute('visibility', 'hidden')
      }
    }
  }

  return { updateCursor, clearHover, setHover }
}

function renderNotches(notchesEl, notches, showNotches) {
  notchesEl.innerHTML = ''
  if (!showNotches) return

  for (const n of notches) {
    const layout = notchLayout(n)
    const g = document.createElementNS(SVG_NS, 'g')
    g.setAttribute('class', `y-notch ${layout.cls}`)

    const rect = document.createElementNS(SVG_NS, 'rect')
    rect.setAttribute('class', 'y-notch-box')
    rect.setAttribute('x', String(layout.x))
    rect.setAttribute('y', String(layout.y))
    rect.setAttribute('width', String(layout.size))
    rect.setAttribute('height', String(layout.size))
    g.appendChild(rect)

    const text = document.createElementNS(SVG_NS, 'text')
    text.setAttribute('class', 'y-notch-sign')
    text.setAttribute('x', String(layout.signX))
    text.setAttribute('y', String(layout.signY))
    text.setAttribute('text-anchor', 'middle')
    text.textContent = layout.signText
    g.appendChild(text)

    notchesEl.appendChild(g)
  }
}

function renderGrid16(dom, analysis, showNotches) {
  for (let r = 0; r < SIZE; r++) {
    const len = analysis.lambda[r]
    for (let c = 0; c < SIZE; c++) {
      dom.cells16[r][c].classList.toggle('is-zero', c < len)
    }
  }
  dom.stair16.setAttribute(
    'd',
    buildStaircasePath(analysis.lambda, GRID16.cell, GRID16.origin, GRID16.origin),
  )
  renderNotches(dom.notches16, analysis.notches, showNotches)
}

function renderQuarters(dom, analysis) {
  for (const q of QUARTERS) {
    const qData = analysis.quarters[q.key]
    const qDom = dom.quarters[q.key]
    for (let i = 0; i < HALF; i++) {
      const len = qData.rows[i]
      for (let j = 0; j < HALF; j++) {
        qDom.cells[i][j].classList.toggle('is-zero', j < len)
      }
    }
    qDom.stair.setAttribute(
      'd',
      buildStaircasePath(qData.rows, GRID8.cell, GRID8.origin, GRID8.origin),
    )
    qDom.count.textContent = String(qData.z)
    qDom.svg.setAttribute('aria-label', quarterAriaLabel(q, qData.z))
  }
}

function renderMetricsAndPlot(dom, analysis) {
  const { metric, plot } = dom
  metric.total.textContent = String(analysis.total)
  metric.s00_01.textContent = String(analysis.skews.s00_01)
  metric.s00_10.textContent = String(analysis.skews.s00_10)
  metric.s01_11.textContent = String(analysis.skews.s01_11)
  metric.s10_11.textContent = String(analysis.skews.s10_11)
  metric.delta.textContent = formatDelta(analysis.delta)
  metric.lhs.textContent = String(analysis.lhs)
  metric.rhs.textContent = String(analysis.rhs)
  metric.z11.textContent = String(analysis.z11)
  metric.z00Comp.textContent = String(analysis.z00Comp)
  metric.notchCount.textContent = String(analysis.notches.length)

  metric.badge.textContent = formatBadge(analysis)
  metric.badge.classList.toggle('is-tight', analysis.tight)

  const cx = String(plotX(analysis.rhs))
  const cy = String(plotY(analysis.absDelta))
  plot.vx.setAttribute('x1', cx)
  plot.vx.setAttribute('x2', cx)
  plot.hx.setAttribute('y1', cy)
  plot.hx.setAttribute('y2', cy)
  plot.dot.setAttribute('cx', cx)
  plot.dot.setAttribute('cy', cy)
  plot.halo.setAttribute('cx', cx)
  plot.halo.setAttribute('cy', cy)
}

function bindPointerInteractions(dom, state, hover, actions) {
  function applyDragAt(r, c) {
    const key = `${r},${c}`
    if (key === state.lastCellKey) return
    state.lastCellKey = key
    state.curR = r
    state.curC = c
    hover.updateCursor(r, c)
    state.lambda = applyDragStep(state.lambda, state.dragMode, r, c)
    actions.setActivePreset(null)
    actions.render(false)
  }

  dom.grid16.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return
    const hit = pointerToGridCell(
      ev.clientX,
      ev.clientY,
      dom.grid16.getBoundingClientRect(),
      GRID16,
    )
    if (!hit) return
    ev.preventDefault()
    dom.grid16.setPointerCapture(ev.pointerId)
    state.dragMode = resolveDragMode(state.lambda, hit.r, hit.c)
    state.lastCellKey = ''
    hover.setHover(hit.r, hit.c)
    applyDragAt(hit.r, hit.c)
  })

  dom.grid16.addEventListener('pointermove', (ev) => {
    const hit = pointerToGridCell(
      ev.clientX,
      ev.clientY,
      dom.grid16.getBoundingClientRect(),
      GRID16,
    )
    if (hit) {
      hover.setHover(hit.r, hit.c)
      if (state.dragMode) applyDragAt(hit.r, hit.c)
    } else if (!state.dragMode) {
      hover.clearHover()
    }
  })

  const endDrag = () => {
    if (!state.dragMode) return
    state.dragMode = null
    state.lastCellKey = ''
    actions.render(true)
  }
  dom.grid16.addEventListener('pointerup', endDrag)
  dom.grid16.addEventListener('pointercancel', endDrag)
  dom.grid16.addEventListener('pointerleave', () => {
    if (!state.dragMode) hover.clearHover()
  })

  for (const q of QUARTERS) {
    const svg = dom.quarters[q.key].svg
    svg.addEventListener('pointermove', (ev) => {
      const hit = pointerToGridCell(ev.clientX, ev.clientY, svg.getBoundingClientRect(), GRID8)
      if (hit) {
        const { r, c } = quarterToGrid16(hit.r, hit.c, q.a, q.b)
        hover.setHover(r, c)
      } else {
        hover.clearHover()
      }
    })
    svg.addEventListener('pointerleave', hover.clearHover)
  }
}

function bindKeyboardInteractions(dom, state, hover, actions) {
  dom.grid16.addEventListener('keydown', (ev) => {
    const next = applyKeyboardAction(state, ev.key)
    if (!next.handled) return
    ev.preventDefault()
    state.curR = next.curR
    state.curC = next.curC
    if (next.changed) {
      state.lambda = next.lambda
      actions.setActivePreset(null)
      actions.render(true)
    }
    hover.updateCursor(state.curR, state.curC)
    hover.setHover(state.curR, state.curC)
  })

  dom.grid16.addEventListener('blur', hover.clearHover)
}

function bindControlInteractions(dom, state, actions) {
  dom.presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = selectPreset(btn.dataset.preset)
      if (!next) return
      state.lambda = next.lambda
      actions.setActivePreset(next.activePresetId)
      actions.render(true)
    })
  })

  dom.notchBtn.addEventListener('click', () => {
    state.showNotches = !state.showNotches
    dom.notchBtn.setAttribute('aria-pressed', state.showNotches ? 'true' : 'false')
    actions.render(false)
  })
}

export function mountYoungWidget(root) {
  if (!root || mountedRoots.has(root)) return
  mountedRoots.add(root)

  const state = {
    lambda: PRESETS.example.lambda.slice(),
    showNotches: false,
    dragMode: null,
    lastCellKey: '',
    curR: 0,
    curC: 0,
  }

  const dom = cacheWidgetDom(root)
  const hover = createHoverController(dom)

  const actions = {
    setActivePreset(id) {
      dom.presetBtns.forEach((btn) => {
        if (btn.dataset.preset === 'random') return
        btn.setAttribute('aria-pressed', btn.dataset.preset === id ? 'true' : 'false')
      })
    },
    render(announce = false) {
      const analysis = analyzeYoung(state.lambda)
      renderGrid16(dom, analysis, state.showNotches)
      renderQuarters(dom, analysis)
      renderMetricsAndPlot(dom, analysis)
      if (announce) {
        dom.liveEl.textContent = formatAnnouncement(analysis)
      }
    },
  }

  bindPointerInteractions(dom, state, hover, actions)
  bindKeyboardInteractions(dom, state, hover, actions)
  bindControlInteractions(dom, state, actions)

  actions.render(false)
  hover.updateCursor(state.curR, state.curC)
}

export function mountYoungWidgets(scope = document) {
  scope.querySelectorAll('[data-young-widget]').forEach(mountYoungWidget)
}
