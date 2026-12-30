// Swaps still open on the first hicetnunc marketplace. The indexer does not
// list them, so they come straight from the contract.

import useSWR from 'swr'
import { HEN_CONTRACT_FA2, MARKETPLACE_CONTRACT_V1 } from '@constants'
import { fetchGraphQL } from './api'
import { tzktFetch } from './tzkt'

const TZKT_API = import.meta.env.VITE_TZKT_API

export interface V1Swap {
  swap_id: string
  token_id: string
  amount: number
  /** in mutez, per edition */
  price: number
  /** The marketplace no longer has the editions, so cancelling fails. */
  missing: boolean
}

interface V1SwapToken {
  token_id: string
  name?: string
  mime_type?: string
  artifact_uri?: string
  display_uri?: string
  thumbnail_uri?: string
}

/** Open v1 swaps of a wallet, newest first. */
export function useV1Swaps(address?: string) {
  const { data, error, isLoading, mutate } = useSWR(
    address ? ['v1-swaps', address] : null,
    async () => {
      const rows = await tzktFetch<
        {
          key: string
          value: {
            objkt_id: string
            objkt_amount: string
            xtz_per_objkt: string
          }
        }[]
      >(
        `${TZKT_API}/v1/contracts/${MARKETPLACE_CONTRACT_V1}/bigmaps/swaps/keys` +
          `?active=true&value.issuer=${address}&sort.desc=id&limit=1000&select=key,value`
      )
      if (rows.length === 0) return []

      // The 2021 exploit took editions out of other people's swaps, and one
      // cancel that fails takes the whole batch down with it.
      const ids = [...new Set(rows.map(({ value }) => value.objkt_id))]
      const balances = await tzktFetch<{ tokenId: string; balance: string }[]>(
        `${TZKT_API}/v1/tokens/balances?account=${MARKETPLACE_CONTRACT_V1}` +
          `&token.contract=${HEN_CONTRACT_FA2}&token.tokenId.in=${ids.join()}` +
          `&limit=1000&select=token.tokenId as tokenId,balance`
      )
      const left = new Map(balances.map((b) => [b.tokenId, Number(b.balance)]))

      return rows.map(({ key, value }): V1Swap => {
        const amount = Number(value.objkt_amount)
        const held = left.get(value.objkt_id) ?? 0
        const missing = held < amount
        if (!missing) left.set(value.objkt_id, held - amount)
        return {
          swap_id: key,
          token_id: value.objkt_id,
          amount,
          price: Number(value.xtz_per_objkt),
          missing,
        }
      })
    },
    { revalidateOnFocus: false }
  )

  return {
    swaps: data || [],
    error,
    isLoading,
    /** Drop cancelled swaps without waiting for TzKT to catch up. */
    removeSwaps: (swap_ids: string[]) =>
      mutate(
        data?.filter((s) => !swap_ids.includes(s.swap_id)),
        {
          revalidate: false,
        }
      ),
  }
}

/** Names and images of the swapped tokens, by token id. */
export function useV1SwapTokens(swaps: V1Swap[]) {
  const ids = [...new Set(swaps.map((s) => s.token_id))]
  const { data } = useSWR(
    ids.length ? ['v1-swap-tokens', ids.join()] : null,
    async () => {
      const { data } = await fetchGraphQL(
        `query V1SwapTokens($ids: [String!]!) {
          tokens(
            where: {
              token_id: { _in: $ids }
              fa2_address: { _eq: "${HEN_CONTRACT_FA2}" }
            }
          ) {
            token_id
            name
            mime_type
            artifact_uri
            display_uri
            thumbnail_uri
          }
        }`,
        'V1SwapTokens',
        { ids }
      )
      return new Map<string, V1SwapToken>(
        data.tokens.map((t: V1SwapToken) => [t.token_id, t])
      )
    },
    { revalidateOnFocus: false, keepPreviousData: true }
  )
  return data
}
