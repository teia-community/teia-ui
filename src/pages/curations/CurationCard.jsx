import { useState } from 'react'
import { Link } from 'react-router'
import { PATH } from '@constants'
import { useCurationContent, useCurationTokenCover } from '@data/curations'
import CurationCover from './CurationCover'
import styles from '@style'

export default function CurationCard({ curation, tourTarget }) {
  const { data: content } = useCurationContent(curation.cid)
  const [coverFailed, setCoverFailed] = useState(false)

  const title = content?.title || `Curation ${curation.id}`
  const tokenCount = content?.tokens?.length ?? 0

  const cover = content?.cover_image
  const showCover = Boolean(cover) && !coverFailed
  // Only look up the token when there's no uploaded cover to show.
  const tokenCover = useCurationTokenCover(showCover ? undefined : content)

  return (
    <Link
      className={styles.card}
      to={`${PATH.CURATIONS}/${curation.id}`}
      data-tour={tourTarget}
    >
      {showCover ? (
        <CurationCover
          className={styles.cover}
          uri={cover}
          alt={title}
          onError={() => setCoverFailed(true)}
        />
      ) : tokenCover ? (
        <img
          className={styles.cover}
          src={tokenCover}
          alt={title}
          loading="lazy"
        />
      ) : (
        <div className={styles.cover}>
          {content ? `${tokenCount} token${tokenCount === 1 ? '' : 's'}` : '…'}
        </div>
      )}
      <div className={styles.card_body}>
        <h3 className={styles.card_title}>
          {title}
          {curation.hidden && (
            <span className={styles.hidden_badge}>hidden</span>
          )}
          {curation.moderated && (
            <span className={styles.hidden_badge}>moderated</span>
          )}
        </h3>
        <div className={styles.card_meta}>
          {tokenCount} token{tokenCount === 1 ? '' : 's'}
        </div>
      </div>
    </Link>
  )
}
