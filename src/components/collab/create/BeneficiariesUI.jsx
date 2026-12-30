import { useState, Fragment } from 'react'
import styles from '../index.module.scss'
import { Button, Secondary } from '@atoms/button'
import { BeneficiaryRow, collaboratorTemplate } from '..'
import { addPastedList, missingData } from '@utils/collab-participants.mjs'
import classNames from 'classnames'
import { ProjectList } from './ProjectList'
import { MissingData } from './MissingData'
import { SkippedLines } from './SkippedLines'
import AddCollaboratorsButton from './AddCollaboratorsButton'

export const BeneficiariesUI = ({
  beneficiaries,
  names,
  collaborators,
  setBeneficiaries,
  onSelectPercentage,
  totalParticipants,
  onComplete,
}) => {
  // Lines of a pasted list that could not be used
  const [skipped, setSkipped] = useState([])

  // Add beneficiary - the name will be available if coming from the OSS project list
  const addBeneficiary = (address, name) => {
    if (typeof address === 'object') {
      address = ''
    }

    const validBeneficiaries = beneficiaries.filter((b) => b.address)
    const newBeneficiary = {
      ...collaboratorTemplate,
      address: address || '',
      name,
    }

    setBeneficiaries([...validBeneficiaries, newBeneficiary])
  }

  // Remove beneficiary
  const removeBeneficiary = (index) => {
    // Select a zero percentage for this one
    onSelectPercentage(index, 0)

    const updatedBeneficiaries = [...beneficiaries]
    updatedBeneficiaries.splice(index, 1)
    setBeneficiaries(updatedBeneficiaries)
  }

  // Update the beneficiary data
  const onUpdate = (index, beneficiaryData) => {
    const updatedBeneficiaries = [...beneficiaries]

    updatedBeneficiaries[index] = {
      ...beneficiaryData,
      // TODO: percentage does not exist in this object
      share: beneficiaryData.percentage,
    }

    setBeneficiaries([...updatedBeneficiaries])
  }

  // With beneficiaries we don't know what they get percentage-wise, so only
  // use the shares in the pasted list
  const onPasteMulti = (text) => {
    const { rows, skipped } = addPastedList(beneficiaries, text)
    setBeneficiaries(rows)
    setSkipped(skipped)
  }

  const headingClass = classNames(styles.mt3, {
    [styles.mb1]: beneficiaries.length === 0,
    [styles.mb2]: beneficiaries.length > 0,
  })

  const notesClass = classNames(styles.muted, {
    [styles.mb1]: beneficiaries.length === 0,
    [styles.mb2]: beneficiaries.length > 0,
  })

  const validBeneficiaries = beneficiaries.filter((b) => b.address && b.shares)
  const lastBenefactor = beneficiaries[beneficiaries.length - 1]
  const disableAddButton = lastBenefactor ? !lastBenefactor.address : true
  const noCollaborators =
    totalParticipants === beneficiaries.filter((b) => b.address).length
  const incomplete = [collaborators, beneficiaries].some((list) => {
    const { addresses, shares } = missingData(list)
    return addresses + shares > 0
  })

  return (
    <Fragment>
      <h2 className={headingClass}>
        <strong>Beneficiaries</strong>
      </h2>

      {beneficiaries.length === 0 && (
        <p className={notesClass}>
          Do you want to include anyone that wasn’t a collaborator, eg. the team
          who made the collab contract ;)
        </p>
      )}

      {beneficiaries.length === 0 && (
        <button className={styles.btn} onClick={addBeneficiary}>
          <Secondary>Add address manually</Secondary>
        </button>
      )}

      {beneficiaries.length > 0 && (
        <table className={styles.table}>
          <tbody>
            {beneficiaries.map((beneficiary, index) => {
              return (
                <BeneficiaryRow
                  key={`beneficiary-${index}`}
                  beneficiary={beneficiary}
                  name={names[beneficiary.address]?.alias || beneficiary.name}
                  onUpdate={(beneficiaryData) =>
                    onUpdate(index, beneficiaryData)
                  }
                  onRemove={() => removeBeneficiary(index)}
                  onAdd={addBeneficiary}
                  onPasteMulti={onPasteMulti}
                  onSelectPercentage={
                    noCollaborators
                      ? null
                      : (percentage) => onSelectPercentage(index, percentage)
                  }
                />
              )
            })}
          </tbody>

          {beneficiaries.filter((b) => b.address).length > 0 && (
            <tfoot>
              <tr>
                <td>
                  <button
                    className={styles.btn}
                    onClick={() => addBeneficiary()}
                    disabled={disableAddButton}
                  >
                    Add another beneficiary
                  </button>
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      )}

      <SkippedLines lines={skipped} />
      <MissingData
        participants={beneficiaries}
        others={collaborators}
        onChange={setBeneficiaries}
      />

      <ProjectList beneficiaries={beneficiaries} onSelect={addBeneficiary} />

      {validBeneficiaries.length > 0 && totalParticipants >= 2 && (
        <AddCollaboratorsButton
          threshold={1}
          collaborators={beneficiaries}
          onClick={onComplete}
          disabled={incomplete}
        />
      )}

      {(validBeneficiaries.length === 0 || totalParticipants < 2) && (
        <div className={styles.mt2}>
          {totalParticipants >= 2 && (
            <Button shadow_box onClick={onComplete} disabled={incomplete}>
              Skip
            </Button>
          )}
          {totalParticipants < 2 && (
            <p className={styles.muted}>
              You need to have at least two participants to create a
              collaborative contract
            </p>
          )}
        </div>
      )}
    </Fragment>
  )
}
