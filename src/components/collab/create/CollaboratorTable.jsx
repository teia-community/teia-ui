import { useState, useEffect } from 'react'
import { CollaboratorRow, collaboratorTemplate } from '..'
import { addPastedList, equalShares } from '@utils/collab-participants.mjs'
import { MissingData } from './MissingData'
import { SkippedLines } from './SkippedLines'
import styles from '../index.module.scss'

export const CollaboratorTable = ({
  collaborators,
  names,
  setCollaborators,
  availableShares,
  minimalView,
  onEdit,
}) => {
  // Lines of a pasted list that could not be used
  const [skipped, setSkipped] = useState([])

  // Add collaborator
  const addCollaborator = () => {
    setCollaborators([
      ...collaborators,
      {
        ...collaboratorTemplate,
      },
    ])

    // If we are in minimal view, go back to full editing mode
    if (minimalView) {
      onEdit()
    }
  }

  // Remove collaborator
  const removeCollaborator = (index) => {
    const updatedCollaborators = [...collaborators]
    updatedCollaborators.splice(index, 1)
    setCollaborators(updatedCollaborators)
  }

  // Update collaborator data
  const onUpdate = (index, collabData) => {
    const updatedCollabs = [...collaborators]

    if (
      updatedCollabs.length > 1 &&
      updatedCollabs.some(
        (collaborator, i) =>
          collaborator.address === collabData.address && i !== index
      )
    ) {
      console.debug('Address exists')
    } else {
      updatedCollabs[index] = collabData
    }

    // Remove duplicates
    setCollaborators(updatedCollabs)
  }

  // Handle a pasted list: split equally, unless it has shares
  const onPasteMulti = (text) => {
    const { rows, skipped, hasShares } = addPastedList(collaborators, text)
    const shares = Math.floor(equalShares(rows.length, [])) || 1

    setCollaborators(hasShares ? rows : rows.map((row) => ({ ...row, shares })))
    setSkipped(skipped)
  }

  useEffect(() => {
    if (collaborators.length === 0) {
      setCollaborators([{ ...collaboratorTemplate }])
    }
  }, [collaborators, setCollaborators])

  const lastCollab = collaborators[collaborators.length - 1]
  const disableAddButton = lastCollab ? !lastCollab.address : true

  return (
    <div>
      <table className={styles.table}>
        <tbody>
          {collaborators.map((collaborator, index) => {
            return (
              <CollaboratorRow
                key={`collaborator-${index}`}
                collaborator={collaborator}
                name={names[collaborator.address]?.alias}
                availableShares={availableShares}
                onUpdate={(collabData) => onUpdate(index, collabData)}
                onRemove={() => removeCollaborator(index)}
                onAdd={addCollaborator}
                onEdit={onEdit}
                onPasteMulti={onPasteMulti}
                minimalView={minimalView}
              />
            )
          })}
        </tbody>

        {collaborators.filter((c) => c.address).length > 0 && (
          <tfoot>
            <tr>
              <td colSpan={minimalView ? 2 : 3}>
                <button
                  className={styles.btn}
                  onClick={() => addCollaborator()}
                  disabled={disableAddButton}
                >
                  Add another collaborator
                </button>
              </td>
            </tr>
          </tfoot>
        )}
      </table>
      <SkippedLines lines={skipped} />
      <MissingData participants={collaborators} onChange={setCollaborators} />
    </div>
  )
}
