import { useSyncExternalStore } from 'react'
import useSWR from 'swr'
import { lagText } from '@utils/indexer-lag.mjs'
import { fetchGraphQL } from './api'
import { getTzktLevels, subscribeTzktLevels } from './tzkt'

/**
 * Nodes run by different people, so one that is down or behind itself does not
 * hide that the indexer is.
 */
const NODES = [
  import.meta.env.VITE_TEZOS_RPC,
  'https://tcinfra.net/rpc/tezos/mainnet',
  'https://mainnet.smartpy.io',
]

async function fetchNodeLevel(node: string): Promise<number> {
  const res = await fetch(`${node}/chains/main/blocks/head/header`, {
    signal: AbortSignal.timeout(10_000),
  })
  return (await res.json()).level
}

/** The highest level any of the nodes is at. */
async function fetchChainLevel(): Promise<number> {
  const answers = await Promise.allSettled(NODES.map(fetchNodeLevel))
  return Math.max(
    ...answers.map((a) => (a.status === 'fulfilled' && a.value) || 0)
  )
}

async function fetchTeztokLag() {
  const [{ data }, head] = await Promise.all([
    fetchGraphQL('query LastLevel { last_level { payload } }', 'LastLevel', {}),
    fetchChainLevel(),
  ])
  return lagText(data?.last_level?.[0]?.payload?.filters?.level, head)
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
