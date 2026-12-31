import { useEffect, useRef, useState } from 'react'
import useSWRImmutable from 'swr/immutable'
import { svgSize } from '@utils/svg-size.mjs'

const fetchSize = async ([, url]) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const root = new DOMParser().parseFromString(
    await response.text(),
    'image/svg+xml'
  ).documentElement
  return (
    svgSize({
      width: root.getAttribute('width'),
      height: root.getAttribute('height'),
      viewBox: root.getAttribute('viewBox'),
    }) || null
  )
}

/**
 * An SVG with a fixed size gets cropped in a smaller iframe. This gives the
 * iframe that size and scales it to fit the box around it.
 */
export const useFit = (url) => {
  const box = useRef(null)
  const [scale, setScale] = useState(0)
  const { data: size } = useSWRImmutable(
    url ? ['svg-size', url] : null,
    fetchSize,
    {
      shouldRetryOnError: false,
    }
  )

  useEffect(() => {
    if (!size || !box.current) return
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setScale(
        Math.min(
          contentRect.width / size.width,
          contentRect.height / size.height
        )
      )
    )
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [size])

  const style =
    size && scale
      ? {
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: size.width,
          height: size.height,
          maxWidth: 'none',
          transform: `translate(-50%, -50%) scale(${scale})`,
        }
      : undefined

  return { box, size, style }
}
