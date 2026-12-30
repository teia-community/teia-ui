import { FEED_MIMETYPES, PATH } from '@constants'
import { HashToURL } from '@utils'
import { walletPreview } from '@utils/string'
import { useLocalSettings } from '@context/localSettingsStore'
import useSettings from '@hooks/use-settings'
import { TezosIcon } from '@icons'
import styles from '@style'
import classnames from 'classnames'
import { Link } from 'react-router'
import { shallow } from 'zustand/shallow'
import { sum } from 'lodash'
import { useMemo } from 'react'
import { useInView } from 'react-intersection-observer'
import { NFT } from '@types'

/** Names of the feeds menu, by the mime types they cover. */
const FORMATS: [string, string[]][] = [
  ['Image', FEED_MIMETYPES.image],
  ['GIF', FEED_MIMETYPES.gif],
  ['Video', FEED_MIMETYPES.video],
  ['Audio', FEED_MIMETYPES.audio],
  ['MIDI', FEED_MIMETYPES.midi],
  ['3D', FEED_MIMETYPES.threeD],
  ['Code Art', FEED_MIMETYPES.code],
  ['PDF', FEED_MIMETYPES.pdf],
  ['Markdown', FEED_MIMETYPES.markdown],
  ['Text', FEED_MIMETYPES.text],
]

function formatLabel(mime?: string): string {
  if (!mime) return '—'
  const format = FORMATS.find(([, types]) => types.includes(mime))
  return format ? format[0] : (mime.split('/').pop() as string).toUpperCase()
}

const mintDate = (timestamp: string) =>
  new Date(timestamp).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

/**
 * A single dense row of the list view. Unlike the feed item, it renders a
 * thumbnail rather than the live media, so a screenful of rows does not spin up
 * a screenful of players.
 */
export const FeedListItem = ({ nft }: { nft: NFT }) => {
  const [nsfwFriendly, photosensitiveFriendly, imgproxy] = useLocalSettings(
    (state) => [
      state.nsfwFriendly,
      state.photosensitiveFriendly,
      state.imgproxy,
    ],
    shallow
  )
  const { walletBlockMap, isLoading } = useSettings()

  // Same count the compact info shows: editions still for sale by wallets that
  // are not blocked, out of the total minted.
  const editionsForSale = useMemo(() => {
    if (isLoading) return undefined
    return sum(
      nft.listings
        ?.filter((listing) => walletBlockMap.get(listing.seller_address) !== 1)
        .map(({ amount_left }) => amount_left)
    )
  }, [isLoading, nft.listings, walletBlockMap])

  // Thumbnails far off the screen are dropped again, long lists get heavy
  const { ref, inView } = useInView({ rootMargin: '300px 0px' })
  const preview = nft.teia_meta?.preview_uri
  const thumb =
    imgproxy && import.meta.env.VITE_IMGPROXY && preview
      ? `${import.meta.env.VITE_IMGPROXY}${preview}`
      : HashToURL(nft.display_uri || nft.thumbnail_uri, 'CDN')
  const artist = nft.artist_profile?.name
  const price =
    typeof nft.price === 'number' ? (Number(nft.price) / 1e6).toString() : null

  const nsfwFiltered = nft.isNSFW && !nsfwFriendly
  const photosensitiveFiltered = nft.isPhotosensitive && !photosensitiveFriendly
  const filterLabel = [
    nsfwFiltered && 'NSFW',
    photosensitiveFiltered && 'Photosensitive',
  ]
    .filter(Boolean)
    .join(' / ')

  const thumbClasses = classnames({
    [styles.list_thumb]: true,
    [styles.blur]: nsfwFiltered,
    [styles.photo_protect]: photosensitiveFiltered,
  })

  return (
    <div
      ref={ref}
      className={styles.list_row}
      aria-label={`OBJKT ${nft.token_id}: ${nft.name}`}
      data-token-id={nft.token_id}
    >
      <Link
        aria-label={`View OBJKT ${nft.token_id}: ${nft.name}`}
        to={`${PATH.OBJKT}/${nft.token_id}`}
        className={styles.list_main}
      >
        <span className={thumbClasses}>
          {inView && thumb ? <img src={thumb} alt="" /> : null}
        </span>
        <span className={styles.list_title}>
          <span className={styles.list_name}>
            {nft.name || `Untitled #${nft.token_id}`}
          </span>
          <span className={styles.list_token_id}>
            #{nft.token_id}
            {filterLabel && ` · ${filterLabel}`}
          </span>
        </span>
      </Link>

      <Link
        aria-label={`Go to artist page of ${artist || nft.artist_address}`}
        to={
          artist
            ? `/${encodeURIComponent(artist)}`
            : `/tz/${nft.artist_address}`
        }
        className={styles.list_artist}
      >
        {artist || walletPreview(nft.artist_address)}
      </Link>

      <span className={styles.list_format}>{formatLabel(nft.mime_type)}</span>

      <span
        className={styles.list_editions}
        aria-label={`Editions: ${editionsForSale || 'X'} of ${
          nft.editions
        } available`}
      >
        {editionsForSale || 'X'}/{nft.editions}
      </span>

      <span
        className={styles.list_price}
        aria-label={price ? `Price: ${price} Tezos` : 'Not for sale'}
      >
        {price ? (
          <>
            {price}
            <TezosIcon size={14} />
          </>
        ) : (
          'X'
        )}
      </span>

      <span className={styles.list_date} title={nft.minted_at}>
        {mintDate(nft.minted_at)}
      </span>
    </div>
  )
}

export default FeedListItem
