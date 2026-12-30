/** Seconds per Tezos block. */
const BLOCK_TIME = 6
/** Fewer blocks behind than this (5 minutes) is not worth a warning. */
const MIN_BLOCKS = 50

/**
 * How far an indexer is behind the chain, in words, or null when it is up to
 * date or one of the levels is unknown.
 *
 * @param {number | undefined} indexed - the last level the indexer processed
 * @param {number | undefined} head - the level the chain is at
 * @returns {string | null}
 */
export function lagText(indexed, head) {
  if (!(indexed > 0 && head > 0)) return null
  const blocks = head - indexed
  if (blocks < MIN_BLOCKS) return null

  const minutes = Math.round((blocks * BLOCK_TIME) / 60)
  if (minutes < 60) return `about ${minutes} minutes`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `about ${hours} ${hours === 1 ? 'hour' : 'hours'}`
  return `about ${Math.round(hours / 24)} days`
}
