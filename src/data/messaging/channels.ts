/**
 * SWR hooks for channels_v2 data via TzKT events and bigmap reads.
 *
 * Channels support three access modes (unrestricted, allowlist, closed),
 * DMs (closed channels with kind='dm'), edit history, and hide/moderation.
 */
import useSWR from 'swr'
import { useCallback, useMemo, useRef, useState } from 'react'
import { bytesToString } from '@taquito/utils'
import { CHANNELS_V2_CONTRACT } from '@constants'
import {
  fetchAllEvents,
  fetchEventsPage,
  fetchBigMapValue,
  fetchBigMapValuesBulk,
} from './api'
import { fetchMsgIpfsJson } from './ipfs'
import { channelDocument, postDocument } from '@utils/documents.mjs'
import type {
  ChannelCreatedEvent,
  ChannelConfiguredEvent,
  ChannelHiddenEvent,
  ChannelUpdatedEvent,
  ChannelAdminsUpdatedEvent,
  MessagePostedEvent,
  MessageDeletedEvent,
  ChannelMetadata,
  ChannelAccessMode,
  ChannelMessageVersion,
  MessageBigmapRow,
  MessageHistoryRow,
  TzktEvent,
} from './channel-types'

const CONTRACT = CHANNELS_V2_CONTRACT
const MESSAGE_PAGE_SIZE = 50

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function decodeBytes(hex: string | null | undefined): string {
  try {
    return hex ? bytesToString(hex) : ''
  } catch {
    return ''
  }
}

// IPFS documents never change, so a channel's metadata is fetched once per
// session, and at most a few at a time: an inbox can hold thousands of DMs.
const METADATA_CONCURRENCY = 6
const metadataCache = new Map<string, Promise<ChannelMetadata>>()
let metadataActive = 0
const metadataQueue: (() => void)[] = []

async function withMetadataSlot<T>(task: () => Promise<T>): Promise<T> {
  if (metadataActive >= METADATA_CONCURRENCY) {
    await new Promise<void>((resolve) => metadataQueue.push(resolve))
  }
  metadataActive++
  try {
    return await task()
  } finally {
    metadataActive--
    metadataQueue.shift()?.()
  }
}

export function resolveMetadata(
  metadataHex: string | null | undefined,
  channelId: string
): Promise<ChannelMetadata> {
  const uri = decodeBytes(metadataHex)
  const key = `${uri}|${channelId}`
  let cached = metadataCache.get(key)
  if (!cached) {
    cached = withMetadataSlot(() => fetchMetadata(uri, channelId))
    metadataCache.set(key, cached)
  }
  return cached
}

/**
 * A DM, recognised from chain data alone: closed, metadata never updated, and
 * exactly one admin other than its creator (how startDm creates one). Its
 * metadata is the two participants, so the IPFS document is not needed for
 * inbox lists; the channel page still reads it.
 */
export function dmParticipants(
  creator: string,
  admins: Set<string> | undefined,
  accessMode: ChannelAccessMode,
  metadataUpdated: boolean
): [string, string] | null {
  if (accessMode !== 'closed' || metadataUpdated || !admins) return null
  if (admins.size !== 1) return null
  const [peer] = [...admins]
  return peer && peer !== creator ? [creator, peer] : null
}

/**
 * Who is in a DM comes from the chain: its document is whatever the creator
 * wrote. One that is not a closed channel between two people is a channel.
 */
function checkDm(
  metadata: ChannelMetadata,
  creator: string,
  admins: Set<string> | undefined,
  accessMode: ChannelAccessMode
): ChannelMetadata {
  if (metadata.kind !== 'dm') return metadata
  const others = [...(admins ?? [])].filter((a) => a !== creator)
  return accessMode === 'closed' && others.length <= 1
    ? { ...metadata, participants: [creator, ...others] }
    : { ...metadata, kind: 'channel', participants: undefined }
}

function dmMetadata(participants: [string, string]): ChannelMetadata {
  return {
    type: 'teia-channel',
    version: 1,
    kind: 'dm',
    name: `DM with ${participants[1].slice(0, 8)}…`,
    description: '',
    participants,
  }
}

async function fetchMetadata(
  uri: string,
  channelId: string
): Promise<ChannelMetadata> {
  if (uri.startsWith('ipfs://')) {
    try {
      return channelDocument(
        await fetchMsgIpfsJson(uri),
        channelId
      ) as ChannelMetadata
    } catch (e) {
      console.warn(`Failed to fetch metadata for channel #${channelId}:`, e)
      // Not cached, so a later list retries it.
      metadataCache.delete(`${uri}|${channelId}`)
    }
  }
  return {
    type: 'teia-channel',
    version: 1,
    kind: 'channel',
    name: `Channel #${channelId}`,
    description: '',
  }
}

async function parseMessage(
  event: TzktEvent<MessagePostedEvent>,
  row: MessageBigmapRow
) {
  const p = event.payload
  const raw = decodeBytes(row.content)
  const isIpfs = raw.startsWith('ipfs://')
  let parsed: ReturnType<typeof postDocument> = null

  try {
    if (isIpfs) {
      const json = await fetchMsgIpfsJson<unknown>(raw)
      parsed = postDocument(json, 'teia-channel-message')
    } else if (raw) {
      const json = JSON.parse(raw)
      parsed = postDocument(json, 'teia-channel-message')
    }
  } catch (e) {
    console.warn(`Failed to parse message #${p.message_id}:`, e)
  }

  return {
    id: p.message_id,
    channelId: p.channel_id,
    sender: row.sender,
    parentId: row.parent_id,
    timestamp: row.timestamp ?? p.timestamp,
    hidden: Boolean(row.hidden),
    version: parseInt(row.version ?? '1') || 1,
    content: parsed?.content ?? raw,
    embeds: parsed?.embeds ?? [],
    isIpfs,
  }
}

export function accessModeFromMichelson(
  variant: Record<string, unknown> | undefined
): ChannelAccessMode {
  if (!variant) return 'unrestricted'
  return (Object.keys(variant)[0] as ChannelAccessMode) ?? 'unrestricted'
}

function adminsByChannelFrom(
  created: TzktEvent<ChannelCreatedEvent>[],
  adminsUpdated: TzktEvent<ChannelAdminsUpdatedEvent>[]
): Record<string, Set<string>> {
  const adminsByChannel: Record<string, Set<string>> = {}
  for (const e of created) {
    const cid = e.payload.channel_id
    if (!adminsByChannel[cid]) adminsByChannel[cid] = new Set()
    for (const a of e.payload.admins ?? []) adminsByChannel[cid].add(a)
  }
  for (const e of adminsUpdated) {
    const cid = e.payload.channel_id
    if (!adminsByChannel[cid]) adminsByChannel[cid] = new Set()
    for (const a of e.payload.to_add ?? []) adminsByChannel[cid].add(a)
    for (const a of e.payload.to_remove ?? []) adminsByChannel[cid].delete(a)
  }
  return adminsByChannel
}

// ---------------------------------------------------------------------------
// Public channel list (drops DMs and hidden channels)
// ---------------------------------------------------------------------------

export function useChannelList() {
  return useSWR(
    `msg:channel-list:${CONTRACT}`,
    async () => {
      const [created, configured, updated, hidden, adminsUpdated] =
        await Promise.all([
          fetchAllEvents<ChannelCreatedEvent>(CONTRACT, 'channel_created'),
          fetchAllEvents<ChannelConfiguredEvent>(
            CONTRACT,
            'channel_configured'
          ),
          fetchAllEvents<ChannelUpdatedEvent>(CONTRACT, 'channel_updated'),
          fetchAllEvents<ChannelHiddenEvent>(CONTRACT, 'channel_hidden_set'),
          fetchAllEvents<ChannelAdminsUpdatedEvent>(
            CONTRACT,
            'channel_admins_updated'
          ),
        ])
      const adminsByChannel = adminsByChannelFrom(created, adminsUpdated)

      const hiddenIds = new Set<string>()
      for (const e of hidden) {
        if (e.payload.hidden) hiddenIds.add(e.payload.channel_id)
        else hiddenIds.delete(e.payload.channel_id)
      }

      const latestConfig: Record<string, ChannelConfiguredEvent> = {}
      for (const e of configured) {
        latestConfig[e.payload.channel_id] = e.payload
      }

      const latestMetadataUri: Record<string, string> = {}
      for (const e of updated) {
        latestMetadataUri[e.payload.channel_id] = e.payload.metadata_uri
      }

      // DMs are dropped before any IPFS read: there can be thousands of them.
      const visible = created.filter((e) => {
        const p = e.payload
        if (hiddenIds.has(p.channel_id)) return false
        const accessMode = accessModeFromMichelson(
          latestConfig[p.channel_id]?.access_mode ?? p.access_mode
        )
        return !dmParticipants(
          p.creator,
          adminsByChannel[p.channel_id],
          accessMode,
          p.channel_id in latestMetadataUri
        )
      })

      const items = await Promise.all(
        visible.reverse().map(async (event) => {
          const p = event.payload
          const config = latestConfig[p.channel_id]
          const accessMode = accessModeFromMichelson(
            config?.access_mode ?? p.access_mode
          )
          const metadataUri = latestMetadataUri[p.channel_id] ?? p.metadata_uri
          const metadata = await resolveMetadata(metadataUri, p.channel_id)

          return {
            id: p.channel_id,
            creator: p.creator,
            createdAt: p.timestamp,
            metadata,
            accessMode,
            merkleRoot: config?.merkle_root ?? p.merkle_root ?? null,
            merkleUri: decodeBytes(config?.merkle_uri ?? p.merkle_uri) || null,
          }
        })
      )

      return items.filter((c) => c.metadata.kind !== 'dm')
    },
    { revalidateOnFocus: false, dedupingInterval: 30_000 }
  )
}

export type ChannelListItem = NonNullable<
  ReturnType<typeof useChannelList>['data']
>[number]

// ---------------------------------------------------------------------------
// Inbox: channels I created or am currently admin of (DMs + channels)
// ---------------------------------------------------------------------------

export function useMyInbox(viewerAddress: string | undefined) {
  return useSWR(
    viewerAddress ? `msg:inbox:${CONTRACT}:${viewerAddress}` : null,
    async () => {
      if (!viewerAddress) return []

      const [created, adminsUpdated, hidden, configured, updated] =
        await Promise.all([
          fetchAllEvents<ChannelCreatedEvent>(CONTRACT, 'channel_created'),
          fetchAllEvents<ChannelAdminsUpdatedEvent>(
            CONTRACT,
            'channel_admins_updated'
          ),
          fetchAllEvents<ChannelHiddenEvent>(CONTRACT, 'channel_hidden_set'),
          fetchAllEvents<ChannelConfiguredEvent>(
            CONTRACT,
            'channel_configured'
          ),
          fetchAllEvents<ChannelUpdatedEvent>(CONTRACT, 'channel_updated'),
        ])

      const hiddenIds = new Set<string>()
      for (const e of hidden) {
        if (e.payload.hidden) hiddenIds.add(e.payload.channel_id)
        else hiddenIds.delete(e.payload.channel_id)
      }

      const adminsByChannel = adminsByChannelFrom(created, adminsUpdated)

      const latestConfig: Record<string, ChannelConfiguredEvent> = {}
      for (const e of configured) {
        latestConfig[e.payload.channel_id] = e.payload
      }

      const latestMetadataUri: Record<string, string> = {}
      for (const e of updated) {
        latestMetadataUri[e.payload.channel_id] = e.payload.metadata_uri
      }

      const myChannels = created.filter((e) => {
        const cid = e.payload.channel_id
        if (hiddenIds.has(cid)) return false
        if (e.payload.creator === viewerAddress) return true
        return adminsByChannel[cid]?.has(viewerAddress) ?? false
      })

      return Promise.all(
        myChannels.reverse().map(async (event) => {
          const p = event.payload
          const config = latestConfig[p.channel_id]
          const accessMode = accessModeFromMichelson(
            config?.access_mode ?? p.access_mode
          )
          const metadataUri = latestMetadataUri[p.channel_id] ?? p.metadata_uri
          // DMs come from chain data; only real channels read IPFS (cached,
          // a few at a time).
          const dm = dmParticipants(
            p.creator,
            adminsByChannel[p.channel_id],
            accessMode,
            p.channel_id in latestMetadataUri
          )
          const metadata = dm
            ? dmMetadata(dm)
            : checkDm(
                await resolveMetadata(metadataUri, p.channel_id),
                p.creator,
                adminsByChannel[p.channel_id],
                accessMode
              )
          return {
            id: p.channel_id,
            creator: p.creator,
            createdAt: p.timestamp,
            metadata,
            accessMode,
            merkleRoot: config?.merkle_root ?? p.merkle_root ?? null,
            merkleUri: decodeBytes(config?.merkle_uri ?? p.merkle_uri) || null,
            isCreator: p.creator === viewerAddress,
            isAdmin: adminsByChannel[p.channel_id]?.has(viewerAddress) ?? false,
          }
        })
      )
    },
    { revalidateOnFocus: false, dedupingInterval: 15_000 }
  )
}

export type InboxItem = NonNullable<
  ReturnType<typeof useMyInbox>['data']
>[number]

/**
 * Find an existing DM in the inbox with a given peer, or null. Shared by the
 * profile / token "Message" buttons and the DM modal.
 */
export function findDmWith(
  inbox: InboxItem[] | undefined,
  peerAddress: string | undefined
): InboxItem | null {
  if (!inbox || !peerAddress) return null
  return (
    inbox.find(
      (c) =>
        c.metadata.kind === 'dm' &&
        (c.metadata.participants ?? []).includes(peerAddress)
    ) ?? null
  )
}

// ---------------------------------------------------------------------------
// Single channel
// ---------------------------------------------------------------------------

export function useChannel(channelId: string | undefined) {
  return useSWR(
    channelId ? `msg:channel:${CONTRACT}:${channelId}` : null,
    async () => {
      if (!channelId) return null
      const raw = await fetchBigMapValue<Record<string, unknown>>(
        CONTRACT,
        'channels',
        channelId
      )
      if (!raw) return null

      const metadataHex = (raw.metadata_uri as string) ?? ''
      const metadata = await resolveMetadata(metadataHex, channelId)

      const merkleUriDecoded = raw.merkle_uri
        ? decodeBytes(raw.merkle_uri as string)
        : ''
      let merkleUsers: string[] | undefined
      if (merkleUriDecoded.startsWith('ipfs://')) {
        try {
          merkleUsers = await fetchMsgIpfsJson<string[]>(merkleUriDecoded)
        } catch (e) {
          console.warn(
            `Failed to fetch merkle list for channel #${channelId}:`,
            e
          )
        }
      }

      return {
        id: channelId,
        creator: raw.creator as string,
        metadata,
        accessMode: accessModeFromMichelson(
          raw.access_mode as Record<string, unknown>
        ),
        merkleUsers,
        merkleRoot: (raw.merkle_root as string) ?? null,
        merkleUri: merkleUriDecoded || null,
        hidden: Boolean(raw.hidden),
        messageCount: Number(raw.message_count ?? 0),
        createdAt: (raw.timestamp as string) ?? null,
        raw,
      }
    },
    { revalidateOnFocus: false, dedupingInterval: 15_000 }
  )
}

export type ChannelDetail = NonNullable<
  NonNullable<ReturnType<typeof useChannel>['data']>
>

// ---------------------------------------------------------------------------
// Messages (paginated, newest first)
// ---------------------------------------------------------------------------

export function useChannelMessages(channelId: string | undefined) {
  const offsetRef = useRef(0)
  const hasMoreRef = useRef(false)
  const [hasMore, setHasMore] = useState(false)
  const deletedIdsRef = useRef<Set<string>>(new Set())
  const isLoadingMoreRef = useRef(false)

  const cacheKey = channelId
    ? `msg:channel-messages:${CONTRACT}:${channelId}`
    : null

  const swrResult = useSWR(
    cacheKey,
    async () => {
      offsetRef.current = 0
      deletedIdsRef.current = new Set()

      const deleted = await fetchAllEvents<MessageDeletedEvent>(
        CONTRACT,
        'message_deleted',
        { 'payload.channel_id': channelId! }
      )
      deletedIdsRef.current = new Set(deleted.map((e) => e.payload.message_id))

      const posted = await fetchEventsPage<MessagePostedEvent>(
        CONTRACT,
        'message_posted',
        { 'payload.channel_id': channelId! },
        { limit: MESSAGE_PAGE_SIZE, offset: 0, sort: 'desc' }
      )

      const more = posted.length === MESSAGE_PAGE_SIZE
      hasMoreRef.current = more
      setHasMore(more)
      offsetRef.current = posted.length

      const visible = posted.filter(
        (e) => !deletedIdsRef.current.has(e.payload.message_id)
      )

      const ids = visible.map((e) => e.payload.message_id)
      const rows = await fetchBigMapValuesBulk<MessageBigmapRow>(
        CONTRACT,
        'messages',
        ids
      )

      const messages = await Promise.all(
        visible
          .filter((e) => rows.has(e.payload.message_id))
          .map((e) => parseMessage(e, rows.get(e.payload.message_id)!))
      )
      return messages.reverse()
    },
    { revalidateOnFocus: false, dedupingInterval: 15_000 }
  )

  const loadMore = useCallback(async () => {
    if (!channelId || !hasMoreRef.current || isLoadingMoreRef.current) return
    isLoadingMoreRef.current = true

    try {
      const posted = await fetchEventsPage<MessagePostedEvent>(
        CONTRACT,
        'message_posted',
        { 'payload.channel_id': channelId },
        { limit: MESSAGE_PAGE_SIZE, offset: offsetRef.current, sort: 'desc' }
      )

      const more = posted.length === MESSAGE_PAGE_SIZE
      hasMoreRef.current = more
      setHasMore(more)
      offsetRef.current += posted.length

      const visible = posted.filter(
        (e) => !deletedIdsRef.current.has(e.payload.message_id)
      )
      const ids = visible.map((e) => e.payload.message_id)
      const rows = await fetchBigMapValuesBulk<MessageBigmapRow>(
        CONTRACT,
        'messages',
        ids
      )
      const older = await Promise.all(
        visible
          .filter((e) => rows.has(e.payload.message_id))
          .map((e) => parseMessage(e, rows.get(e.payload.message_id)!))
      )
      const olderSorted = older.reverse()

      swrResult.mutate((current) => [...olderSorted, ...(current ?? [])], {
        revalidate: false,
      })
    } finally {
      isLoadingMoreRef.current = false
    }
  }, [channelId, swrResult])

  return {
    ...swrResult,
    loadMore,
    hasMore,
  }
}

export type ParsedChannelMessage = Awaited<ReturnType<typeof parseMessage>>

// ---------------------------------------------------------------------------
// Message edit history
// ---------------------------------------------------------------------------

export function useMessageHistory(
  messageId: string | undefined,
  version: number
) {
  const shouldFetch = Boolean(messageId) && version > 1 && Boolean(CONTRACT)
  return useSWR<ChannelMessageVersion[]>(
    shouldFetch
      ? `msg:channel-message-history:${CONTRACT}:${messageId}:${version}`
      : null,
    async () => {
      const url = new URL(
        `${
          import.meta.env.VITE_TZKT_API
        }/v1/contracts/${CONTRACT}/bigmaps/message_history/keys`
      )
      url.searchParams.set('active', 'true')
      url.searchParams.set('key.nat_0', String(messageId))
      url.searchParams.set('select', 'key,value')
      url.searchParams.set('limit', String(Math.max(version - 1, 1)))

      const res = await fetch(url.toString())
      if (!res.ok) throw new Error(`TzKT error: ${res.status}`)
      const rows: {
        key: { nat_0: string; nat_1: string }
        value: MessageHistoryRow
      }[] = await res.json()

      const versions: ChannelMessageVersion[] = await Promise.all(
        rows.map(async (row) => {
          const v = row.key.nat_1
          const raw = decodeBytes(row.value.content)
          const isIpfs = raw.startsWith('ipfs://')
          let content = raw
          try {
            if (isIpfs) {
              const json = await fetchMsgIpfsJson<unknown>(raw)
              content = postDocument(json, 'teia-channel-message')?.content ?? raw
            } else if (raw) {
              const json = JSON.parse(raw)
              content = postDocument(json, 'teia-channel-message')?.content ?? raw
            }
          } catch (e) {
            console.warn(
              `Failed to parse history v${v} of message #${messageId}:`,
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

// ---------------------------------------------------------------------------
// Latest message per channel (for unread tracking and activity sorting)
// ---------------------------------------------------------------------------

/**
 * Latest message id + timestamp for every channel, from one shared fetch of
 * all message_posted events (cached under a single contract-wide SWR key).
 */
/**
 * The latest message in each channel.
 *
 * With a `viewerAddress`, the viewer's own messages are skipped, which is what
 * a notification wants: posting in a channel should not leave it looking
 * unread to the person who posted. Channel lists pass no viewer, because there
 * "last activity" means the last message from anyone.
 */
type LatestByChannel = Record<string, { messageId: number; timestamp: string }>

/** Every message_posted event, read once and shared by the hooks below. */
function usePostedEvents(enabled: boolean) {
  return useSWR(
    enabled ? `msg:posted-events:${CONTRACT}` : null,
    () => fetchAllEvents<MessagePostedEvent>(CONTRACT, 'message_posted'),
    { revalidateOnFocus: false, dedupingInterval: 15_000 }
  )
}

function latestPerChannel(
  events: TzktEvent<MessagePostedEvent>[],
  keep: (sender: string) => boolean
): LatestByChannel {
  const latest: LatestByChannel = {}
  for (const e of events) {
    if (!keep(e.payload.sender)) continue
    const cid = e.payload.channel_id
    const mid = parseInt(e.payload.message_id, 10)
    if (!latest[cid] || mid > latest[cid].messageId) {
      latest[cid] = {
        messageId: mid,
        timestamp: e.payload.timestamp ?? e.timestamp,
      }
    }
  }
  return latest
}

/** Each channel's latest message, leaving out the viewer's own when given. */
export function useChannelLatestActivity(
  enabled = true,
  viewerAddress?: string
) {
  const swr = usePostedEvents(enabled)
  const data = useMemo(
    () =>
      swr.data &&
      latestPerChannel(
        swr.data,
        (sender) => !viewerAddress || sender !== viewerAddress
      ),
    [swr.data, viewerAddress]
  )
  return { ...swr, data }
}

/** Each channel's latest message from the viewer: when they last wrote there. */
export function useMyLatestPosts(enabled: boolean, viewerAddress?: string) {
  const swr = usePostedEvents(enabled && Boolean(viewerAddress))
  const data = useMemo(
    () =>
      swr.data && viewerAddress
        ? latestPerChannel(swr.data, (sender) => sender === viewerAddress)
        : undefined,
    [swr.data, viewerAddress]
  )
  return { ...swr, data }
}

export function useChannelLatestMessageIds(
  channelIds: string[],
  viewerAddress?: string
) {
  const swr = useChannelLatestActivity(channelIds.length > 0, viewerAddress)
  const idsKey = channelIds.slice().sort().join(',')

  const data = useMemo(() => {
    if (!swr.data) return undefined
    const wanted = new Set(idsKey.split(','))
    const latest: Record<string, number> = {}
    for (const [cid, v] of Object.entries(swr.data)) {
      if (wanted.has(cid)) latest[cid] = v.messageId
    }
    return latest
  }, [swr.data, idsKey])

  return { ...swr, data }
}

// ---------------------------------------------------------------------------
// Admin checks
// ---------------------------------------------------------------------------

export function useChannelAdmins(channelId: string | undefined) {
  return useSWR(
    channelId ? `msg:channel-admins:${CONTRACT}:${channelId}` : null,
    async () => {
      if (!channelId) return []
      const value = await fetchBigMapValue<string[]>(
        CONTRACT,
        'channel_admins',
        channelId
      )
      return value ?? []
    },
    { revalidateOnFocus: false, dedupingInterval: 30_000 }
  )
}

export function useIsChannelAdmin(
  channelId: string | undefined,
  address: string | undefined
) {
  const { data: admins } = useChannelAdmins(channelId)
  return {
    data: address && admins ? admins.includes(address) : false,
  }
}

// ---------------------------------------------------------------------------
// Ban checks
// ---------------------------------------------------------------------------

export function useIsBannedFromChannel(
  channelId: string | undefined,
  address: string | undefined
) {
  return useSWR<boolean>(
    channelId && address
      ? `msg:channel-banned:${CONTRACT}:${channelId}:${address}`
      : null,
    async () => {
      if (!channelId || !address) return false
      const url = new URL(
        `${
          import.meta.env.VITE_TZKT_API
        }/v1/contracts/${CONTRACT}/bigmaps/channel_banned/keys`
      )
      url.searchParams.set('active', 'true')
      url.searchParams.set('key.nat', channelId)
      url.searchParams.set('key.address', address)
      url.searchParams.set('limit', '1')

      const res = await fetch(url.toString())
      if (!res.ok) return false
      const rows = await res.json()
      return Array.isArray(rows) && rows.length > 0
    },
    { revalidateOnFocus: false, dedupingInterval: 60_000 }
  )
}

export function useIsContractBanned(address: string | undefined) {
  return useSWR<boolean>(
    address && CONTRACT
      ? `msg:channel-contract-banned:${CONTRACT}:${address}`
      : null,
    async () => {
      if (!address) return false
      const row = await fetchBigMapValue<unknown>(CONTRACT, 'banned', address)
      return row !== null
    },
    { revalidateOnFocus: false, dedupingInterval: 60_000 }
  )
}
