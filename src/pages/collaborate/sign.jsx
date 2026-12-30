import { useState } from 'react'
import { Link } from 'react-router'
import { Container } from '@atoms/layout'
import { Button } from '@atoms/button'
import Checkbox from '@atoms/input/Checkbox'
import { Loading } from '@atoms/loading'
import { PATH } from '@constants'
import { useCollabStore } from '@context/collabStore'
import { useUserStore } from '@context/userStore'
import { useCollabsToSign } from '@data/collabs-to-sign'
import { HashToURL } from '@utils'
import { walletPreview } from '@utils/string'
import styles from '@style'

/** More signatures than this may not fit in one operation. */
const BATCH_SIZE = 50
const MAX_NAMES = 3

function waitingFor(others) {
  if (others.length === 0) return 'only your signature is missing'
  if (others.length > MAX_NAMES) {
    return `also waiting for ${others.length} others`
  }
  const names = others.map(
    (p) => p.shareholder_profile?.name || walletPreview(p.shareholder_address)
  )
  return `also waiting for ${names.join(', ')}`
}

function WorkRow({
  work,
  selectable,
  selected,
  disabled,
  full,
  onSelect,
  onSign,
}) {
  const image = work.mime_type?.startsWith('image/')
    ? work.artifact_uri
    : work.display_uri || work.thumbnail_uri
  // Anyone can add a wallet to a collab, so don't show these unasked
  const sensitive =
    work.teia_meta?.content_rating || work.teia_meta?.accessibility
  const title = work.name || `OBJKT#${work.token_id}`

  return (
    <div className={styles.row}>
      {selectable && (
        <Checkbox
          small
          className={styles.checkbox}
          alt={`Select ${title}`}
          checked={selected}
          disabled={disabled || (full && !selected)}
          onCheck={(checked) => onSelect(work.token_id, checked)}
        />
      )}
      <Link to={`${PATH.OBJKT}/${work.token_id}`} className={styles.token}>
        {image && !sensitive ? (
          <img
            src={HashToURL(image, 'CDN', { size: 'small' })}
            alt=""
            loading="lazy"
          />
        ) : (
          <div className={styles.placeholder} />
        )}
        <span>
          {title}
          <span className={styles.meta}>
            #{work.token_id} ·{' '}
            {work.collab_name || walletPreview(work.collab_address)}
          </span>
          <span className={styles.meta}>{waitingFor(work.others)}</span>
        </span>
      </Link>
      <Button
        small
        shadow_box
        disabled={disabled}
        onClick={() => onSign([work.token_id])}
      >
        sign
      </Button>
    </div>
  )
}

/** Collab OBJKTs that wait for the signature of the synced wallet. */
export const CollabsToSign = () => {
  const [address, sync] = useUserStore((st) => [st.address, st.sync])
  const sign = useCollabStore((st) => st.sign)
  const { works, error, isLoading, removeWorks } = useCollabsToSign(address)
  const [selection, setSelection] = useState([])
  const [signing, setSigning] = useState(false)
  const selected = works
    .map((w) => w.token_id)
    .filter((id) => selection.includes(id))

  const onSelect = (id, checked) =>
    setSelection((prev) =>
      checked ? [...prev, id] : prev.filter((s) => s !== id)
    )

  const onSign = async (token_ids) => {
    setSigning(true)
    const opHash = await sign(token_ids)
    if (opHash) removeWorks(token_ids)
    setSigning(false)
  }

  if (!address) {
    return (
      <Container>
        <p>Sync your wallet to see the works waiting for your signature.</p>
        <p>
          <Button shadow_box onClick={() => sync()}>
            Sync wallet
          </Button>
        </p>
      </Container>
    )
  }

  return (
    <Container>
      <p className={styles.description}>
        A collab OBJKT stays unverified until all its core participants have
        signed it. Only sign works you took part in.
      </p>
      {isLoading ? (
        <Loading message="Looking for works to sign" />
      ) : error ? (
        <p>Could not load the works to sign: {error.message}</p>
      ) : works.length === 0 ? (
        <p>No works are waiting for your signature.</p>
      ) : (
        <>
          {works.length > 1 && (
            <div className={styles.sign_selected}>
              <Button
                shadow_box
                disabled={signing || selected.length === 0}
                onClick={() => onSign(selected)}
              >
                {`Sign selected (${selected.length})`}
              </Button>
              {works.length > BATCH_SIZE && (
                <span className={styles.meta}>
                  up to {BATCH_SIZE} at a time
                </span>
              )}
            </div>
          )}
          <div className={styles.list}>
            {works.map((work) => (
              <WorkRow
                key={work.token_id}
                work={work}
                selectable={works.length > 1}
                selected={selected.includes(work.token_id)}
                full={selected.length >= BATCH_SIZE}
                disabled={signing}
                onSelect={onSelect}
                onSign={onSign}
              />
            ))}
          </div>
        </>
      )}
    </Container>
  )
}
