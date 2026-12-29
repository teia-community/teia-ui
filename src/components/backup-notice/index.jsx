import { CloseIcon } from '@icons'
import { Button } from '@atoms/button'
import { useLocalSettings } from '@context/localSettingsStore'
import { useUserStore } from '@context/userStore'
import styles from '@style'

/**
 * Tells people looking at their own profile that IPFS files need a backup.
 * Stays hidden in this browser once closed.
 */
export const BackupNotice = ({ address, title }) => {
  const viewerAddress = useUserStore((st) => st.address)
  const [dismissed, setDismissed] = useLocalSettings((st) => [
    st.backupNoticeDismissed,
    st.setBackupNoticeDismissed,
  ])

  if (dismissed || !viewerAddress || viewerAddress !== address) return null

  return (
    <div role="note" className={styles.notice}>
      <div>
        <p>
          <strong>{title}</strong>
        </p>
        <p>
          The files live on IPFS and only stay online while someone hosts them.
          Teia can't promise to do that forever.
        </p>
        <Button className={styles.link} to="/faq#backup">
          How to keep your own copy
        </Button>
      </div>
      <Button alt="Hide this notice" onClick={() => setDismissed(true)}>
        <CloseIcon fill="var(--text-color)" width="12" />
      </Button>
    </div>
  )
}
