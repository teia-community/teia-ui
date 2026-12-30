import { useEffect, useState } from 'react'
import { Button, Secondary } from '@atoms/button'
import { TipSelector } from './TipSelector'
import styles from '../index.module.scss'
import inputStyles from '@atoms/input/index.module.scss'
import classNames from 'classnames'
import { CloseIcon } from '@icons'
import { isPastedList } from '@utils/collab-participants.mjs'

export const BeneficiaryRow = ({
  beneficiary,
  name,
  onUpdate,
  onAdd,
  onRemove,
  onPasteMulti,
  onSelectPercentage,
  minimalView,
}) => {
  const [address, setAddress] = useState(beneficiary.address)
  const [shares, setShares] = useState(beneficiary.shares)

  useEffect(() => {
    const { address, shares } = beneficiary

    setAddress(address)
    setShares(shares)
  }, [beneficiary])

  const _update = (field, value) => {
    // If we have a list, don't handle here
    if (isPastedList(value)) {
      // send to parent to do the multi-split function
      onPasteMulti(value)
    } else {
      const updatedBeneficiary = {
        ...beneficiary,
        [field]: isNaN(value) ? value : Number(value),
      }

      onUpdate(updatedBeneficiary)
    }
  }

  // Combine H=N styles with module
  const cellClass = classNames(inputStyles.container, styles.input)

  const _onKeyDown = (event) => {
    if (event.keyCode === 13 && onAdd) {
      onAdd(beneficiary)
    }
  }

  /**
   * In some situations we may want to show less UI information
   * eg. when adding beneficiarys, you don't need the whole
   * beneficiary UI open, so just show addresses and shares
   */
  return minimalView ? (
    <tr className={styles.row}>
      <td className={styles.addressCell}>{address}</td>
      <td className={styles.sharesCell}>{beneficiary.share}%</td>
    </tr>
  ) : (
    <tr className={styles.row}>
      <td className={styles.addressCell}>
        <div className={cellClass}>
          <label>
            <p>Address{name && ` · ${name}`}</p>
            <textarea
              rows={1}
              value={address || ''}
              className={styles.textInput}
              placeholder="(tz... or KT...)"
              onChange={(event) => _update('address', event.target.value)}
            />
          </label>
        </div>
      </td>

      <td className={styles.sharesCell}>
        <div className={cellClass}>
          <label>
            <p>Shares</p>
            <input
              type="number"
              placeholder="(proportional)"
              value={shares || ''}
              onKeyDown={_onKeyDown}
              onChange={(event) => _update('shares', event.target.value)}
            />
          </label>
          {!shares && onSelectPercentage && (
            <TipSelector onSelect={onSelectPercentage} />
          )}
        </div>
      </td>

      <td className={styles.actionCell}>
        <Button onClick={onRemove}>
          <Secondary>
            <CloseIcon />
          </Secondary>
        </Button>
      </td>
    </tr>
  )
}
