import { Container } from '@atoms/layout'
import styles from '../index.module.scss'
import { groupShareTotal } from '@utils/collab'
import { contractShares } from '@utils/collab-participants.mjs'
import { Button } from '@atoms/button'
import { Fragment } from 'react'
import { useCollabStore } from '@context/collabStore'
import { DAO_TREASURY_CONTRACT, COLLECTIONS_DAO_FEE_PERCENT } from '@constants'

export const ReviewStage = ({
  collaborators,
  beneficiaries,
  names,
  isCollection = false,
  onEdit,
}) => {
  const totalShares =
    groupShareTotal(collaborators) + groupShareTotal(beneficiaries)

  const cNum = collaborators.length
  const bNum = beneficiaries.length

  // Proxy contract creation function
  const originateProxy = useCollabStore((st) => st.originateProxy) // use mockProxy instead for fake return data

  const originateContract = async () => {
    // shares should be object where keys are addresses and
    // values are natural numbers (it is not required to have 100% in the sum)
    // admin will be the signed in address that creates it
    const participantData = contractShares(collaborators, beneficiaries)

    // Collections:
    // - automatically add the Teia multisig as a hidden fee beneficiary
    // - The share is COLLECTIONS_DAO_FEE_PERCENT% of the final split
    if (isCollection) {
      const scaledTotal = Object.values(participantData).reduce(
        (sum, p) => sum + p.share,
        0
      )
      const daoShare = Math.floor(
        (scaledTotal * COLLECTIONS_DAO_FEE_PERCENT) /
          (100 - COLLECTIONS_DAO_FEE_PERCENT)
      )
      const treasury = participantData[DAO_TREASURY_CONTRACT]
      participantData[DAO_TREASURY_CONTRACT] = {
        share: (treasury?.share || 0) + daoShare,
        isCore: false,
      }
    }

    // Call the core blockchain function to create the contract
    // await mockProxy(participantData)
    await originateProxy(participantData)
  }

  return (
    <Container>
      <h1 className={styles.mb1}>
        <strong>Review &amp; Create</strong>
      </h1>

      <p className={styles.descriptive}>
        You have a total of {totalShares} shares divided between {cNum + bNum}{' '}
        addresses. Percentages may not total 100% due to rounding.
      </p>

      <h2 className={styles.mt3}>Collaborators</h2>
      {collaborators.length > 0 && (
        <table className={styles.reviewTable}>
          <thead>
            <tr>
              <th>Address</th>
              <th>Shares</th>
              <th style={{ textAlign: 'right' }}>%</th>
            </tr>
          </thead>
          <tbody>
            {collaborators.map((collaborator) => {
              const { address, shares } = collaborator
              const name = names[address]?.alias
              const percentage = ((shares / totalShares) * 100).toFixed(2)
              return (
                <tr key={address}>
                  <td className={styles.cellWithPadding}>
                    {name && <p className={styles.muted}>{name}</p>}
                    {address}
                  </td>
                  <td className={styles.cellWithPadding}>{shares}</td>
                  <td
                    className={styles.cellWithPadding}
                    style={{ textAlign: 'right' }}
                  >
                    {percentage}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {collaborators.length === 0 && (
        <p className={styles.muted}>No core collaborators</p>
      )}

      {beneficiaries.length > 0 && (
        <Fragment>
          <h2 className={styles.mt3}>Beneficiaries</h2>
          <table className={styles.reviewTable}>
            <thead>
              <tr>
                <th>Address</th>
                <th>Shares</th>
                <th style={{ textAlign: 'right' }}>%</th>
              </tr>
            </thead>
            <tbody>
              {beneficiaries.map((collaborator) => {
                const { address, shares } = collaborator
                const name = names[address]?.alias || collaborator.name
                const percentage = ((shares / totalShares) * 100).toFixed(2)
                return (
                  <tr key={address}>
                    <td className={styles.cellWithPadding}>
                      {name && <p className={styles.muted}>{name}</p>}
                      {address}
                    </td>
                    <td className={styles.cellWithPadding}>{shares}</td>
                    <td
                      className={styles.cellWithPadding}
                      style={{ textAlign: 'right' }}
                    >
                      {percentage}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Fragment>
      )}

      {isCollection && (
        <p className={`${styles.mt3} ${styles.muted}`}>
          ⓘ The Teia multisig also receives a{' '}
          <strong>{COLLECTIONS_DAO_FEE_PERCENT}%</strong> share of this
          collection to help fund the Teia DAO.
        </p>
      )}

      <div className={styles.mt3}>
        <Button shadow_box onClick={() => originateContract()}>
          Create collaborative contract
        </Button>
      </div>

      <button className={styles.btn} onClick={onEdit}>
        &lt; Go back
      </button>
    </Container>
  )
}
