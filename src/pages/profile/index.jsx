import { useState, useMemo, useLayoutEffect } from 'react'
import get from 'lodash/get'
import { Loading } from '@atoms/loading'
import { Page } from '@atoms/layout'
import { useParams, useSearchParams, Outlet } from 'react-router'
import useSWR from 'swr'
import { fetchGraphQL, getUser } from '@data/api'
import { GetUserMetadata } from '@data/api'
import { useModerationSettings } from '@hooks/use-settings'
import { validateAddress, ValidationResult } from '@taquito/utils'
import Profile from './profile'
import styles from '@style'
import { Tabs } from '@atoms/tab'
import Tour from '@components/tour'
import Button from '@atoms/button/Button'
import { Warning } from './warning'
import { useLocalSettings } from '@context/localSettingsStore'
import { text } from '@utils/documents.mjs'
import { useUserCommentCount } from '@data/messaging/token-comments'
import { createWithEqualityFn } from 'zustand/traditional'
import { subscribeWithSelector } from 'zustand/middleware'

async function fetchUserInfo(addressOrSubjkt, type = 'user_address') {
  let holder = await getUser(addressOrSubjkt, type)
  if (!holder && type !== 'user_address') {
    throw new Error(`SUBJKT ${addressOrSubjkt} is not registered`, {
      cause: 'User not found',
    })
  } else if (
    !holder &&
    validateAddress(addressOrSubjkt) === ValidationResult.VALID
  ) {
    holder = {
      user_address: addressOrSubjkt,
    }
  }

  if (!holder?.user_address) {
    throw new Error(`Invalid or missing Tz address: ${addressOrSubjkt}`, {
      cause: 'Address not found',
    })
  }

  const userMetadata = await GetUserMetadata(holder.user_address)
  console.log(userMetadata)
  const user = userMetadata ? { ...userMetadata } : {}

  user.address = holder.user_address

  const description = text(get(holder, 'metadata.data.description'))
  if (description) user.description = description

  if (get(holder, 'metadata.data.identicon')) {
    user.identicon = get(holder, 'metadata.data.identicon')
  }

  if (holder.name) {
    user.subjkt = holder.name
  }

  return user
}

/** Whether a contract owns or sells OBJKTs that others made. */
function useHasCollection(address) {
  const { data } = useSWR(
    address?.startsWith('KT') ? ['has-collection', address] : null,
    async () => {
      const { data } = await fetchGraphQL(
        `query HasCollection($address: String!) {
          holdings(
            where: {
              holder_address: { _eq: $address }
              token: {
                artist_address: { _neq: $address }
                metadata_status: { _eq: "processed" }
              }
              amount: { _gt: "0" }
            }
            limit: 1
          ) {
            token_id
          }
          listings(
            where: {
              token: { artist_address: { _neq: $address } }
              seller_address: { _eq: $address }
              status: { _eq: "active" }
            }
            limit: 1
          ) {
            token_id
          }
        }`,
        'HasCollection',
        { address }
      )
      return data?.holdings.length > 0 || data?.listings.length > 0
    },
    { revalidateOnFocus: false }
  )
  return data
}

const PROFILE_TOUR = [
  { target: 'name', text: "The user's name: their SUBJKT, or alias." },
  {
    target: 'badges',
    text: 'Roles in the Teia community, such as Moderator or TEIA Holder.',
  },
  { target: 'bio', text: 'A short bio the artist wrote about themselves.' },
  {
    target: 'address',
    text: 'Their wallet address, or Tezos domain if they have one. Click to view on TzKT; the square copies it.',
  },
  {
    target: 'socials',
    text: 'Links the artist has added to their profile.',
  },
  { target: 'message', text: 'Send this artist a direct message.' },
  {
    target: 'tabs',
    text: 'Browse their creations, collection, collabs, activity and more. Each tab has its own ? guide.',
  },
]

export const useDisplayStore = createWithEqualityFn(
  subscribeWithSelector((get, set) => ({
    coreParticipants: undefined,
  }))
)

export default function Display() {
  const { address, name: subjkt } = useParams()
  const { walletBlockMap, underReviewMap } = useModerationSettings()
  const [overridePopup, setOverridePopup] = useState()

  const [showRestricted, setShowRestricted] = useState()
  const [overrideProtections, setOverrideProtections] = useState()

  let [searchParams] = useSearchParams()

  const { nsfwFriendly, photosensitiveFriendly } = useLocalSettings((st) => [
    st.nsfwFriendly,
    st.photosensitiveFriendly,
  ])

  useLayoutEffect(() => {
    if (searchParams.get('yolo') !== null) {
      if (!nsfwFriendly || !photosensitiveFriendly) setOverridePopup(true)
    }
    setShowRestricted(searchParams.get('show') !== null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // TODO (mel): properly remove all this once migrated to the filter panel.
  const [showFilters /*setShowFilters*/] = useState(false)
  const { data: user, error } = useSWR(
    ['/user', address || subjkt],
    ([_, addressOrSubject]) =>
      fetchUserInfo(addressOrSubject, address ? 'user_address' : 'name'),
    {
      revalidateIfStale: false,
      revalidateOnFocus: false,
    }
  )

  const isRestrictedUser = useMemo(() => {
    if (!user?.address) return false
    return walletBlockMap.get(user.address) === 1
  }, [user?.address, walletBlockMap])

  const isUnderReviewUser = useMemo(() => {
    if (!user?.address) return false
    return underReviewMap.get(user.address) === 1
  }, [user?.address, underReviewMap])

  // Exact comment count for the Comments tab badge (hidden excluded)
  const { data: commentCount = 0 } = useUserCommentCount(user?.address)

  const hasCollection = useHasCollection(user?.address)

  if (error) {
    throw error
  }

  if (!user) {
    return (
      <Page title="loading">
        <Loading message="Getting user profile" />
      </Page>
    )
  }

  const TABS = [
    { title: 'Creations', to: '', tour: 'creations' },
    { title: 'Collection', to: 'collection', tour: 'collection' },
    { title: 'Collabs', to: 'collabs', tour: 'collabs' },
    { title: 'Text', to: 'text', tour: 'text' },
    { title: 'Activity', to: 'activity', tour: 'activity' },
    { title: 'Channels', to: 'channels', tour: 'channels' },
    {
      title: 'Comments',
      tour: 'comments',
      to: 'comments',
      count: commentCount > 0 ? commentCount : undefined,
    },
    { title: 'Copyrights', to: 'copyrights', tour: 'copyrights' },
    { title: 'Curations', to: 'curations', tour: 'curations' },
  ]

  const isContract = user.address.startsWith('KT')
  // The other tabs are for wallets
  const tabs = isContract
    ? TABS.filter(({ to }) => ['', 'collection'].includes(to))
    : TABS

  return (
    <Page feed title={user.alias}>
      {overridePopup ? (
        <Warning
          onInteract={(e) => {
            setOverrideProtections(e)
            setOverridePopup(false)
          }}
        />
      ) : (
        <>
          <Tour name="profile" steps={PROFILE_TOUR} />
          <Profile user={user} />
          {(!isContract || hasCollection) && (
            <div className={styles.menu}>
              <Tabs tabs={tabs} tourTarget="tabs" />

              {/* <div className={styles.filter}>
          <Button
            onClick={() => {
              setShowFilters(!showFilters)
            }}
          >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="feather feather-filter"
              >
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
              </svg>
          </Button>
        </div> */}
            </div>
          )}
          {(isRestrictedUser || isUnderReviewUser) && (
            <div className={styles.restricted}>
              <h1>
                {isUnderReviewUser ? 'Under review' : 'Restricted'} account
                {showRestricted ? '(bypassed)' : ''}
              </h1>
              <p>
                Contact the Teia moderators on
                <Button small inline href="https://discord.gg/TKeybhYhNe">
                  Discord
                </Button>
                to resolve the status.
              </p>
              <p>
                See the
                <Button
                  inline
                  small
                  href="https://github.com/teia-community/teia-docs/wiki/Core-Values-Code-of-Conduct-Terms-and-Conditions#3-terms-and-conditions---account-restrictions"
                >
                  Teia Terms and Conditions
                </Button>
              </p>
            </div>
          )}

          <Outlet
            context={{
              showRestricted,
              overrideProtections,
              showFilters,
              address: user.address,
            }}
          />
        </>
      )}
    </Page>
  )
}
