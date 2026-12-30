import useSWR from 'swr'
import { request, gql } from 'graphql-request'
import { BaseTokenFieldsFragment } from '@data/api'
import { useLocalSettings } from '@context/localSettingsStore'
import { thumbnailOf } from '@utils/token'
import { tokenThumb } from './ipfs'
import { tokenKey } from './search'
import type { CurationContent, CurationToken } from './types'

const TOKENS_BY_REF = gql`
  ${BaseTokenFieldsFragment}
  query CurationTokens($conds: [tokens_bool_exp!]) {
    tokens(where: { _or: $conds }) {
      ...baseTokenFields
    }
  }
`

/** Fetch every token referenced by a curation. */
export async function fetchCurationTokens(
  refs: CurationToken[]
): Promise<any[]> {
  if (!refs.length) return []

  const conds = refs.map((r) => ({
    _and: [
      { fa2_address: { _eq: r.fa2_address } },
      { token_id: { _eq: r.token_id } },
    ],
  }))

  const data = await request(
    import.meta.env.VITE_TEIA_GRAPHQL_API,
    TOKENS_BY_REF,
    { conds }
  )

  const byRef = new Map<string, any>()
  for (const token of data.tokens ?? []) {
    byRef.set(`${token.fa2_address}:${token.token_id}`, token)
  }

  return refs
    .map((r) => byRef.get(`${r.fa2_address}:${r.token_id}`))
    .filter(Boolean)
    .map((token) => ({
      ...token,
      key: `${token.fa2_address}:${token.token_id}`,
    }))
}

export function useCurationTokens(refs: CurationToken[] | undefined) {
  const key = refs?.length
    ? `curations:tokens:${refs
        .map((r) => `${r.fa2_address}:${r.token_id}`)
        .join(',')}`
    : null
  return useSWR(key, () => fetchCurationTokens(refs as CurationToken[]), {
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
  })
}

const COVER_TOKEN_QUERY = gql`
  query CurationCoverToken($where: tokens_bool_exp!) {
    tokens(where: $where, limit: 1) {
      fa2_address
      token_id
      display_uri
      thumbnail_uri
      teia_meta {
        preview_uri
      }
    }
  }
`

const whereToken = (ref: CurationToken) => ({
  fa2_address: { _eq: ref.fa2_address },
  token_id: { _eq: ref.token_id },
})

/**
 * Picture of the token that is the cover of a curation: the one its
 * cover_thumbnail came from, else the first token. The stored cover_thumbnail
 * is the full size image, so it is only used when no token matches it.
 */
export function useCurationTokenCover(
  content: CurationContent | undefined
): string {
  const imgproxy = useLocalSettings((st) => st.imgproxy)
  const uri = content?.cover_thumbnail
  const refs = content?.tokens ?? []

  const { data: token, error } = useSWR(
    refs.length
      ? `curations:cover:${uri || tokenKey(refs[0])}:${refs.length}`
      : null,
    async () => {
      const where = uri
        ? {
            _or: refs.map(whereToken),
            _and: {
              _or: [
                { display_uri: { _eq: uri } },
                { thumbnail_uri: { _eq: uri } },
              ],
            },
          }
        : whereToken(refs[0])
      const data = await request(
        import.meta.env.VITE_TEIA_GRAPHQL_API,
        COVER_TOKEN_QUERY,
        { where }
      )
      return data.tokens?.[0] ?? null
    },
    { revalidateOnFocus: false, dedupingInterval: 60_000 }
  )

  if (token) return thumbnailOf(token, imgproxy)
  const isLoading = refs.length > 0 && token === undefined && !error
  return isLoading ? '' : tokenThumb(uri)
}
