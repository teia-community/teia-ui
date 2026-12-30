import get from 'lodash/get'
import React, { useMemo, useState } from 'react'
import { Button } from '@atoms/button'

import { walletPreview } from '@utils/string'
import styles from '@style'
import MarketplaceLabel, { RestrictedLabel } from '@atoms/marketplace-labels'
import useSettings from '@hooks/use-settings'
import { Line } from '@atoms/line'
import { Listing, NFT } from '@types'
import { useUserStore } from '@context/userStore'
import {
  SWAP_ZERO_PRICE_GAS_NOTICE,
  getSwapPriceError,
} from '@utils/postMintSwap'

// TODO: add support for all kind of listings
function ListingRow({
  nft,
  listing,
  onCollectClick,
  reswapPrices,
  setReswapPrices,
  proxyAdminAddress,
  rowId,
}: {
  nft: NFT
  listing: Listing
  proxyAddress: string
  onCollectClick: (listing: Listing) => void
  reswapPrices: { [key: string]: number }
  setReswapPrices: React.Dispatch<
    React.SetStateAction<{ [key: string]: string }>
  >
  reswap: (nft: NFT, price: number, listing: Listing) => void
  cancel: (contract: string, swap_id: string) => void
  address: string
  proxyAdminAddress: string
  rowId: string
}) {
  const { walletBlockMap } = useSettings()
  const [address, proxyAddress] = useUserStore((st) => [
    st.address,
    st.proxyAddress,
  ])

  const reswap = useUserStore((st) => st.reswap)
  const cancel = useUserStore((st) => st.cancel)
  const cancelAsk = useUserStore((st) => st.cancelAsk)
  const isOwnSwap =
    listing.seller_address === address ||
    (proxyAdminAddress === address && listing.seller_address === proxyAddress)

  console.debug('isOwnSwap', isOwnSwap)
  const restricted = useMemo(() => {
    return nft.restricted || walletBlockMap.get(listing.seller_address) === 1
  }, [nft.restricted, walletBlockMap, listing.seller_address])

  // undefined until the user edits the price
  const newPrice = reswapPrices[rowId]
  const priceError = newPrice === undefined ? '' : getSwapPriceError(newPrice)

  // The contract only cancels whole swaps, so what stays is swapped again.
  const canCancelPart =
    listing.amount_left > 1 &&
    !restricted &&
    !proxyAddress &&
    (listing.type.startsWith('TEIA') || listing.type.startsWith('HEN'))
  const [cancelInput, setCancelInput] = useState<string>()
  const cancelAmount = cancelInput ?? String(listing.amount_left)
  const amountToKeep = listing.amount_left - Number(cancelAmount)
  const cancelAmountValid =
    /^\d+$/.test(cancelAmount) && Number(cancelAmount) > 0 && amountToKeep >= 0

  return (
    <div className={styles.swap}>
      <div className={styles.issuer}>
        {listing.amount_left} ed.&nbsp;
        <Button alt="seller" to={`/tz/${listing.seller_address}`}>
          {get(listing, 'seller_profile.name') ||
            walletPreview(listing.seller_address)}
        </Button>
      </div>

      <div className={styles.buttons}>
        {restricted && <RestrictedLabel />}
        <MarketplaceLabel listing={listing} />
        {!restricted &&
          walletBlockMap.get(listing.seller_address) !== 1 &&
          listing.type !== 'VERSUM_SWAP' &&
          !isOwnSwap && (
            <Button
              alt={'collect'}
              shadow_box
              onClick={() => onCollectClick(listing)}
            >
              {`Collect for ${listing.price / 1e6} tez`}
            </Button>
          )}

        {isOwnSwap &&
          !restricted &&
          (listing.type.startsWith('TEIA') ||
            listing.type.startsWith('HEN')) && (
            <>
              <div className={styles.break} />
              <input
                value={newPrice ?? listing.price / 1e6}
                onChange={(ev) => {
                  const { value } = ev.target
                  setReswapPrices((prevVal) => ({
                    ...prevVal,
                    [rowId]: value,
                  }))
                }}
                type="text"
                placeholder="New price"
                aria-label="New price"
                style={{ width: '80px', marginRight: '5px' }}
              />
              <Button
                alt={'Click to reswap'}
                className={styles.smol}
                shadow_box
                disabled={newPrice === undefined || !!priceError}
                onClick={async () => {
                  // TODO: add a indicator (spinner or something) that shows that the reswap is in progress
                  // TODO: test reswap after teztok integration

                  await reswap(nft, Math.round(newPrice * 1e6), listing)

                  // TODO: after the reswap was successful we should send some feedback to the user
                }}
              >
                reswap
              </Button>
            </>
          )}
        {isOwnSwap && (
          <div className={styles.cancel}>
            {canCancelPart && (
              <label title="Editions to cancel">
                <input
                  value={cancelAmount}
                  onChange={(ev) => setCancelInput(ev.target.value)}
                  type="text"
                  inputMode="numeric"
                  aria-label="Editions to cancel"
                />
                ed.
              </label>
            )}
            <Button
              alt={'Click to cancel swap'}
              shadow_box
              disabled={canCancelPart && !cancelAmountValid}
              onClick={() => {
                if (listing.type.startsWith('OBJKT')) {
                  return cancelAsk(listing.contract_address, listing.ask_id!)
                }
                if (canCancelPart && amountToKeep > 0) {
                  return reswap(nft, listing.price, listing, amountToKeep)
                }
                return cancel(listing.contract_address, listing.swap_id)
              }}
              className={styles.smol}
            >
              cancel
            </Button>
          </div>
        )}
        {isOwnSwap && canCancelPart && !cancelAmountValid && (
          <p
            role="alert"
            style={{
              flexBasis: '100%',
              textAlign: 'right',
              color: 'var(--error-color)',
            }}
          >
            {`Enter how many editions to cancel, 1 to ${listing.amount_left}`}
          </p>
        )}
        {isOwnSwap &&
          canCancelPart &&
          cancelAmountValid &&
          amountToKeep > 0 && (
            <p style={{ flexBasis: '100%', textAlign: 'right' }}>
              {`${amountToKeep} ed. will stay for sale for ${
                listing.price / 1e6
              } tez, as a new swap`}
            </p>
          )}
        {priceError && (
          <p
            role="alert"
            style={{ flexBasis: '100%', color: 'var(--error-color)' }}
          >
            {priceError}
          </p>
        )}
        {newPrice !== undefined && !priceError && Number(newPrice) === 0 && (
          <p style={{ flexBasis: '100%' }}>{SWAP_ZERO_PRICE_GAS_NOTICE}</p>
        )}
      </div>
    </div>
  )
}

export const Listings = ({
  // id,
  // listings,
  proxyAdminAddress,
  nft,
  // address,
  // proxyAddress,
  handleCollect,
}: // handleCollectObjktcomAsk,
// cancel,
// restricted,
// reswap,
{
  proxyAdminAddress: string
  nft: NFT
  handleCollect: (listing: Listing) => void
}) => {
  const [reswapPrices, setReswapPrices] = useState({})
  const listingsWithKeys = nft.listings?.map((listing) => ({
    ...listing,
    key: listing.swap_id || listing.ask_id || listing.offer_id,
  }))

  return (
    <div className={styles.container}>
      {listingsWithKeys.map((listing) => {
        return (
          <ListingRow
            nft={nft}
            key={listing.key}
            rowId={listing.key!}
            listing={listing}
            // restricted={nft.restricted}
            // address={address}
            proxyAdminAddress={proxyAdminAddress}
            // proxyAddress={proxyAddress}
            reswapPrices={reswapPrices}
            setReswapPrices={setReswapPrices}
            // reswap={reswap}
            // cancel={cancel}
            onCollectClick={() => {
              console.debug('buy', listing)
              handleCollect(listing)
            }}
          />
        )
      })}
      <Line />
    </div>
  )
}
