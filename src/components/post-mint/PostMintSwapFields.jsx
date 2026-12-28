import { useState } from 'react'
import { Input } from '@atoms/input'
import { Button } from '@atoms/button'
import { useModalStore } from '@context/modalStore'
import { useUserStore } from '@context/userStore'
import { useMintStore } from '@context/mintStore'
import {
  SWAP_TEIA_FEE_DISCLOSURE,
  SWAP_ZERO_PRICE_GAS_NOTICE,
  clampSwapAmountOnBlur,
  getSwapPriceError,
} from '@utils/postMintSwap'

/**
 * Inline listing form after mint (modal footerSlot).
 */
export function PostMintSwapFields({
  tokenId,
  minterAddress,
  editions,
  royaltiesPercent,
}) {
  const [amount, setAmount] = useState('')
  const [amountMissing, setAmountMissing] = useState(false)
  const [price, setPrice] = useState('')
  const [priceTouched, setPriceTouched] = useState(false)
  const priceError = getSwapPriceError(price)
  const [address, swap] = useUserStore((st) => [st.address, st.swap])
  const [progress] = useModalStore((st) => [st.progress])

  const handleSubmit = async () => {
    if (!amount) {
      // inline: a modal would replace this form
      setAmountMissing(true)
      return
    }
    if (priceError) {
      setPriceTouched(true)
      return
    }
    // Same scale as Swap tab (`nft.royalties_total / 1000`) and mint_OBJKT (`royalties * 10`).
    await swap(
      address,
      Number(royaltiesPercent) * 10,
      Math.round(parseFloat(price) * 1e6),
      String(tokenId),
      minterAddress,
      parseFloat(amount)
    )
    useMintStore.getState().reset()
  }

  return (
    <div style={{ marginTop: '1rem', textAlign: 'left' }}>
      <p>
        You own {editions} edition{editions !== 1 ? 's' : ''} of OBJKT#
        {tokenId}. How many editions would you like to swap?
      </p>
      <div style={{ marginTop: '1rem' }}>
        <Input
          type="number"
          label="Quantity"
          name="post-mint-quantity"
          placeholder="OBJKT quantity"
          min={1}
          value={amount}
          onChange={(v) => setAmount(String(v ?? ''))}
          onBlur={() => {
            setAmount((prev) => String(clampSwapAmountOnBlur(prev, editions)))
          }}
          disabled={progress}
        />
        {amountMissing && !amount && (
          <p role="alert" style={{ color: 'var(--error-color)' }}>
            Please enter a quantity.
          </p>
        )}
      </div>
      <Input
        type="text"
        label="Price"
        name="post-mint-price"
        placeholder="Price per OBJKT (XTZ)"
        value={price}
        onChange={setPrice}
        onBlur={() => setPriceTouched(true)}
        disabled={progress}
      />
      {priceTouched && priceError && (
        <p role="alert" style={{ color: 'var(--error-color)' }}>
          {priceError}
        </p>
      )}
      {!priceError && Number(price) === 0 && (
        <p style={{ fontSize: '0.9em' }}>{SWAP_ZERO_PRICE_GAS_NOTICE}</p>
      )}
      <Button
        shadow_box
        onClick={handleSubmit}
        fit
        disabled={progress || (priceTouched && !!priceError)}
        style={{ marginTop: 12, marginBottom: 20 }}
      >
        Swap
      </Button>
      <p style={{ marginTop: '1rem', fontSize: '0.9em' }}>
        {SWAP_TEIA_FEE_DISCLOSURE}
      </p>
    </div>
  )
}
