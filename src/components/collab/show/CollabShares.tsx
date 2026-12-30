import { Link } from 'react-router'
import styles from '../index.module.scss'
import { CollaboratorType, PATH } from '@constants'
import { groupShareTotal } from '@utils/collab'
import { walletPreview } from '@utils/string'
import { Shareholder } from '@types'

const GROUPS = [
  { title: 'participants', type: CollaboratorType.CORE_PARTICIPANT },
  { title: 'beneficiaries', type: CollaboratorType.BENEFICIARY },
]

const sharePercentage = (shares: number, total: number) => {
  const percentage = (shares / total) * 100
  return percentage < 0.01 ? '<0.01%' : `${+percentage.toFixed(2)}%`
}

export const CollabShares = ({
  shareholders,
}: {
  shareholders: Shareholder[]
}) => {
  const totalShares = groupShareTotal(shareholders)

  return GROUPS.map(({ title, type }) => {
    const members = shareholders
      .filter((h) => h.holder_type === type)
      .sort((a, b) => b.shares - a.shares)

    return (
      members.length > 0 && (
        <div key={title}>
          <p className={styles.infoLabel}>{title}:</p>
          <ul className={styles.shares}>
            {members.map((member) => (
              <li key={member.shareholder_address}>
                <Link
                  className={styles.link}
                  to={`${PATH.ISSUER}/${member.shareholder_address}`}
                >
                  {member.shareholder_profile?.name ||
                    walletPreview(member.shareholder_address)}
                </Link>
                <span>{sharePercentage(member.shares, totalShares)}</span>
              </li>
            ))}
          </ul>
        </div>
      )
    )
  })
}

export default CollabShares
