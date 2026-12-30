import { equalShares, missingData } from '@utils/collab-participants.mjs'
import styles from '../index.module.scss'

/** Says why "Next" is off, and fills in the empty shares. */
export const MissingData = ({ participants, others = [], onChange }) => {
  const { addresses, shares } = missingData(participants)
  const part = equalShares(shares, [...participants, ...others])

  return (
    <div role="status">
      {addresses > 0 && (
        <p className={styles.mt2}>
          {addresses === 1
            ? '1 address isn’t valid. Correct or remove it.'
            : `${addresses} addresses aren’t valid. Correct or remove them.`}
        </p>
      )}
      {shares > 0 && (
        <p className={styles.mt2}>
          {shares === 1
            ? '1 address has no shares yet. '
            : `${shares} addresses have no shares yet. `}
          <button
            className={styles.btn}
            style={{ textDecoration: 'underline' }}
            onClick={() =>
              onChange(
                participants.map((p) =>
                  p.address && !(p.shares > 0) ? { ...p, shares: part } : p
                )
              )
            }
          >
            Give {shares === 1 ? 'it' : 'each of them'} {part}
          </button>
        </p>
      )}
    </div>
  )
}
