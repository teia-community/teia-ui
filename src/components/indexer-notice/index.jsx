import { useState } from 'react'
import { CloseIcon } from '@icons'
import { Button } from '@atoms/button'
import { useIndexerLag } from '@data/indexer-status'
import styles from '@style'

/** Tells why new things are missing when an indexer is behind the chain. */
export const IndexerNotice = () => {
  const { teztok, tzkt } = useIndexerLag()
  const [closed, setClosed] = useState(false)

  if (closed || !(teztok || tzkt)) return null

  return (
    <div role="status" className={styles.notice}>
      <div>
        {teztok && (
          <p>
            The Teia indexer is {teztok} behind. New mints, listings and sales
            will show up later.
          </p>
        )}
        {tzkt && (
          <p>
            TzKT is {tzkt} behind. Balances, messages and DAO pages can be out
            of date.
          </p>
        )}
        <Button
          className={styles.link}
          href="https://status.teia.art/status/teia"
        >
          Teia status page
        </Button>
      </div>
      <Button alt="Hide this notice" onClick={() => setClosed(true)}>
        <CloseIcon fill="var(--text-color)" width="12" />
      </Button>
    </div>
  )
}
