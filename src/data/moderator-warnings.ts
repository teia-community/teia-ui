// Content warnings that the moderators added to works, because the artist had
// not set them when minting.

import useSWR from 'swr'
import useSettings from '@hooks/use-settings'
import {
  HEN_CONTRACT_FA2,
  METADATA_ACCESSIBILITY_HAZARDS_PHOTOSENS,
  METADATA_CONTENT_RATING_MATURE,
} from '@constants'
import { fetchGraphQL } from './api'

export type ContentWarning = 'NSFW' | 'photosensitive'

interface Token {
  token_id: string
  name?: string
  teia_meta?: {
    accessibility?: { hazards?: string[] }
    content_rating?: string
  }
}

interface ModerationLists {
  nsfwMap: Map<string, number>
  photosensitiveMap: Map<string, number>
}

export interface WarnedWork extends Token {
  warnings: ContentWarning[]
}

/** The warnings on a work that came from the moderators, not from the artist. */
export function moderatorWarnings(
  { token_id, teia_meta }: Token,
  { nsfwMap, photosensitiveMap }: ModerationLists
): ContentWarning[] {
  const warnings: ContentWarning[] = []
  if (
    nsfwMap.get(token_id) === 1 &&
    teia_meta?.content_rating !== METADATA_CONTENT_RATING_MATURE
  ) {
    warnings.push('NSFW')
  }
  if (
    photosensitiveMap.get(token_id) === 1 &&
    !teia_meta?.accessibility?.hazards?.includes(
      METADATA_ACCESSIBILITY_HAZARDS_PHOTOSENS
    )
  ) {
    warnings.push('photosensitive')
  }
  return warnings
}

const YEAR = 365 * 24 * 60 * 60 * 1000

/**
 * Works a wallet minted in the last year that got a warning, newest first.
 * Older ones are left out: the artist can't do anything about those anymore.
 */
export function useRecentlyWarnedWorks(address?: string): WarnedWork[] {
  const { nsfwMap, photosensitiveMap } = useSettings() as ModerationLists
  const { data } = useSWR(
    address ? ['recent-mints', address] : null,
    async () => {
      const { data } = await fetchGraphQL(
        `query RecentMints($address: String!, $since: timestamptz!) {
          tokens(
            where: {
              artist_address: { _eq: $address }
              fa2_address: { _eq: "${HEN_CONTRACT_FA2}" }
              editions: { _gt: "0" }
              minted_at: { _gt: $since }
            }
            order_by: { minted_at: desc }
          ) {
            token_id
            name
            teia_meta {
              accessibility
              content_rating
            }
          }
        }`,
        'RecentMints',
        { address, since: new Date(Date.now() - YEAR).toISOString() }
      )
      return (data?.tokens || []) as Token[]
    },
    { revalidateOnFocus: false }
  )

  if (!data || !nsfwMap || !photosensitiveMap) return []

  return data
    .map((token) => ({
      ...token,
      warnings: moderatorWarnings(token, { nsfwMap, photosensitiveMap }),
    }))
    .filter(({ warnings }) => warnings.length > 0)
}
