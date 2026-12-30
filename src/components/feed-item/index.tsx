import { PATH } from '@constants'
import { ItemInfoCompact } from '@components/item-info'
import { RenderMediaType } from '@components/media-types'
import styles from '@style'
import classnames from 'classnames'
import { useLocalSettings } from '@context/localSettingsStore'
import { Link } from 'react-router'
import { shallow } from 'zustand/shallow'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useInView } from 'react-intersection-observer'
import { AnimatePresence } from 'framer-motion'
import { motion } from 'framer-motion'
import { NFT } from '@types'
/**
 * @param {Object} feedOptions - The options for the feed item
 * @param {import("@types").NFT} feedOptions.nft - The nft to render
 * @returns {React.ReactElement} The feed item
 */

const info_variants = {
  initial: {
    opacity: 0,
  },
  animate: {
    opacity: 1,
  },
  exit: {
    opacity: 0,
  },
}

const TokenHover = ({ nft, visible }: { nft: NFT; visible: boolean }) => {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div {...info_variants} className={styles.hover_details}>
          <h3
            aria-label={`OBJKT number ${nft.token_id}`}
            className={styles.hover_token_id}
          >
            #{nft.token_id}
          </h3>
          <h4>{nft.name}</h4>
          <p
            aria-label={`Description: ${nft.description}`}
            className={styles.hover_description}
          >
            {nft.description}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Space kept for a work until its media has loaded once. */
const ESTIMATED_HEIGHT = { single: 650, masonry: 280, list: 280 }

/**
 * Works far off the screen are taken out of the page, and keep their height.
 * Long feeds otherwise hold on to every image, video and iframe they showed.
 */
function useNearScreen(estimate: number) {
  const elementRef = useRef<HTMLDivElement | null>(null)
  const [height, setHeight] = useState<number | undefined>(estimate)
  const [near, setNear] = useState(false)
  const { ref } = useInView({
    rootMargin: '1000px 0px',
    onChange: (visible, entry) => {
      const element = entry.target
      // music keeps playing while scrolling on
      const playing = [...element.querySelectorAll('audio')].some(
        (audio) => !audio.paused
      )
      // still the placeholder when there is nothing in it yet
      if (!visible && !playing && element.childElementCount) {
        setHeight(entry.boundingClientRect.height)
      }
      setNear(visible || playing)
    },
  })

  // The media sets the height once it has loaded. Until then the space stays,
  // or the works below would all move up and load too.
  useEffect(() => {
    const element = elementRef.current
    if (!element || !near || height === undefined) return
    const release = () => setHeight(undefined)
    const events = ['load', 'loadeddata', 'error']
    // these events don't bubble
    events.forEach((name) => element.addEventListener(name, release, true))
    const timer = setTimeout(release, 5000)
    return () => {
      events.forEach((name) => element.removeEventListener(name, release, true))
      clearTimeout(timer)
    }
  }, [near, height])

  const setRef = useCallback(
    (element: HTMLDivElement | null) => {
      elementRef.current = element
      ref(element)
    },
    [ref]
  )
  return { elementRef, setRef, near, height }
}

export const FeedItem = ({ nft }: { nft: NFT }) => {
  const [nsfwFriendly, photosensitiveFriendly] = useLocalSettings(
    (state) => [state.nsfwFriendly, state.photosensitiveFriendly],
    shallow
  )
  const zen = useLocalSettings((st) => st.zen)
  const viewMode = useLocalSettings((st) => st.viewMode)
  const [hover, setHover] = useState(false)
  const {
    elementRef: containerRef,
    setRef,
    near,
    height,
  } = useNearScreen(ESTIMATED_HEIGHT[viewMode])

  const handleBlur = (e: React.FocusEvent) => {
    // Only hide hover if focus is leaving the container entirely
    if (!containerRef.current?.contains(e.relatedTarget as Node)) {
      setHover(false)
    }
  }

  const nsfwFiltered = nft.isNSFW && !nsfwFriendly
  const photosensitiveFiltered = nft.isPhotosensitive && !photosensitiveFriendly
  const filterLabel = [
    nsfwFiltered && 'NSFW',
    photosensitiveFiltered && 'Photosensitive',
  ]
    .filter(Boolean)
    .join(' / ')

  const containerClasses = classnames({
    [styles.container]: true,
    [styles.blur]: nsfwFiltered,
    [styles.photo_protect]: photosensitiveFiltered,
    [styles.masonry]: viewMode === 'masonry',
  })

  return (
    <div
      ref={setRef}
      style={{ minHeight: height }}
      aria-label={`OBJKT ${nft.token_id}: ${nft.name}`}
      data-token-id={nft.token_id}
      data-view-mode={viewMode}
      onMouseOver={() => setHover(true)}
      onMouseOut={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={handleBlur}
      className={containerClasses}
    >
      {near && (
        <>
          {filterLabel && !hover && (
            <span className={styles.filter_label}>{filterLabel}</span>
          )}
          {nft.mime_type?.startsWith('audio') ? (
            <RenderMediaType
              details={<TokenHover nft={nft} visible={hover && !zen} />}
              nft={nft}
            />
          ) : (
            <Link
              aria-label={`View OBJKT ${nft.token_id}: ${nft.name}`}
              to={`${PATH.OBJKT}/${nft.token_id}`}
              onFocus={() => setHover(true)}
            >
              <RenderMediaType
                details={<TokenHover nft={nft} visible={hover && !zen} />}
                nft={nft}
              />
            </Link>
          )}
          {!zen && (
            <div className={styles.token_infos_container}>
              <ItemInfoCompact nft={nft} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
