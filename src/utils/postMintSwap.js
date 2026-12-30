/** Shared copy and validation for OBJKT listing (Swap tab + post-mint inline). */

export const SWAP_TEIA_FEE_DISCLOSURE =
  'The Teia marketplace fee is set to 2.5%. Fees get directed to ' +
  'the Teia DAO treasury multisig (KT1J9FYz29RBQi1oGLw8uXyACrzXzV1dHuvb)'

export const POST_MINT_SUSTAIN_TEIA =
  'Please help sustain Teia, swap your new OBJKT on Teia:'

/** Markdown, shown after a successful mint or collect. */
export const BACKUP_REMINDER =
  'Keep a copy of your files: [how to back up your OBJKTs](/faq#backup)'

export const SWAP_ZERO_PRICE_GAS_NOTICE =
  'Listing for 0 ꜩ makes this OBJKT free to collect, but Tezos network ' +
  'fees still apply: you pay them to list it, and collectors pay them to ' +
  'collect it.'

const PRICE_MAX = 1e6

/**
 * @param {unknown} raw
 * @param {number} totalOwned
 * @returns {number}
 */
export function clampSwapAmountOnBlur(raw, totalOwned) {
  const n = parseInt(String(raw), 10)
  if (Number.isNaN(n) || n < 1) {
    return 1
  }
  return Math.min(n, totalOwned)
}

/**
 * Prices are typed in a text field: a number field hides what it can't read, so
 * "3,5" arrives as 35 in Chrome and as blank in Firefox.
 *
 * @param {unknown} price
 * @returns {string} what is wrong with the price, or '' when it is valid
 */
export function getSwapPriceError(price) {
  const val = String(price).trim()
  if (val === '') {
    return 'Please enter a price (0 ꜩ is allowed).'
  }
  if (!/^(\d+\.?\d{0,6}|\.\d{1,6})$/.test(val)) {
    return 'Invalid price. Use only digits, and a dot for decimals (up to 6), for example 3.5'
  }
  if (Number(val) > PRICE_MAX) {
    return `Invalid price. The maximum is ${PRICE_MAX} ꜩ.`
  }
  return ''
}
