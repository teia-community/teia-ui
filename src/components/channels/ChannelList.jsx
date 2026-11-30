import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Page } from '@atoms/layout'
import { Button } from '@atoms/button'
import { Loading } from '@atoms/loading'
import { walletPreview } from '@utils/string'
import { getTimeAgo } from '@utils/time'
import {
  useChannelList,
  useChannelLatestActivity,
} from '@data/messaging/channels'
import { msgIpfsToUrl } from '@data/messaging/ipfs'
import AccessBadge from './AccessBadge'
import CreateChannelModal from './CreateChannelModal'
import Tour, { TourLink } from '@components/tour'
import styles from './index.module.scss'

const CHANNELS_TOUR = [
  {
    target: 'channels-create',
    text: 'Start your own public channel. Anyone can read it and join the conversation.',
  },
  {
    target: 'channels-card',
    text: 'Channels with the latest messages come first. Each shows its name, description, creator and when it was last active. Click one to open it.',
  },
]

function ChannelCard({ ch, lastActivity, tourTarget }) {
  return (
    <Link
      to={`/inbox/channels/${ch.id}`}
      className={styles.channelCard}
      data-tour={tourTarget}
    >
      {ch.metadata?.image ? (
        <img
          src={msgIpfsToUrl(ch.metadata.image)}
          alt=""
          className={styles.channelImage}
        />
      ) : (
        <div className={styles.channelImagePlaceholder}>
          {(ch.metadata?.name || '#')[0].toUpperCase()}
        </div>
      )}
      <div className={styles.cardContent}>
        <div className={styles.cardHeader}>
          <span className={styles.channelName}>
            {ch.metadata?.name || `Channel #${ch.id}`}
          </span>
          <span className={styles.cardTime}>
            {getTimeAgo(lastActivity ?? ch.createdAt)}
          </span>
        </div>
        {ch.metadata?.description && (
          <div className={styles.channelDesc}>{ch.metadata.description}</div>
        )}
        <div className={styles.cardMeta}>
          <span style={{ fontSize: '11px', opacity: 0.5 }}>
            {walletPreview(ch.creator)}
          </span>
        </div>
      </div>
    </Link>
  )
}

export default function ChannelList() {
  const { data: channels, isLoading } = useChannelList()
  const { data: latestActivity } = useChannelLatestActivity()
  const [showCreateModal, setShowCreateModal] = useState(false)

  const openChannels = channels
    ?.filter((ch) => ch.accessMode === 'unrestricted')
    .sort((a, b) => {
      const ta = latestActivity?.[a.id]?.timestamp ?? a.createdAt
      const tb = latestActivity?.[b.id]?.timestamp ?? b.createdAt
      return new Date(tb) - new Date(ta)
    })

  return (
    <Page
      title="Public Channels"
      description="Public channels on Teia: open, on-chain chatrooms run by the community on the Tezos blockchain."
    >
      <Tour name="channels" steps={CHANNELS_TOUR} />
      <div className={styles.container}>
        <div className={styles.header}>
          <h2 className={styles.headline}>
            Public Channels{' '}
            <TourLink name="channels" title="How public channels work" />
          </h2>
          <Button
            shadow_box
            onClick={() => setShowCreateModal(true)}
            data-tour="channels-create"
          >
            Create Public Channel
          </Button>
        </div>

        {isLoading && <Loading />}

        <div className={styles.list}>
          {openChannels?.map((ch, i) => (
            <ChannelCard
              key={ch.id}
              ch={ch}
              tourTarget={i === 0 ? 'channels-card' : undefined}
              lastActivity={latestActivity?.[ch.id]?.timestamp}
            />
          ))}
          {!isLoading && openChannels?.length === 0 && (
            <div style={{ padding: 20, textAlign: 'center', opacity: 0.6 }}>
              No channels found
            </div>
          )}
        </div>
      </div>

      <CreateChannelModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      />
    </Page>
  )
}
