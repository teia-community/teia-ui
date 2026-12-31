const has = (bytes, marker) => {
  const codes = [...marker].map((char) => char.charCodeAt(0))
  for (let i = 0; i <= bytes.length - codes.length; i++) {
    if (codes.every((code, j) => bytes[i + j] === code)) return true
  }
  return false
}

/**
 * Whether an image can be redrawn without losing anything but detail. Redrawing
 * keeps only the first frame, so GIFs and animated PNG / WebP files are out.
 *
 * @param {string} type - The mime type.
 * @param {Uint8Array} start - The first bytes of the file, up to 64 KB.
 */
export const isStillImage = (type, start) => {
  if (type === 'image/jpeg') return true
  if (type === 'image/png') return !has(start, 'acTL')
  if (type === 'image/webp') return !has(start, 'ANIM')
  return false
}
