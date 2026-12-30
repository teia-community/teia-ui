import { Page } from '@atoms/layout'
import { CollabDisplay } from '@components/collab/show/CollabDisplay'
import { CreateCollaboration } from './create'
import { CollabContractsOverview } from './manage'
import { CollabsToSign } from './sign'
import { Tabs } from '@atoms/tab/Tabs'
import { Outlet, useNavigate } from 'react-router'
import styles from '@style'
import { useCollabStore } from '@context/collabStore'
import { useUserStore } from '@context/userStore'
import { useCollabsToSign } from '@data/collabs-to-sign'
import { useEffect } from 'react'
/**@type {import('@atoms/tab/Tabs').TabOptions} */
const TABS = [
  { title: 'Manage', to: '', tour: 'collab-manage' },
  { title: 'To sign', to: 'sign' },
  { title: 'Create', to: 'create', tour: 'collab-create' },
  { title: 'Collections', to: 'collections', tour: 'collections' },
]

const Collaborate = () => {
  // We watch for this being created so we can change from create to manage
  const navigate = useNavigate()
  const address = useUserStore((st) => st.address)
  const { works } = useCollabsToSign(address)
  const tabs = TABS.map((tab) =>
    tab.to === 'sign' ? { ...tab, count: works.length || undefined } : tab
  )

  // const { action } = useParams()

  // If an address is created, update the tab
  useEffect(() => {
    const clb = (originationOpHash) => {
      console.debug({ originationOpHash })
      if (originationOpHash) {
        navigate('/collaborate')
      }
    }
    const unsubscribe = useCollabStore.subscribe(
      (st) => st.originationOpHash,
      clb
    )
    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Page title="proxy">
      <Tabs className={styles.tabs} tabs={tabs} />
      <Outlet />
    </Page>
  )
}

export {
  Collaborate,
  CollabDisplay,
  CreateCollaboration,
  CollabContractsOverview,
  CollabsToSign,
}
