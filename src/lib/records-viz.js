/**
 * Pure vanilla JS visualization helpers for SortForge Records Explorer:
 * - High-DPI Retina canvas renderer & hit-testing (scales N=29..1024)
 * - Re-exports assignLayers and runTestVector from ./records-model.js
 */
export { assignLayers, runTestVector } from './records-model.js'

export function readPalette(el) {
  const cs =
    typeof getComputedStyle === 'function' ? getComputedStyle(el || document.documentElement) : null
  const get = (name, fallback) => (cs ? cs.getPropertyValue(name).trim() || fallback : fallback)
  return {
    paper: get('--paper', '#fffbf1'),
    ink: get('--ink', '#13162b'),
    red: get('--red', '#f13e2f'),
    coral: get('--coral', '#ff633e'),
    orange: get('--orange', '#ff9a32'),
    yellow: get('--yellow', '#ffdb55'),
    cream: get('--cream', '#fff2d7'),
    muted: get('--muted', '#555564'),
  }
}

export function spanColor(span, maxSpan, palette) {
  if (span <= 1) return palette.ink
  const denom = Math.log2(Math.max(2, maxSpan))
  const t = Math.min(1, Math.max(0, Math.log2(span) / denom))
  if (t < 0.28) return palette.ink
  if (t < 0.52) return palette.coral
  if (t < 0.74) return palette.orange
  if (t < 0.9) return palette.red
  return '#c78c00'
}

function traceValueColor(val, maxVal, isBinary, palette) {
  if (isBinary) {
    return val > 0 ? palette.ink : 'rgba(19, 22, 43, 0.16)'
  }
  const t = maxVal > 0 ? val / maxVal : 0
  if (t < 0.25) return '#d49d08'
  if (t < 0.5) return palette.orange
  if (t < 0.75) return palette.coral
  return palette.ink
}

export function computeNetworkLayout(rawCssWidth, model, view = {}) {
  const cssWidth = Math.max(260, Math.floor(rawCssWidth || 720))
  const { N, family } = model.meta
  const { depth } = model.structure

  const winSize = Math.min(N, Math.max(8, view.windowSize || N))
  const winStart = Math.max(0, Math.min(N - winSize, view.windowStart || 0))
  const winEnd = winStart + winSize - 1

  // Responsive height: comfortable for small N, spacious for large N
  const targetHeight =
    cssWidth < 460
      ? Math.min(360, Math.max(250, winSize <= 48 ? winSize * 6.5 : 320))
      : Math.min(480, Math.max(300, winSize <= 64 ? Math.max(310, winSize * 6.2) : 420))
  const cssHeight = Math.round(view.height || targetHeight)

  const padLeft = cssWidth < 420 ? 32 : 44
  const padRight = family === 'median' ? 22 : 14
  const padTop = 22
  const padBottom = 22
  const plotW = Math.max(80, cssWidth - padLeft - padRight)
  const plotH = Math.max(80, cssHeight - padTop - padBottom)

  const colStep = depth > 1 ? plotW / depth : plotW
  const wireStep = winSize > 1 ? plotH / (winSize - 1) : plotH

  return {
    cssWidth,
    cssHeight,
    padLeft,
    padRight,
    padTop,
    padBottom,
    plotW,
    plotH,
    colStep,
    wireStep,
    winStart,
    winEnd,
    winSize,
    depth,
    N,
  }
}

const wireY = (layout, w) => layout.padTop + (w - layout.winStart) * layout.wireStep
const layerX = (layout, l) => layout.padLeft + (l + 0.5) * layout.colStep

function drawActiveLayerHighlight(ctx, layout, activeLayer, palette) {
  if (!(activeLayer >= 0 && activeLayer < layout.depth)) return
  const bx = layout.padLeft + activeLayer * layout.colStep
  const bw = Math.max(2, layout.colStep)
  ctx.fillStyle = palette.cream
  ctx.fillRect(bx, layout.padTop - 8, bw, layout.plotH + 16)
  ctx.fillStyle = palette.red
  ctx.fillRect(bx, layout.padTop - 10, bw, 2.5)
  ctx.fillRect(bx, layout.padTop + layout.plotH + 7.5, bw, 2.5)
}

function drawLayerAxisTicks(ctx, layout, palette) {
  const { depth, colStep, padTop } = layout
  ctx.font = '500 10px "IBM Plex Mono", monospace'
  ctx.fillStyle = palette.muted
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  const layerTickStep = depth <= 20 ? 5 : depth <= 45 ? 10 : 16
  for (let l = 0; l < depth; l++) {
    if (
      l === 0 ||
      ((l + 1) % layerTickStep === 0 && (depth - 1 - l) * colStep > 22) ||
      l === depth - 1
    ) {
      ctx.fillText(String(l + 1), layerX(layout, l), padTop - 11)
    }
  }
}

function computeWireStride(winSize, showTrace) {
  if (showTrace) return winSize > 256 ? 2 : 1
  if (winSize <= 80) return 1
  if (winSize <= 180) return 2
  if (winSize <= 360) return 4
  if (winSize <= 640) return 8
  return 16
}

function drawWireGuides(ctx, layout, view, activeLayer, palette) {
  const { padLeft, plotW, winStart, winEnd, winSize, wireStep, depth } = layout
  const trace = view.trace
  const showTrace = Boolean(trace && view.colorMode === 'trace')
  const traceStepIdx = activeLayer < 0 ? 0 : Math.min(depth, activeLayer + 1)
  const traceState = trace ? trace.states[Math.min(trace.states.length - 1, traceStepIdx)] : null
  const wireStride = computeWireStride(winSize, showTrace)

  ctx.lineWidth = showTrace ? Math.max(1.25, Math.min(3, wireStep * 0.45)) : 1
  for (let w = winStart; w <= winEnd; w += wireStride) {
    const y = Math.round(wireY(layout, w)) + 0.5
    ctx.strokeStyle =
      showTrace && traceState
        ? traceValueColor(traceState[w], trace.maxVal, trace.isBinary, palette)
        : 'rgba(19, 22, 43, 0.13)'
    ctx.beginPath()
    ctx.moveTo(padLeft, y)
    ctx.lineTo(padLeft + plotW, y)
    ctx.stroke()
  }

  // Always draw bottom boundary wire guide when stride skips winEnd
  if ((winEnd - winStart) % wireStride !== 0 && !showTrace) {
    const y = Math.round(wireY(layout, winEnd)) + 0.5
    ctx.strokeStyle = 'rgba(19, 22, 43, 0.18)'
    ctx.beginPath()
    ctx.moveTo(padLeft, y)
    ctx.lineTo(padLeft + plotW, y)
    ctx.stroke()
  }
}

function drawWireLabels(ctx, layout, palette) {
  const { padLeft, plotH, winStart, winEnd, winSize } = layout
  ctx.font = '500 10px "IBM Plex Mono", monospace'
  ctx.fillStyle = palette.muted
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  const labelCount = Math.min(winSize, Math.max(4, Math.floor(plotH / 30)))
  const labelStep = Math.max(1, Math.round((winSize - 1) / Math.max(1, labelCount - 1)))
  for (let w = winStart; w <= winEnd; w += labelStep) {
    ctx.fillText(String(w), padLeft - 7, wireY(layout, w))
  }
  if (winEnd > winStart && (winEnd - winStart) % labelStep > labelStep * 0.45) {
    ctx.fillText(String(winEnd), padLeft - 7, wireY(layout, winEnd))
  }
}

function drawMedianMarkers(ctx, layout, family, palette) {
  if (family !== 'median') return
  const { N, padLeft, plotW, winStart, winEnd } = layout
  const medWires = N % 2 === 1 ? [Math.floor(N / 2)] : [N / 2 - 1, N / 2]
  ctx.fillStyle = palette.red
  for (const mw of medWires) {
    if (mw >= winStart && mw <= winEnd) {
      const y = wireY(layout, mw)
      ctx.beginPath()
      ctx.moveTo(padLeft + plotW + 4, y)
      ctx.lineTo(padLeft + plotW + 12, y - 3.5)
      ctx.lineTo(padLeft + plotW + 12, y + 3.5)
      ctx.closePath()
      ctx.fill()
    }
  }
}

function drawSelectedWireHighlight(ctx, layout, selectedWire, palette) {
  const { padLeft, plotW, winStart, winEnd, wireStep } = layout
  if (selectedWire === null || selectedWire < winStart || selectedWire > winEnd) return
  const sy = wireY(layout, selectedWire)
  ctx.strokeStyle = palette.red
  ctx.lineWidth = Math.max(1.75, Math.min(2.6, wireStep * 0.35))
  ctx.beginPath()
  ctx.moveTo(padLeft, sy)
  ctx.lineTo(padLeft + plotW, sy)
  ctx.stroke()
}

function resolveGateStyle({
  span,
  isActive,
  isPast,
  isFuture,
  touchesSelected,
  hasSelectedWire,
  colorMode,
  maxSpan,
  winSize,
  baseLineW,
  palette,
}) {
  let stroke = palette.ink
  let alpha = 0.78
  let lineWidth = baseLineW

  if (touchesSelected) {
    stroke = palette.red
    alpha = 1
    lineWidth = Math.max(2, baseLineW + 0.9)
  } else if (isActive) {
    stroke = palette.red
    alpha = 0.98
    lineWidth = Math.max(1.8, baseLineW + 0.7)
  } else if (colorMode === 'span') {
    stroke = spanColor(span, maxSpan, palette)
    alpha = winSize > 256 ? 0.52 : 0.78
  } else if (colorMode === 'trace') {
    stroke = palette.ink
    alpha = 0.32
  } else {
    stroke = palette.ink
    alpha = winSize > 256 ? 0.38 : 0.58
  }

  if (hasSelectedWire && !touchesSelected) {
    alpha *= 0.22
  }
  if (isFuture && !touchesSelected) {
    alpha = 0.08
  } else if (isPast && !touchesSelected && !isActive) {
    alpha *= 0.45
  }

  return { stroke, alpha, lineWidth }
}

function drawComparators(ctx, layout, model, view, activeLayer, palette) {
  const { padTop, plotH, colStep, wireStep, winStart, winEnd, winSize, depth, N } = layout
  const { layers } = model.structure
  const selectedWire = view.selectedWire ?? null
  const hasSelectedWire = selectedWire !== null
  const maxSpan = model.meta.maxSpan || Math.max(1, N - 1)
  const drawDots = winSize <= 72 && colStep >= 5
  const dotR = Math.max(1.6, Math.min(3.1, Math.min(wireStep, colStep) * 0.28))
  const baseLineW = winSize > 256 ? 0.9 : winSize > 96 ? 1.1 : 1.45
  const showAll = view.showAllLayers !== false

  for (let l = 0; l < depth; l++) {
    const isActive = l === activeLayer
    if (view.only && !isActive) continue

    const gates = layers[l].gates
    const isFuture = !showAll && activeLayer >= 0 && l > activeLayer
    const isPast = !showAll && activeLayer >= 0 && l < activeLayer
    const x = layerX(layout, l)

    for (let g = 0; g < gates.length; g++) {
      const a = gates[g][0]
      const b = gates[g][1]
      const touchesSelected = hasSelectedWire && (a === selectedWire || b === selectedWire)
      const aIn = a >= winStart && a <= winEnd
      const bIn = b >= winStart && b <= winEnd

      if (!aIn && !bIn) {
        // Gate spans across the entire visible window
        if (a < winStart && b > winEnd && (isActive || touchesSelected)) {
          ctx.strokeStyle = palette.red
          ctx.globalAlpha = 0.65
          ctx.lineWidth = touchesSelected ? 1.8 : 1
          ctx.beginPath()
          ctx.moveTo(x, padTop)
          ctx.lineTo(x, padTop + plotH)
          ctx.stroke()
        }
        continue
      }

      const y1 = aIn ? wireY(layout, a) : padTop
      const y2 = bIn ? wireY(layout, b) : padTop + plotH
      const { stroke, alpha, lineWidth } = resolveGateStyle({
        span: b - a,
        isActive,
        isPast,
        isFuture,
        touchesSelected,
        hasSelectedWire,
        colorMode: view.colorMode,
        maxSpan,
        winSize,
        baseLineW,
        palette,
      })

      ctx.globalAlpha = alpha
      ctx.strokeStyle = stroke
      ctx.lineWidth = lineWidth
      ctx.beginPath()
      ctx.moveTo(x, y1)
      ctx.lineTo(x, y2)
      ctx.stroke()

      if (drawDots || touchesSelected || (isActive && winSize <= 140)) {
        const r = touchesSelected ? dotR + 0.9 : isActive ? dotR + 0.4 : dotR
        ctx.fillStyle = stroke
        if (aIn) {
          ctx.beginPath()
          ctx.arc(x, y1, r, 0, Math.PI * 2)
          ctx.fill()
        }
        if (bIn) {
          ctx.beginPath()
          ctx.arc(x, y2, r, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
  }

  ctx.globalAlpha = 1
}

function drawTracedPath(ctx, layout, path, step, palette) {
  const { padLeft, padTop, plotW, plotH, colStep, depth } = layout
  ctx.save()
  ctx.beginPath()
  ctx.rect(padLeft, padTop - 5, plotW, plotH + 10)
  ctx.clip()

  ctx.beginPath()
  ctx.moveTo(padLeft, wireY(layout, path[0]))
  for (let i = 0; i < depth; i++) {
    const x = layerX(layout, i)
    ctx.lineTo(x, wireY(layout, path[i]))
    ctx.lineTo(x, wireY(layout, path[i + 1]))
  }
  ctx.lineTo(padLeft + plotW, wireY(layout, path.at(-1)))
  ctx.strokeStyle = palette.paper
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.strokeStyle = '#c42816'
  ctx.lineWidth = 2.8
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(padLeft + step * colStep, wireY(layout, path[step]), 6, 0, Math.PI * 2)
  ctx.fillStyle = palette.ink
  ctx.fill()
  ctx.restore()
}

function drawBottomRule(ctx, layout) {
  const { padLeft, padTop, plotW, plotH } = layout
  ctx.strokeStyle = 'rgba(19, 22, 43, 0.22)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(padLeft, padTop + plotH + 8.5)
  ctx.lineTo(padLeft + plotW, padTop + plotH + 8.5)
  ctx.stroke()
}

export function renderNetworkCanvas(canvas, model, view) {
  if (!canvas || !model) return null

  const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
  const layout = computeNetworkLayout(canvas.clientWidth, model, view)
  const targetW = Math.round(layout.cssWidth * dpr)
  const targetH = Math.round(layout.cssHeight * dpr)

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW
    canvas.height = targetH
    canvas.style.height = `${layout.cssHeight}px`
  }

  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  const palette = readPalette(canvas)
  ctx.fillStyle = palette.paper
  ctx.fillRect(0, 0, layout.cssWidth, layout.cssHeight)

  const activeLayer =
    typeof view.hoverLayer === 'number' && view.hoverLayer >= 0 ? view.hoverLayer : view.activeLayer

  drawActiveLayerHighlight(ctx, layout, activeLayer, palette)
  drawLayerAxisTicks(ctx, layout, palette)
  drawWireGuides(ctx, layout, view, activeLayer, palette)
  drawWireLabels(ctx, layout, palette)
  drawMedianMarkers(ctx, layout, model.meta.family, palette)
  drawSelectedWireHighlight(ctx, layout, view.selectedWire ?? null, palette)
  drawComparators(ctx, layout, model, view, activeLayer, palette)
  if (view.path) drawTracedPath(ctx, layout, view.path, view.step, palette)
  drawBottomRule(ctx, layout)

  return layout
}

export function hitTestCanvas(clientX, clientY, canvas, layout) {
  if (!canvas || !layout) return { layer: -1, wire: -1 }
  const rect = canvas.getBoundingClientRect()
  const x = clientX - rect.left
  const y = clientY - rect.top

  let layer = -1
  if (x >= layout.padLeft && x <= layout.padLeft + layout.plotW) {
    layer = Math.floor((x - layout.padLeft) / layout.colStep)
    if (layer < 0) layer = 0
    if (layer >= layout.depth) layer = layout.depth - 1
  }

  let wire = -1
  if (y >= layout.padTop - 8 && y <= layout.padTop + layout.plotH + 8) {
    const raw = layout.winStart + Math.round((y - layout.padTop) / layout.wireStep)
    wire = Math.max(layout.winStart, Math.min(layout.winEnd, raw))
  }

  return { layer, wire }
}
