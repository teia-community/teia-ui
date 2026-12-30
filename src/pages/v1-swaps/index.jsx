import { useState } from 'react'
import { Link } from 'react-router'
import { Page, Container } from '@atoms/layout'
import { Button } from '@atoms/button'
import { Loading } from '@atoms/loading'
import { PATH } from '@constants'
import { useV1Swaps, useV1SwapTokens } from '@data/v1-swaps'
import { useUserStore } from '@context/userStore'
import { HashToURL } from '@utils'
import styles from '@style'

/** More than about 150 cancels do not fit in one operation. */
const BATCH_SIZE = 50

function SwapRow({ swap, token, disabled, onCancel }) {
  const image = token?.mime_type?.startsWith('image/')
    ? token.artifact_uri
    : token?.display_uri || token?.thumbnail_uri

  return (
    <div className={styles.row}>
      <Link to={`${PATH.OBJKT}/${swap.token_id}`} className={styles.token}>
        {image ? (
          <img
            src={HashToURL(image, 'CDN', { size: 'small' })}
            alt=""
            loading="lazy"
          />
        ) : (
          <div className={styles.placeholder} />
        )}
        <span>
          {token?.name || `OBJKT#${swap.token_id}`}
          <span className={styles.meta}>
            #{swap.token_id} · {swap.amount} ed. · {swap.price / 1e6} tez
          </span>
        </span>
      </Link>
      {swap.missing ? (
        <span className={styles.meta}>can't be cancelled</span>
      ) : (
        <Button
          small
          shadow_box
          disabled={disabled}
          onClick={() => onCancel([swap.swap_id])}
        >
          cancel
        </Button>
      )}
    </div>
  )
}

/** The synced wallet's swaps on the first hicetnunc marketplace. */
export default function V1Swaps() {
  const [address, cancelV1] = useUserStore((st) => [st.address, st.cancelV1])
  const { swaps, error, isLoading, removeSwaps } = useV1Swaps(address)
  const tokens = useV1SwapTokens(swaps)
  const [cancelling, setCancelling] = useState(false)
  const cancellable = swaps.filter((s) => !s.missing)

  const onCancel = async (swap_ids) => {
    setCancelling(true)
    const opHash = await cancelV1(swap_ids)
    if (opHash) removeSwaps(swap_ids)
    setCancelling(false)
  }

  return (
    <Page title="Recover your OBJKTs">
      <Container>
        <h1>Recover your OBJKTs</h1>
        <div className={styles.description}>
          <p>
            In June 2021 a bug in the first hicetnunc marketplace was used to
            steal OBJKTs that were up for sale. Collecting was switched off and
            hicetnunc moved to a new marketplace, but swaps that nobody
            cancelled are still on the old one.{' '}
            <a
              href="https://github.com/hicetnunc2000/smart-contracts/issues/2"
              target="_blank"
              rel="noreferrer"
            >
              Read what happened
            </a>
          </p>
          <p>
            Cancel a swap to get your OBJKTs back in your wallet. After that you
            can swap them again on Teia.
          </p>
          {cancellable.length < swaps.length && (
            <p>
              Swaps that can't be cancelled are for OBJKTs the old marketplace
              no longer has, because of that same bug.
            </p>
          )}
        </div>

        {!address ? (
          <p>Sync your wallet to see your old swaps.</p>
        ) : isLoading ? (
          <Loading message="Loading old swaps" />
        ) : error ? (
          <p>Could not load your old swaps: {error.message}</p>
        ) : swaps.length === 0 ? (
          <p>You have no old swaps.</p>
        ) : (
          <>
            {cancellable.length > 1 && (
              <Button
                shadow_box
                disabled={cancelling}
                onClick={() =>
                  onCancel(
                    cancellable.slice(0, BATCH_SIZE).map((s) => s.swap_id)
                  )
                }
              >
                {cancellable.length > BATCH_SIZE
                  ? `Cancel the first ${BATCH_SIZE} of ${cancellable.length}`
                  : `Cancel all ${cancellable.length}`}
              </Button>
            )}
            <div className={styles.list}>
              {swaps.map((swap) => (
                <SwapRow
                  key={swap.swap_id}
                  swap={swap}
                  token={tokens?.get(swap.token_id)}
                  disabled={cancelling}
                  onCancel={onCancel}
                />
              ))}
            </div>
          </>
        )}
      </Container>
    </Page>
  )
}
