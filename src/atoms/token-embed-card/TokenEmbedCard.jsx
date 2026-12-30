import { Link } from 'react-router'
import { walletPreview } from '@utils/string'
import { thumbnailOf } from '@utils/token'
import { useLocalSettings } from '@context/localSettingsStore'
import styles from './index.module.scss'

/**
 * An OBJKT linked in a message. `token` is that OBJKT from the indexer, for
 * the small preview: messages only hold the address of the full file.
 */
export default function TokenEmbedCard({ embed, token, onRemove }) {
  const imgproxy = useLocalSettings((st) => st.imgproxy)

  if (!embed || embed.type !== 'token') return null

  const href = `/objkt/${embed.tokenId}`
  const thumb = thumbnailOf(token, imgproxy)
  const media = thumb ? (
    <img src={thumb} alt="" className={styles.media} loading="lazy" />
  ) : (
    <div className={styles.placeholder}>#</div>
  )

  return (
    <div className={styles.card}>
      <Link to={href} style={{ display: 'contents' }}>
        {media}
        <div className={styles.info}>
          <div className={styles.name}>{embed.name}</div>
          <div className={styles.sub}>
            #{embed.tokenId}
            {embed.artist
              ? ` · ${embed.artistName || walletPreview(embed.artist)}`
              : ''}
          </div>
        </div>
      </Link>
      {onRemove && (
        <button
          type="button"
          className={styles.remove}
          onClick={onRemove}
          title="Remove"
        >
          &times;
        </button>
      )}
    </div>
  )
}
