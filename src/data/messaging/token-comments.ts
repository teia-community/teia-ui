/**
 * SWR hooks for token_comments data via TzKT events and bigmap reads.
 *
 * Mirrors poll-comments. The topic for token comments is the pair
 * (fa2_address, token_id). Each comment carries both, so events are
 * filtered with both keys and the SWR cache key includes both.
 */
import { useMemo } from 'react'
import useSWR from 'swr'
import {
  toLatestIds,
  type NotificationActivity,
} from './notification-activity'
import { bytesToString } from '@taquito/utils'
import { TOKEN_COMMENTS_CONTRACT } from '@constants'
import { fetchAllEvents, fetchBigMapValue, fetchBigMapValuesBulk } from './api'
import { fetchMsgIpfsJson } from './ipfs'
import { postDocument } from '@utils/documents.mjs'
import { fetchGraphQL } from '@data/api'
import type {
  TokenComment,
  TokenCommentPostedEvent,
  TokenCommentVersion,
  TzktEvent,
} from './token-comments-types'

const CONTRACT = TOKEN_COMMENTS_CONTRACT

function decodeBytes(hex: string | null | undefined): string {
  try {
    return hex ? bytesToString(hex) : ''
  } catch {
    return ''
  }
}

interface TokenCommentBigmapRow {
  fa2_address: string
  token_id: string
  sender: string
  content: string
  parent_id: string | null
  hidden: boolean
  timestamp: string
  version: string
}

async function parseComment(
  event: TzktEvent<TokenCommentPostedEvent>,
  row: TokenCommentBigmapRow
): Promise<TokenComment> {
  const p = event.payload
  const raw = decodeBytes(row.content)
  const isIpfs = raw.startsWith('ipfs://')
  let parsed: ReturnType<typeof postDocument> = null

  try {
    if (isIpfs) {
      const json = await fetchMsgIpfsJson<unknown>(raw)
      parsed = postDocument(json, 'teia-token-comment')
    } else if (raw) {
      const json = JSON.parse(raw)
      parsed = postDocument(json, 'teia-token-comment')
    }
  } catch (e) {
    console.warn(`Failed to parse token comment #${p.comment_id}:`, e)
  }

  return {
    id: p.comment_id,
    fa2Address: row.fa2_address,
    tokenId: row.token_id,
    sender: row.sender,
    parentId: row.parent_id,
    timestamp: row.timestamp ?? p.timestamp,
    hidden: Boolean(row.hidden),
    content: parsed?.content ?? raw,
    isIpfs,
    version: parseInt(row.version ?? '1') || 1,
  }
}

/** What a count needs: id, parent and hidden flag, no comment text. */
interface CommentFlags {
  id: string
  parentId: string | null
  hidden: boolean
}

/**
 * Comment flags for the comments matching `params` (oldest first), read from
 * the events and the comments bigmap only: no IPFS reads, so a count stays
 * one or two TzKT requests however many comments there are.
 */
async function fetchCommentFlags(
  params: Record<string, string>
): Promise<CommentFlags[]> {
  const posted = await fetchAllEvents<TokenCommentPostedEvent>(
    CONTRACT,
    'comment_posted',
    params
  )
  const rows = await fetchBigMapValuesBulk<TokenCommentBigmapRow>(
    CONTRACT,
    'comments',
    posted.map((e) => e.payload.comment_id)
  )
  const flags: CommentFlags[] = []
  for (const e of posted) {
    const row = rows.get(e.payload.comment_id)
    if (row) {
      flags.push({
        id: e.payload.comment_id,
        parentId: row.parent_id,
        hidden: Boolean(row.hidden),
      })
    }
  }
  return flags
}

/**
 * How many comments a token's thread shows: the same rule as buildTree in
 * TokenComments.jsx (hidden comments and replies under them are left out).
 */
export function countVisibleComments(comments: CommentFlags[]): number {
  const hiddenIds = new Set<string>()
  for (const c of comments) if (c.hidden) hiddenIds.add(c.id)
  let visible = 0
  for (const c of comments) {
    if (c.hidden) continue
    if (c.parentId && hiddenIds.has(c.parentId)) {
      hiddenIds.add(c.id)
      continue
    }
    visible += 1
  }
  return visible
}

/** Visible comment count for a token, for the Comments tab badge. */
export function useTokenCommentCount(
  fa2Address: string | undefined,
  tokenId: string | undefined
) {
  const enabled = Boolean(fa2Address) && Boolean(tokenId) && Boolean(CONTRACT)
  return useSWR<number>(
    enabled
      ? `msg:token-comment-count:${CONTRACT}:${fa2Address}:${tokenId}`
      : null,
    async () =>
      countVisibleComments(
        await fetchCommentFlags({
          'payload.fa2_address': fa2Address as string,
          'payload.token_id': tokenId as string,
        })
      ),
    { revalidateOnFocus: false, dedupingInterval: 15_000 }
  )
}

/** Count of an address's comments that are not hidden, for the profile badge. */
export function useUserCommentCount(address: string | undefined) {
  const enabled = Boolean(address) && Boolean(CONTRACT)
  return useSWR<number>(
    enabled ? `msg:user-comment-count:${CONTRACT}:${address}` : null,
    async () =>
      (await fetchCommentFlags({ 'payload.sender': address as string })).filter(
        (c) => !c.hidden
      ).length,
    { revalidateOnFocus: false, dedupingInterval: 30_000 }
  )
}

/**
 * Load all comments for a (fa2_address, token_id). Ascending (oldest first).
 */
export function useTokenComments(
  fa2Address: string | undefined,
  tokenId: string | undefined
) {
  const enabled = Boolean(fa2Address) && Boolean(tokenId) && Boolean(CONTRACT)
  return useSWR(
    enabled ? `msg:token-comments:${CONTRACT}:${fa2Address}:${tokenId}` : null,
    async () => {
      if (!fa2Address || !tokenId) return [] as TokenComment[]

      const posted = await fetchAllEvents<TokenCommentPostedEvent>(
        CONTRACT,
        'comment_posted',
        {
          'payload.fa2_address': fa2Address,
          'payload.token_id': tokenId,
        }
      )

      const ids = posted.map((e) => e.payload.comment_id)
      const rows = await fetchBigMapValuesBulk<TokenCommentBigmapRow>(
        CONTRACT,
        'comments',
        ids
      )

      const comments = await Promise.all(
        posted
          .filter((e) => rows.has(e.payload.comment_id))
          .map((e) => parseComment(e, rows.get(e.payload.comment_id)!))
      )
      return comments
    },
    { revalidateOnFocus: false, dedupingInterval: 15_000 }
  )
}

/**
 * Load all comments posted by a given address, across all tokens.
 * Sorted newest-first for the profile Comments tab.
 */
export function useUserComments(address: string | undefined) {
  const enabled = Boolean(address) && Boolean(CONTRACT)
  return useSWR(
    enabled ? `msg:user-comments:${CONTRACT}:${address}` : null,
    async () => {
      if (!address) return [] as TokenComment[]

      const posted = await fetchAllEvents<TokenCommentPostedEvent>(
        CONTRACT,
        'comment_posted',
        { 'payload.sender': address }
      )

      const ids = posted.map((e) => e.payload.comment_id)
      const rows = await fetchBigMapValuesBulk<TokenCommentBigmapRow>(
        CONTRACT,
        'comments',
        ids
      )

      const comments = await Promise.all(
        posted
          .filter((e) => rows.has(e.payload.comment_id))
          .map((e) => parseComment(e, rows.get(e.payload.comment_id)!))
      )
      // Newest first for the profile view
      return comments.reverse()
    },
    { revalidateOnFocus: false, dedupingInterval: 30_000 }
  )
}

interface TokenCommentHistoryRow {
  fa2_address: string
  token_id: string
  sender: string
  content: string
  parent_id: string | null
  timestamp: string
}

/**
 * Load archived prior versions of a token comment from the
 * `comment_history` bigmap. Only loads when version > 1.
 *
 * The bigmap key is `pair[nat, nat]` (comment_id, version), encoded by
 * TzKT as `{nat_0, nat_1}`.
 */
export function useCommentHistory(
  commentId: string | undefined,
  version: number
) {
  const enabled = Boolean(commentId) && version > 1 && Boolean(CONTRACT)
  return useSWR<TokenCommentVersion[]>(
    enabled
      ? `msg:token-comments-history:${CONTRACT}:${commentId}:${version}`
      : null,
    async () => {
      const url = new URL(
        `${
          import.meta.env.VITE_TZKT_API
        }/v1/contracts/${CONTRACT}/bigmaps/comment_history/keys`
      )
      url.searchParams.set('active', 'true')
      url.searchParams.set('key.nat_0', String(commentId))
      url.searchParams.set('select', 'key,value')
      url.searchParams.set('limit', String(Math.max(version - 1, 1)))

      const res = await fetch(url.toString())
      if (!res.ok) throw new Error(`TzKT error: ${res.status}`)
      const rows: {
        key: { nat_0: string; nat_1: string }
        value: TokenCommentHistoryRow
      }[] = await res.json()

      const versions: TokenCommentVersion[] = await Promise.all(
        rows.map(async (row) => {
          const v = row.key.nat_1
          const raw = decodeBytes(row.value.content)
          const isIpfs = raw.startsWith('ipfs://')
          let content = raw
          try {
            if (isIpfs) {
              const json = await fetchMsgIpfsJson<unknown>(raw)
              content = postDocument(json, 'teia-token-comment')?.content ?? raw
            } else if (raw) {
              const json = JSON.parse(raw)
              content = postDocument(json, 'teia-token-comment')?.content ?? raw
            }
          } catch (e) {
            console.warn(
              `Failed to parse history v${v} of token comment #${commentId}:`,
              e
            )
          }
          return {
            version: parseInt(String(v)) || 0,
            timestamp: row.value.timestamp,
            content,
            isIpfs,
          }
        })
      )

      return versions.sort((a, b) => b.version - a.version)
    },
    { revalidateOnFocus: false, dedupingInterval: 60_000 }
  )
}

/**
 * Returns a map of "fa2_address:token_id" -> maxCommentId for comments on
 * tokens the viewer created (excluding their own comments). Compared against
 * read state to compute unread token comments in the notifications center.
 */
export function useMyTokenNotificationActivity(
  viewerAddress: string | undefined
) {
  return useSWR<Record<string, NotificationActivity>>(
    viewerAddress && CONTRACT
      ? `msg:token-notify-map:${CONTRACT}:${viewerAddress}`
      : null,
    async () => {
      if (!viewerAddress) return {}

      // NOTE: scans the full comment_posted history on every load. Fine at
      // current volume; revisit with a cursor / server-side filter as the
      // comment history grows.
      const posted = await fetchAllEvents<TokenCommentPostedEvent>(
        CONTRACT,
        'comment_posted'
      )

      const myCommentIds = new Set<string>()
      for (const e of posted) {
        if (e.payload.sender === viewerAddress) {
          myCommentIds.add(e.payload.comment_id)
        }
      }

      const result = await fetchGraphQL(
        `query MyTokenIds($addr: String!) {
           tokens(
             where: { artist_address: { _eq: $addr } }
             limit: 10000
           ) { token_id fa2_address }
         }`,
        'MyTokenIds',
        { addr: viewerAddress }
      )
      const myTokenKeys = new Set<string>()
      for (const t of result?.data?.tokens ?? []) {
        myTokenKeys.add(`${t.fa2_address}:${t.token_id}`)
      }

      const maxByToken: Record<string, NotificationActivity> = {}
      for (const e of posted) {
        if (e.payload.sender === viewerAddress) continue
        const cid = parseInt(e.payload.comment_id, 10)
        const tokenKey = `${e.payload.fa2_address}:${e.payload.token_id}`
        const isOnMyToken = myTokenKeys.has(tokenKey)
        const isReplyToMe =
          e.payload.parent_id && myCommentIds.has(e.payload.parent_id)
        if (
          (isOnMyToken || isReplyToMe) &&
          cid > (maxByToken[tokenKey]?.id ?? 0)
        ) {
          maxByToken[tokenKey] = {
            id: cid,
            timestamp: e.payload.timestamp ?? e.timestamp,
          }
        }
      }
      return maxByToken
    },
    { revalidateOnFocus: false, dedupingInterval: 30_000 }
  )
}

/**
 * Just the comment ids, for the unread comparison. Shares a cache key with
 * useMyTokenNotificationActivity, so asking for both costs one scan.
 */
export function useMyTokenNotifications(viewerAddress: string | undefined) {
  const swr = useMyTokenNotificationActivity(viewerAddress)
  const data = useMemo(() => toLatestIds(swr.data), [swr.data])
  return { ...swr, data }
}

/**
 * Check whether an address is on the token_comments contract's ban list.
 * The ban list is contract-wide (not per-token), so this matches the
 * poll-comments shape.
 */
export function useIsBanned(address: string | undefined) {
  return useSWR<boolean>(
    address && CONTRACT
      ? `msg:token-comments-banned:${CONTRACT}:${address}`
      : null,
    async () => {
      if (!address) return false
      const row = await fetchBigMapValue<unknown>(CONTRACT, 'banned', address)
      return row !== null
    },
    { revalidateOnFocus: false, dedupingInterval: 60_000 }
  )
}

/**
 * Batched lookup of (alias, identicon) for a set of addresses.
 *
 * Same shape as poll-comments useUserProfiles, will move to a shared
 * location when we extract the messaging UI.
 */
interface UserProfile {
  alias?: string
  logo?: string
}

interface TeiaUserRow {
  user_address: string
  name?: string | null
  metadata?: { data?: { identicon?: string | null } | null } | null
}

export function useUserProfiles(addresses: string[]) {
  const unique = [...new Set((addresses ?? []).filter(Boolean))].sort()
  return useSWR<Record<string, UserProfile>>(
    unique.length > 0 ? `teia-user-profiles:${unique.join(',')}` : null,
    async () => {
      const result = await fetchGraphQL(
        `query CommentAuthors($addresses: [String!]!) {
           teia_users(where: { user_address: { _in: $addresses } }) {
             user_address
             name
             metadata { data }
           }
         }`,
        'CommentAuthors',
        { addresses: unique }
      )
      const out: Record<string, UserProfile> = {}
      for (const row of (result?.data?.teia_users ?? []) as TeiaUserRow[]) {
        out[row.user_address] = {
          alias: row.name ?? undefined,
          logo: row.metadata?.data?.identicon ?? undefined,
        }
      }
      return out
    },
    { revalidateOnFocus: false, dedupingInterval: 60_000 }
  )
}
