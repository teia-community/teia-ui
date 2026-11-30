import { Outlet } from 'react-router-dom'
import { DAO_GOVERNANCE_CONTRACT } from '@constants'
import { useUserStore } from '@context/userStore'
import { Page } from '@atoms/layout'
import { Tabs } from '@atoms/tab'
import {
  useStorage,
  useDaoGovernanceParameters,
  useDaoProposals,
  useDaoRepresentatives,
  useDaoTokenBalance,
} from '@data/swr'
import LoadingDaoMessage from './LoadingDaoMessage'
import Tour, { TourLink } from '@components/tour'
import styles from '@style'

const TABS = [
  {
    title: 'Parameters',
    to: '',
  },
  {
    title: 'DAO Proposals',
    to: 'proposals',
  },
  {
    title: 'Submit',
    to: 'submit',
    private: true,
  },
  {
    title: 'Stats',
    to: 'stats',
  },
  {
    title: 'Fees',
    to: 'fees',
  },
  {
    title: 'Multisig Proposals',
    to: 'multisig',
  },
]

// Section steps are on the Parameters tab; the others skip them.
const DAO_TOUR = [
  {
    target: 'dao-tabs',
    text: 'Parameters explains how the DAO works. Proposals is where members vote, and TEIA holders can Submit their own. Stats and Fees show the numbers.',
  },
  {
    target: 'dao-user',
    text: 'Your TEIA balance, and the proposals you have submitted and voted on.',
  },
  {
    target: 'dao-info',
    text: 'How many proposals have passed, failed or been cancelled, and what is in the treasury. You can donate to the treasury here too.',
  },
  {
    target: 'dao-convert',
    text: 'Voting needs TEIA tokens. Swap tez for TEIA on Quipuswap.',
  },
  {
    target: 'dao-holders',
    text: 'The wallets holding the most TEIA, and so the most votes.',
  },
  {
    target: 'dao-reps',
    text: 'Community representatives vote on behalf of the members who trust them with their votes.',
  },
  {
    target: 'dao-params',
    text: 'The rules for voting: how long votes last, how many votes a proposal needs and how many TEIA tokens you lock up to submit one.',
  },
  {
    target: 'dao-contracts',
    text: 'The smart contracts the DAO runs on. Click one to inspect it.',
  },
  {
    target: 'dao-polls',
    text: 'For less formal questions, anyone can start a poll instead.',
  },
]

export default function DAO() {
  // Get all the required DAO information
  const [daoStorage] = useStorage(DAO_GOVERNANCE_CONTRACT)
  const [governanceParameters] = useDaoGovernanceParameters(daoStorage)
  const [proposals] = useDaoProposals(daoStorage)
  const [representatives] = useDaoRepresentatives(daoStorage)

  // Get all the required user information
  const userAddress = useUserStore((st) => st.address)
  const userCommunity = representatives?.[userAddress]
  const [userTokenBalance] = useDaoTokenBalance(userAddress)

  return (
    <Page
      title="Teia DAO"
      description="The Teia DAO: governance parameters, proposals, statistics and fees for the community that runs teia.art, read from its contracts on Tezos."
    >
      <Tour name="dao" steps={DAO_TOUR} />
      <div className={styles.container}>
        <h1 className={styles.headline}>
          Teia DAO <TourLink name="dao" title="How the DAO works" />
        </h1>

        {!governanceParameters || !proposals ? (
          <LoadingDaoMessage />
        ) : (
          <>
            <Tabs
              tabs={TABS}
              tourTarget="dao-tabs"
              filter={(tab) => {
                if (userTokenBalance === 0 && !userCommunity && tab.private) {
                  return null
                }

                return tab
              }}
            />

            <Outlet />
          </>
        )}
      </div>
    </Page>
  )
}
