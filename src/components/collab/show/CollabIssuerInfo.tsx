import { useState } from 'react'
import get from 'lodash/get'
import { PATH } from '@constants'
import { walletPreview } from '@utils/string'
import styles from '../index.module.scss'
import { CollabShares } from './CollabShares'
import { Button } from '@atoms/button'
import { ArtistProfile } from '@types'

export const CollabIssuerInfo = ({ creator }: { creator: ArtistProfile }) => {
  const { name, user_address } = creator
  const [showCollabSummary, setShowCollabSummary] = useState(false)

  const shareholders = get(creator, 'split_contract.shareholders', [])
  const path = name
    ? `/collab/${encodeURIComponent(name)}`
    : `${PATH.COLLAB}/${user_address}`

  return (
    <div
      onMouseOver={() => setShowCollabSummary(true)}
      onFocus={() => setShowCollabSummary(true)}
      onMouseOut={() => setShowCollabSummary(false)}
      onBlur={() => setShowCollabSummary(false)}
    >
      <Button className={styles.issuerBtn} to={path}>
        {name || walletPreview(user_address)}
      </Button>

      {showCollabSummary && (
        <div className={styles.collabInfo}>
          <CollabShares shareholders={shareholders} />
        </div>
      )}
    </div>
  )
}

export default CollabIssuerInfo
