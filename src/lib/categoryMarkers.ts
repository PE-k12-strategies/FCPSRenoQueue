import type { Map as MapboxMap } from 'mapbox-gl'

/** Distinct point shapes, assigned in legend order. */
export type CategoryShape = 'circle' | 'square' | 'diamond' | 'triangle' | 'star'

export const categoryShapes: CategoryShape[] = [
  'circle',
  'square',
  'diamond',
  'triangle',
  'star',
]

export function categoryShapeAt(index: number): CategoryShape {
  return categoryShapes[index] ?? 'circle'
}

const MARKER_SIZE = 48
const FALLBACK_COLOR = '#94a3b8'

export function markerIconId(shape: CategoryShape, color: string): string {
  return `marker-${shape}-${color.replace('#', '').toLowerCase()}`
}

export const fallbackMarkerIconId = markerIconId('circle', FALLBACK_COLOR)

const iconIdPattern =
  /^marker-(circle|square|diamond|triangle|star)-([0-9a-fA-F]{6})$/

function traceShape(
  ctx: CanvasRenderingContext2D,
  shape: CategoryShape,
) {
  const center = MARKER_SIZE / 2
  const radius = 15
  ctx.beginPath()
  if (shape === 'circle') {
    ctx.arc(center, center, radius, 0, Math.PI * 2)
    return
  }
  if (shape === 'square') {
    const side = radius * 1.7
    ctx.rect(center - side / 2, center - side / 2, side, side)
    return
  }
  if (shape === 'diamond') {
    ctx.moveTo(center, center - radius - 1)
    ctx.lineTo(center + radius + 2, center)
    ctx.lineTo(center, center + radius + 1)
    ctx.lineTo(center - radius - 2, center)
    ctx.closePath()
    return
  }
  if (shape === 'triangle') {
    ctx.moveTo(center, center - radius - 1)
    ctx.lineTo(center + radius + 3, center + radius)
    ctx.lineTo(center - radius - 3, center + radius)
    ctx.closePath()
    return
  }
  const outer = radius + 2
  const inner = outer * 0.46
  for (let i = 0; i < 10; i += 1) {
    const distance = i % 2 === 0 ? outer : inner
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const x = center + Math.cos(angle) * distance
    const y = center + Math.sin(angle) * distance
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function renderMarker(shape: CategoryShape, color: string): ImageData {
  const canvas = document.createElement('canvas')
  canvas.width = MARKER_SIZE
  canvas.height = MARKER_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Could not draw a map category marker.')
  }
  traceShape(ctx, shape)
  ctx.fillStyle = color
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 5
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.fill()
  return ctx.getImageData(0, 0, MARKER_SIZE, MARKER_SIZE)
}

/** Adds a category icon if the style does not already have it. */
export function ensureMarkerImage(map: MapboxMap, id: string) {
  if (map.hasImage(id)) return
  const match = iconIdPattern.exec(id)
  if (!match) return
  const shape = match[1] as CategoryShape
  map.addImage(id, renderMarker(shape, `#${match[2]}`))
}
