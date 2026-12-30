import { Link } from 'react-router'
import { CloseIcon } from '@icons'
import { Button } from '@atoms/button'
import { useLocalSettings } from '@context/localSettingsStore'
import { useUserStore } from '@context/userStore'
import { useV1Swaps } from '@data/v1-swaps'
import styles from '@style'

/**
 * Points people on their own profile to /v1-swaps, while they still have some.
 * Stays hidden in this browser once closed.
 */
export function V1SwapsNotice({ address }) {
  const viewerAddress = useUserStore((st) => st.address)
  const [dismissed, setDismissed] = useLocalSettings((st) => [
    st.v1SwapsNoticeDismissed,
    st.setV1SwapsNoticeDismissed,
  ])
  const { swaps } = useV1Swaps(
    !dismissed && viewerAddress === address ? address : undefined
  )
  const count = swaps.filter((s) => !s.missing).length
  if (count === 0) return null

  return (
    <div role="note" className={styles.notice}>
      <p>
        You still have {count} swap{count === 1 ? '' : 's'} on the old hicetnunc
        marketplace. <Link to="/v1-swaps">Get your OBJKTs back →</Link>
      </p>
      <Button alt="Hide this notice" onClick={() => setDismissed(true)}>
        <CloseIcon fill="var(--text-color)" width="12" />
      </Button>
    </div>
  )
}
