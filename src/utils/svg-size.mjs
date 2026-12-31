const PX = {
  '': 1,
  px: 1,
  pt: 4 / 3,
  pc: 16,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
}

const toPx = (value) => {
  const [, number, unit] =
    /^\s*\+?([\d.]+)\s*([a-z]*)\s*$/i.exec(value || '') || []
  return number * PX[unit?.toLowerCase()] || undefined
}

/**
 * The fixed size of an SVG in pixels. Undefined when it adapts to its frame.
 *
 * @param {{width?: string|null, height?: string|null, viewBox?: string|null}} attributes - Of the root element.
 * @returns {{width: number, height: number}|undefined}
 */
export const svgSize = ({ width, height, viewBox }) => {
  const w = toPx(width)
  const h = toPx(height)
  if (w && h) return { width: w, height: h }

  const [, , boxWidth, boxHeight] = (viewBox || '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  if (!(boxWidth > 0 && boxHeight > 0)) return undefined
  if (w) return { width: w, height: (w * boxHeight) / boxWidth }
  if (h) return { width: (h * boxWidth) / boxHeight, height: h }
  return undefined
}
