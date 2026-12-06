import { useCallback, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { bytesToString } from '@taquito/utils'
import { Page } from '@atoms/layout'
import { Button } from '@atoms/button'
import Tour, { TourLink } from '@components/tour'
import { Loading } from '@atoms/loading'
import { Identicon } from '@atoms/identicons'
import { POLLS_CONTRACT } from '@constants'
import { HashToURL } from '@utils'
import { getTimeAgo } from '@utils/time'
import useActivityFilter from '@hooks/use-activity-filter'
import { useUserStore } from '@context/userStore'
import { useLocalSettings } from '@context/localSettingsStore'
import {
  useChatReadStore,
  useUnreadChannels,
  useUnreadItems,
} from '@context/chatReadStore'
import {
  useMyInbox,
  useChannelLatestActivity,
  useMyLatestPosts,
} from '@data/messaging/channels'
import { msgIpfsToUrl } from '@data/messaging/ipfs'
import { useMyPollNotificationActivity } from '@data/messaging/poll-comments'
import { useMyTokenNotificationActivity } from '@data/messaging/token-comments'
import { toLatestIds } from '@data/messaging/notification-activity'
import { useUsers, useObjktsByIds, useStorage, usePolls } from '@data/swr'
import { walletPreview } from '@utils/string'
import { ActivityBadge, ActivityFilters } from '@components/activity'
import CreateChannelModal from '@components/channels/CreateChannelModal'
import CreateDmModal from '@components/channels/CreateDmModal'
import styles from './index.module.scss'

const NOTIFICATIONS_TOUR = [
  { target: 'notif-mark-read', text: 'Mark every notification as read.' },
  {
    target: 'notif-create-channel',
    text: 'Start a channel: a group chat others can join.',
  },
  { target: 'notif-new-dm', text: 'Send someone a direct message.' },
  { target: 'notif-browse', text: 'Find public channels to join.' },
  {
    target: 'notif-note',
    text: 'Read and unread is remembered in this browser only, and messages are public on the Tezos blockchain. Open for details.',
  },
  {
    target: 'notif-boxes',
    text: 'Inbox holds what others wrote to you. Sent holds every conversation you wrote in.',
  },
  {
    target: 'notif-filters',
    text: 'Show only DMs, channels, poll comments or artwork comments. Pick none to see everything.',
  },
  { target: 'notif-unread', text: 'Hide what you have already read.' },
  {
    target: 'notif-list',
    text: 'Everything in one list, newest first. A dot marks unread.',
  },
]

const NOTIFICATION_FILTERS = [
  { key: 'dm', label: 'DMs' },
  { key: 'channel', label: 'Channels' },
  { key: 'poll', label: 'Polls' },
  { key: 'token', label: 'Artwork' },
]

/** Polls and artwork comments only ever arrive, so Sent filters messages. */
const SENT_FILTERS = NOTIFICATION_FILTERS.filter(
  (f) => f.key === 'dm' || f.key === 'channel'
)

/**
 * Like a mail client: Inbox holds what others wrote, newest first, so a reply
 * comes in on top; Sent holds every conversation you wrote in, by your last send.
 */
const BOXES = [
  { key: 'inbox', label: 'Inbox' },
  { key: 'sent', label: 'Sent' },
]

/** Rows shown at once; "Show more" adds this many. */
const PAGE_SIZE = 50

const KIND_META = {
  dm: { label: 'DM', color: 'channel', sub: 'Direct message' },
  channel: { label: 'Channel', color: 'channel', sub: 'New message' },
  poll: { label: 'Poll', color: 'poll', sub: 'Comment on your poll' },
  token: { label: 'Artwork', color: 'token', sub: 'Comment on your artwork' },
}

/** One notification, whatever it came from. */
function NotificationRow({ item, users, box }) {
  const meta = KIND_META[item.kind]
  const sentView = box === 'sent'
  // DM names and pictures are looked up only for the rows on screen.
  const peerUser = item.peer ? users?.[item.peer] : undefined
  const title = item.peer
    ? peerUser?.alias || walletPreview(item.peer)
    : item.title
  const thumb = item.peer ? (
    <Identicon
      address={item.peer}
      logo={peerUser?.logo}
      className={styles.thumb}
    />
  ) : (
    item.thumb
  )
  // Sent shows when you wrote; Inbox when someone else last did.
  const time = sentView ? item.sentAt : item.timestamp
  const sub = sentView
    ? item.timestamp && new Date(item.timestamp) > new Date(item.sentAt)
      ? 'You sent a message · replied since'
      : 'You sent a message'
    : meta.sub
  const unread = !sentView && item.unread

  return (
    <Link
      to={item.to}
      className={`${styles.row} ${unread ? styles.unread : styles.read}`}
    >
      <span className={styles.dotCell}>
        {unread && <span className={styles.unreadDot} />}
      </span>
      <ActivityBadge color={meta.color} label={meta.label} />
      {thumb}
      <div className={styles.rowBody}>
        <span className={styles.rowTitle}>{title}</span>
        <span className={styles.rowSub}>{sub}</span>
      </div>
      <span className={styles.rowTime}>{time ? getTimeAgo(time) : ''}</span>
    </Link>
  )
}

/**
 * Aggregated notifications centre: one list, newest first, across DMs,
 * channels, poll comments and comments on your artwork.
 *
 * The sources are separate contracts whose ids cannot be compared with one
 * another, so rows are ordered by the timestamp each scan already carries.
 */
export default function NotificationsCenter() {
  const address = useUserStore((st) => st.address)
  const messageNotifications = useLocalSettings((s) => s.messageNotifications)
  const notifAddress = messageNotifications ? address : undefined

  const [showCreateChannel, setShowCreateChannel] = useState(false)
  const [showCreateDm, setShowCreateDm] = useState(false)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [shown, setShown] = useState(PAGE_SIZE)
  const kind = useActivityFilter()
  // The open box lives in the URL (?box=sent) so Sent can be linked and
  // survives a reload; anything else is the Inbox.
  const [searchParams, setSearchParams] = useSearchParams()
  const box = searchParams.get('box') === 'sent' ? 'sent' : 'inbox'
  const openBox = useCallback(
    (next) => {
      setShown(PAGE_SIZE)
      setSearchParams(
        (params) => {
          if (next === 'sent') params.set('box', 'sent')
          else params.delete('box')
          return params
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  // --- Channels / DMs ---
  const { data: inbox, isLoading: loadingInbox } = useMyInbox(notifAddress)
  const inboxIds = useMemo(() => (inbox ?? []).map((c) => c.id), [inbox])
  // Scoped to the viewer: a channel you posted in is not news to you.
  const { data: channelActivity } = useChannelLatestActivity(
    inboxIds.length > 0,
    notifAddress
  )
  const latestIds = useMemo(() => {
    if (!channelActivity) return undefined
    const wanted = new Set(inboxIds)
    return Object.fromEntries(
      Object.entries(channelActivity)
        .filter(([cid]) => wanted.has(cid))
        .map(([cid, v]) => [cid, v.messageId])
    )
  }, [channelActivity, inboxIds])
  const { unread: unreadChannels } = useUnreadChannels(notifAddress, latestIds)
  // When you last wrote in each: a DM with no reply yet shows when you sent it.
  const { data: myPosts } = useMyLatestPosts(inboxIds.length > 0, notifAddress)

  // --- Poll comments ---
  const { data: pollActivity } = useMyPollNotificationActivity(notifAddress)
  const pollMap = useMemo(() => toLatestIds(pollActivity), [pollActivity])
  const { unread: unreadPolls } = useUnreadItems(
    notifAddress,
    'poll-comments',
    pollMap
  )
  const [pollsStorage] = useStorage(POLLS_CONTRACT)
  const [polls] = usePolls(pollsStorage)

  // --- Token comments ---
  const { data: tokenActivity } = useMyTokenNotificationActivity(notifAddress)
  const tokenMap = useMemo(() => toLatestIds(tokenActivity), [tokenActivity])
  const { unread: unreadTokens } = useUnreadItems(
    notifAddress,
    'token-comments',
    tokenMap
  )

  const tokenIds = useMemo(
    () =>
      Object.keys(tokenActivity ?? {}).map((k) => k.slice(k.indexOf(':') + 1)),
    [tokenActivity]
  )
  const tokens = useObjktsByIds(tokenIds)

  // Every source, flattened into rows that can be sorted against each other.
  const items = useMemo(() => {
    const rows = []

    for (const ch of inbox ?? []) {
      const activity = channelActivity?.[ch.id]
      const isDm = ch.metadata.kind === 'dm'
      const peer = isDm
        ? (ch.metadata.participants ?? []).find((a) => a !== address)
        : undefined

      rows.push({
        key: `${isDm ? 'dm' : 'channel'}:${ch.id}`,
        kind: isDm ? 'dm' : 'channel',
        to: `/inbox/channels/${ch.id}`,
        timestamp: activity?.timestamp ?? null,
        sentAt: myPosts?.[ch.id]?.timestamp ?? null,
        unread: Boolean(unreadChannels[ch.id]),
        peer,
        title: isDm
          ? ch.metadata.name || 'DM'
          : ch.metadata.name || `Channel #${ch.id}`,
        thumb: isDm ? null : ch.metadata?.image ? (
          <img
            src={msgIpfsToUrl(ch.metadata.image)}
            alt=""
            className={styles.thumb}
          />
        ) : (
          <div className={styles.thumbFallback}>#</div>
        ),
      })
    }

    for (const [pollId, activity] of Object.entries(pollActivity ?? {})) {
      const question = polls?.[pollId]?.question
      rows.push({
        key: `poll:${pollId}`,
        kind: 'poll',
        to: `/poll/${pollId}`,
        timestamp: activity.timestamp,
        unread: Boolean(unreadPolls[pollId]),
        title: question ? bytesToString(question) : `Poll #${pollId}`,
        thumb: <div className={styles.thumbFallback}>#{pollId}</div>,
      })
    }

    for (const [tokenKey, activity] of Object.entries(tokenActivity ?? {})) {
      const tokenId = tokenKey.slice(tokenKey.indexOf(':') + 1)
      const token = tokens[tokenId]
      const cover = token?.display_uri
        ? HashToURL(token.display_uri, 'CDN', { size: 'small' })
        : token?.thumbnail_uri
          ? HashToURL(token.thumbnail_uri, 'CDN', { size: 'small' })
          : null

      rows.push({
        key: `token:${tokenKey}`,
        kind: 'token',
        to: `/objkt/${tokenId}/comments`,
        timestamp: activity.timestamp,
        unread: Boolean(unreadTokens[tokenKey]),
        title: token?.name || `OBJKT #${tokenId}`,
        thumb: cover ? (
          <img src={cover} alt="" className={styles.thumb} loading="lazy" />
        ) : (
          <div className={styles.thumbFallback}>#{tokenId}</div>
        ),
      })
    }

    return rows
  }, [
    inbox,
    channelActivity,
    myPosts,
    unreadChannels,
    address,
    pollActivity,
    unreadPolls,
    polls,
    tokenActivity,
    unreadTokens,
    tokens,
  ])

  // Inbox: anything someone else wrote, newest first, so a new reply goes to
  // the top. Conversations where only you have written live in Sent, and once
  // the message events are in, a conversation nobody has written in yet is
  // left out. Until then such rows sort last, so a slow source cannot push
  // fresh rows down the page.
  const activityLoaded = Boolean(channelActivity && myPosts)
  const inboxItems = useMemo(() => {
    const time = (r) => (r.timestamp ? new Date(r.timestamp).getTime() : 0)
    const conversation = (r) => r.kind === 'dm' || r.kind === 'channel'
    return items
      .filter(
        (r) =>
          r.timestamp || (!r.sentAt && !(activityLoaded && conversation(r)))
      )
      .sort((a, b) => time(b) - time(a))
  }, [items, activityLoaded])

  // Sent: every conversation you wrote in, by your last send, newest first.
  const sentItems = useMemo(
    () =>
      items
        .filter((r) => r.sentAt)
        .sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt)),
    [items]
  )

  const unreadCount = useMemo(
    () => inboxItems.filter((i) => i.unread).length,
    [inboxItems]
  )

  const boxItems = box === 'sent' ? sentItems : inboxItems
  const boxFilters = box === 'sent' ? SENT_FILTERS : NOTIFICATION_FILTERS
  // A Polls or Artwork chip picked in the Inbox has no chip in Sent, so it
  // cannot narrow Sent to nothing: only the chips this box shows count.
  const activeKinds = useMemo(
    () => kind.active.filter((k) => boxFilters.some((f) => f.key === k)),
    [kind.active, boxFilters]
  )
  const visible = useMemo(
    () =>
      boxItems.filter(
        (i) =>
          (activeKinds.length === 0 || activeKinds.includes(i.kind)) &&
          (box === 'sent' || !unreadOnly || i.unread)
      ),
    [boxItems, box, activeKinds, unreadOnly]
  )
  const page = useMemo(() => visible.slice(0, shown), [visible, shown])
  const pagePeers = useMemo(
    () => [...new Set(page.map((i) => i.peer).filter(Boolean))],
    [page]
  )
  const [users] = useUsers(pagePeers)

  // Mark every notification as read
  const markRead = useChatReadStore((st) => st.markRead)
  const handleMarkAllRead = useCallback(() => {
    if (!address) return
    for (const [id, latest] of Object.entries(latestIds ?? {})) {
      markRead(address, `channel:${id}`, latest)
    }
    for (const [pollId, latest] of Object.entries(pollMap ?? {})) {
      markRead(address, `poll-comments:${pollId}`, latest)
    }
    for (const [tokenKey, latest] of Object.entries(tokenMap ?? {})) {
      markRead(address, `token-comments:${tokenKey}`, latest)
    }
  }, [address, latestIds, pollMap, tokenMap, markRead])

  if (!address) {
    return (
      <Page title="Notifications">
        <div className={styles.container}>
          <h2 className={styles.headline}>Notifications</h2>
          <div className={styles.empty}>
            Connect your wallet to see your notifications.
          </div>
        </div>
      </Page>
    )
  }

  return (
    <Page title="Notifications">
      <Tour name="notifications" steps={NOTIFICATIONS_TOUR} />
      <div className={styles.container}>
        <div className={styles.header}>
          <h2 className={styles.headline}>
            Notifications{' '}
            <TourLink name="notifications" title="How notifications work" />
          </h2>
          {messageNotifications && unreadCount > 0 && (
            <span className={styles.totalBadge}>{unreadCount}</span>
          )}
          <div className={styles.headerActions}>
            <Button
              shadow_box
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0}
              data-tour="notif-mark-read"
            >
              Mark all as read
            </Button>
          </div>
        </div>

        <div className={styles.secondaryActions}>
          <button
            type="button"
            onClick={() => setShowCreateChannel(true)}
            data-tour="notif-create-channel"
          >
            Create channel
          </button>
          <button
            type="button"
            onClick={() => setShowCreateDm(true)}
            data-tour="notif-new-dm"
          >
            New DM
          </button>
          <Link to="/inbox/channels" data-tour="notif-browse">
            Browse all channels
          </Link>
        </div>

        <details className={styles.infoNote} data-tour="notif-note">
          <summary>
            Read status is kept on this device, and messages are public on-chain
          </summary>
          <p>
            Read/unread status is stored on this device only. If you open Teia
            in another browser or on another computer, items may appear unread
            again — your messages and comments themselves are safe and stored
            on-chain.
          </p>
          <p>
            Messages, direct messages and comments are currently stored
            unencrypted on the Tezos blockchain. That means their contents are
            publicly readable on-chain by anyone. Treat them as public and
            don&apos;t share anything private or sensitive.
          </p>
        </details>

        {!messageNotifications && (
          <div className={styles.empty}>
            Notifications are turned off in your settings.
          </div>
        )}

        {messageNotifications && (
          <>
            <div
              className={styles.boxes}
              role="tablist"
              data-tour="notif-boxes"
            >
              {BOXES.map((b) => {
                const count =
                  b.key === 'sent' ? sentItems.length : inboxItems.length
                return (
                  <button
                    key={b.key}
                    type="button"
                    role="tab"
                    aria-selected={box === b.key}
                    className={`${styles.box} ${
                      box === b.key ? styles.boxActive : ''
                    }`}
                    onClick={() => openBox(b.key)}
                  >
                    {b.label}
                    {count > 0 && (
                      <span className={styles.boxCount}>{count}</span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className={styles.controls}>
              <ActivityFilters
                active={activeKinds}
                onToggle={kind.toggle}
                filters={boxFilters}
                tourTarget="notif-filters"
              />
              {box === 'inbox' && (
                <button
                  type="button"
                  className={`${styles.unreadToggle} ${
                    unreadOnly ? styles.unreadToggleActive : ''
                  }`}
                  onClick={() => setUnreadOnly((on) => !on)}
                  data-tour="notif-unread"
                >
                  Unread only
                </button>
              )}
            </div>

            {loadingInbox && items.length === 0 && <Loading />}

            {boxItems.length === 0 && !loadingInbox && (
              <div className={styles.empty}>
                {box === 'sent'
                  ? 'You have not sent any messages yet.'
                  : 'You have no notifications yet.'}
              </div>
            )}

            {boxItems.length > 0 && visible.length === 0 && (
              <div className={styles.empty}>
                Nothing here with those filters.
              </div>
            )}

            <div className={styles.list} data-tour="notif-list">
              {page.map((item) => (
                <NotificationRow
                  key={item.key}
                  item={item}
                  users={users}
                  box={box}
                />
              ))}
            </div>

            {visible.length > page.length && (
              <div className={styles.more}>
                <Button
                  shadow_box
                  onClick={() => setShown((n) => n + PAGE_SIZE)}
                >
                  Show more ({visible.length - page.length})
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <CreateChannelModal
        isOpen={showCreateChannel}
        onClose={() => setShowCreateChannel(false)}
      />
      <CreateDmModal
        isOpen={showCreateDm}
        onClose={() => setShowCreateDm(false)}
        inbox={inbox}
      />
    </Page>
  )
}
