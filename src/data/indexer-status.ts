import { useSyncExternalStore } from 'react'
import useSWR from 'swr'
import { lagText } from '@utils/indexer-lag.mjs'
import { fetchGraphQL } from './api'
import { getTzktLevels, subscribeTzktLevels } from './tzkt'

async function fetchTeztokLag() {
  const [{ data }, head] = await Promise.all([
    fetchGraphQL('query LastLevel { last_level { payload } }', 'LastLevel', {}),
    fetch(
      `${import.meta.env.VITE_TEZOS_RPC}/chains/main/blocks/head/header`
    ).then((res) => res.json()),
  ])
  return lagText(data?.last_level?.[0]?.payload?.filters?.level, head.level)
}

/**
 * How far the indexers are behind the chain, or null for one that keeps up or
 * could not be checked. TzKT is never asked: it tells its level with every
 * answer.
 */
export function useIndexerLag() {
  const { data: teztok = null } = useSWR('/indexer-lag', fetchTeztokLag, {
    refreshInterval: 5 * 60 * 1000,
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })
  const { level, known } = useSyncExternalStore(
    subscribeTzktLevels,
    getTzktLevels
  )
  return { teztok, tzkt: lagText(level, known) }
}
