import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@atoms/button'
import { Identicon } from '@atoms/identicons'
import { PATH, WIKI_CONTRACT } from '@constants'
import { walletPreview } from '@utils/string'
import { getTimeAgo } from '@utils/time'
import { msgIpfsToUrl } from '@data/messaging/ipfs'
import { useUserProfiles } from '@data/roles'
import {
  approveProposal,
  rejectProposal,
  useWikiPageContent,
  useWikiVersions,
  wikiSeg,
} from '@data/wiki'
import { WikiMarkdown, WikiDiff } from '@components/wiki'
import styles from '@style'

const PREVIEW_LEN = 100

function ProposalCard({
  proposal,
  pageTitle,
  pageSeg,
  canModerate,
  refresh,
  alias,
  logo,
  resolverAlias,
}) {
  const [busy, setBusy] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const isEdit = !proposal.isNewPage
  const { data: content, error } = useWikiPageContent(proposal.proposedCid)

  // For edit proposals, find the version this edit is based on to show what was changed.
  const { data: versions } = useWikiVersions(
    isEdit ? (proposal.pageId ?? undefined) : undefined
  )
  const baseCid = useMemo(() => {
    if (!isEdit || !versions?.length) return undefined
    const idx = versions.findIndex((v) => v.cid === proposal.proposedCid)
    return idx === -1 ? versions[0].cid : versions[idx + 1]?.cid
  }, [isEdit, versions, proposal.proposedCid])
  const { data: baseContent, error: baseError } = useWikiPageContent(baseCid)

  // The proposal_created op hash isn't carried in the bigmap snapshot; link to
  // the contract's operation list instead.
  const tzktUrl = `https://tzkt.io/${WIKI_CONTRACT}/operations`

  const act = async (fn) => {
    setBusy(true)
    try {
      await fn(proposal.id)
      refresh()
    } catch {
      // surfaced via modal
    } finally {
      setBusy(false)
    }
  }

  const body = content?.content || ''
  const teaser = body.replace(/\s+/g, ' ').trim().slice(0, PREVIEW_LEN)
  const hasMore = body.trim().length > teaser.length

  return (
    <li className={styles.proposal_card}>
      <div className={styles.proposal_head}>
        <div className={styles.proposal_title}>
          <span
            className={`${styles.proposal_kind} ${
              proposal.isNewPage ? styles.kind_new : styles.kind_edit
            }`}
          >
            {proposal.isNewPage ? 'New Page' : 'Edit'}
          </span>
          {proposal.isNewPage || proposal.pageId == null ? (
            <span className={styles.proposal_slug}>{pageTitle}</span>
          ) : (
            <Link
              to={`${PATH.WIKI}/${pageSeg}`}
              className={styles.proposal_slug}
            >
              {pageTitle}
            </Link>
          )}
        </div>
        <span
          className={`${styles.proposal_status} ${styles[proposal.status]}`}
        >
          {proposal.status}
        </span>
      </div>

      <div className={styles.proposer}>
        <Link
          to={`/tz/${proposal.proposer}`}
          className={styles.proposer_avatar}
        >
          <Identicon address={proposal.proposer} logo={logo} />
        </Link>
        <div className={styles.proposer_meta}>
          <Link
            to={`/tz/${proposal.proposer}`}
            className={styles.proposer_name}
          >
            {alias || walletPreview(proposal.proposer)}
          </Link>
          <span className={styles.proposal_sub}>
            #{proposal.id} · {getTimeAgo(proposal.createdAt)}
            {proposal.resolvedBy && (
              <>
                {` · ${proposal.status} by `}
                <Link to={`/tz/${proposal.resolvedBy}`}>
                  {resolverAlias || walletPreview(proposal.resolvedBy)}
                </Link>
              </>
            )}
          </span>
        </div>
      </div>

      <div className={styles.proposal_preview}>
        {!content && !error ? (
          <p className={styles.notice}>Loading preview…</p>
        ) : isEdit ? (
          baseCid && baseContent === undefined && !baseError ? (
            <p className={styles.notice}>Loading changes…</p>
          ) : (
            <WikiDiff oldText={baseContent?.content || ''} newText={body} />
          )
        ) : showMore ? (
          <WikiMarkdown>{body}</WikiMarkdown>
        ) : (
          <p className={styles.preview_text}>
            {teaser}
            {hasMore && '…'}
          </p>
        )}
        {!isEdit && hasMore && (
          <button
            type="button"
            className={styles.show_more}
            onClick={() => setShowMore((s) => !s)}
          >
            {showMore ? '− Show less' : '+ Show more'}
          </button>
        )}
      </div>

      <p className={styles.proposal_links}>
        <a
          href={msgIpfsToUrl(proposal.proposedCid)}
          target="_blank"
          rel="noreferrer"
        >
          IPFS
        </a>
        <span className={styles.link_sep}>·</span>
        <a href={tzktUrl} target="_blank" rel="noreferrer">
          tzkt
        </a>
      </p>

      {canModerate && proposal.status === 'pending' && (
        <div className={styles.proposal_actions}>
          <Button
            small
            shadow_box
            disabled={busy}
            onClick={() => act(approveProposal)}
          >
            Approve
          </Button>
          <Button
            small
            secondary
            shadow_box
            disabled={busy}
            onClick={() => act(rejectProposal)}
          >
            Reject
          </Button>
        </div>
      )}
    </li>
  )
}

/**
 * Renders the community proposals as Pending (+ optionally Resolved) sections.
 * Shared by the Proposals tab and the admin overview; profiles are fetched once
 * for all proposers.
 */
export default function WikiProposalList({
  proposals = [],
  meta = {},
  canModerate,
  refresh,
  pendingOnly = false,
}) {
  const pending = proposals.filter((p) => p.status === 'pending')
  const resolved = proposals.filter((p) => p.status !== 'pending')

  const addrs = useMemo(
    () => [
      ...new Set(
        proposals.flatMap((p) => [p.proposer, p.resolvedBy].filter(Boolean))
      ),
    ],
    [proposals]
  )
  const { data: profiles = {} } = useUserProfiles(addrs)

  const pageTitleFor = (p) =>
    p.isNewPage || p.pageId == null
      ? 'New page'
      : meta[p.pageId]?.title || `Page ${p.pageId}`

  const renderCard = (p) => (
    <ProposalCard
      key={p.id}
      proposal={p}
      pageTitle={pageTitleFor(p)}
      pageSeg={p.pageId != null ? wikiSeg(meta, p.pageId) : ''}
      canModerate={canModerate}
      refresh={refresh}
      alias={profiles[p.proposer]?.alias}
      logo={profiles[p.proposer]?.logo}
      resolverAlias={profiles[p.resolvedBy]?.alias}
    />
  )

  return (
    <>
      <h3>Pending ({pending.length})</h3>
      {pending.length === 0 ? (
        <p className={styles.notice}>No pending proposals.</p>
      ) : (
        <ul className={styles.proposal_list}>
          {pending.slice().reverse().map(renderCard)}
        </ul>
      )}

      {!pendingOnly && resolved.length > 0 && (
        <>
          <h3>Resolved</h3>
          <ul className={styles.proposal_list}>
            {resolved.slice().reverse().map(renderCard)}
          </ul>
        </>
      )}
    </>
  )
}
