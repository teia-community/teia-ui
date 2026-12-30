import { Fragment } from 'react'
import { Link } from 'react-router'
import { CloseIcon } from '@icons'
import { Button } from '@atoms/button'
import { CONTENT_WARNINGS_WIKI } from '@constants'
import { useLocalSettings } from '@context/localSettingsStore'
import { useUserStore } from '@context/userStore'
import { useRecentlyWarnedWorks } from '@data/moderator-warnings'
import styles from '@style'

const MAX_LINKS = 3

const WARNINGS = {
  NSFW: 'an NSFW warning',
  photosensitive: 'a photosensitive warning',
}

/**
 * Tells artists on their own profile which recent works got a content warning
 * from the moderators. Once closed, only new warnings bring it back.
 */
export const ModerationNotice = ({ address }) => {
  const viewerAddress = useUserStore((st) => st.address)
  const [seen, setSeen] = useLocalSettings((st) => [
    st.seenModeratorWarnings,
    st.setSeenModeratorWarnings,
  ])
  const works = useRecentlyWarnedWorks(
    viewerAddress === address ? address : undefined
  ).filter(({ token_id }) => !seen.includes(token_id))

  if (works.length === 0) return null

  const kinds = [...new Set(works.flatMap(({ warnings }) => warnings))]
  const more = works.length - MAX_LINKS

  return (
    <div role="note" className={styles.notice}>
      <div>
        <p>
          The moderators added{' '}
          {kinds.length === 1 ? WARNINGS[kinds[0]] : 'content warnings'} to{' '}
          {works.length > 1 && `${works.length} of your recent works: `}
          {works.slice(0, MAX_LINKS).map(({ token_id, name }, i) => (
            <Fragment key={token_id}>
              {i > 0 && ', '}
              <Link to={`/objkt/${token_id}`}>
                {name || `OBJKT#${token_id}`}
              </Link>
            </Fragment>
          ))}
          {more > 0 && ` and ${more} more`}. That way visitors can choose what
          they see.
        </p>
        <p>
          You don&apos;t need to do anything. Next time you can set it yourself
          when you mint.{' '}
          <a href={CONTENT_WARNINGS_WIKI} target="_blank" rel="noreferrer">
            How the warnings work
          </a>
        </p>
      </div>
      <Button
        alt="Hide this notice"
        onClick={() =>
          setSeen([...seen, ...works.map(({ token_id }) => token_id)])
        }
      >
        <CloseIcon fill="var(--text-color)" width="12" />
      </Button>
    </div>
  )
}
