import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'

/** Search param with the token id of the work at the top of the screen. */
export const POSITION_PARAM = 'at'

/** Where that work sits, in pixels from the top of the window. */
const TOP = 100

/**
 * Keeps the work you are looking at in the address, so a copied link opens at
 * the same spot, also when newer works moved the feed down in the meantime.
 *
 * Returns the ref for the element around the works (`data-token-id`).
 */
export function useFeedPosition() {
  const ref = useRef<HTMLDivElement>(null)
  const [searchParams] = useSearchParams()
  const start = useRef(searchParams.get(POSITION_PARAM))

  // Go to the work in the address, and stay there while the media around it
  // loads, until the visitor takes over
  useEffect(() => {
    const element = start.current
      ? ref.current?.querySelector(
          `[data-token-id="${CSS.escape(start.current)}"]`
        )
      : null
    if (!element) return
    const align = () => {
      const offset = element.getBoundingClientRect().top - TOP
      if (Math.abs(offset) > 1) {
        window.scrollBy({ top: offset, behavior: 'instant' })
      }
    }
    const observer = new ResizeObserver(align)
    const timer = setTimeout(() => stop(), 10000)
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown']
    const stop = () => {
      observer.disconnect()
      clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, stop))
    }
    events.forEach((name) =>
      window.addEventListener(name, stop, { passive: true })
    )
    align()
    observer.observe(ref.current as HTMLDivElement)
    ref.current
      ?.querySelectorAll('[data-token-id]')
      .forEach((item) => observer.observe(item))
    return stop
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const save = () => {
      const items = [
        ...(ref.current?.querySelectorAll<HTMLElement>('[data-token-id]') ??
          []),
      ]
      if (!items.length) return
      let nearest = items[0]
      let distance = Infinity
      for (const item of items) {
        const d = Math.abs(item.getBoundingClientRect().top - TOP)
        if (d < distance) {
          distance = d
          nearest = item
        }
      }
      const url = new URL(window.location.href)
      // The top of the page needs no position
      const above = items[0].getBoundingClientRect().top >= 0
      if (above) url.searchParams.delete(POSITION_PARAM)
      else url.searchParams.set(POSITION_PARAM, nearest.dataset.tokenId ?? '')
      if (url.href !== window.location.href) {
        // Not through the router: it would render the whole feed again
        window.history.replaceState(window.history.state, '', url)
      }
    }
    const onScroll = () => {
      clearTimeout(timer)
      timer = setTimeout(save, 300)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  return ref
}
