import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { Page } from '@atoms/layout'
import Tour, { TourLink, useHeadingTargets } from '@components/tour'
import styles from '@style'
import { ReactComponent as PrivacyPolicyMD } from '../../lang/en/privacypolicy.md'

const PRIVACY_TOUR = [
  {
    target: 'privacy-data',
    text: 'Teia keeps no personal data. What you mint and trade is public on the Tezos blockchain and IPFS, and the servers keep standard visit logs.',
  },
  {
    target: 'privacy-third-party',
    text: 'Other sites and services, like your wallet, have their own privacy policies.',
  },
  {
    target: 'privacy-children',
    text: 'Teia does not knowingly collect information from children.',
  },
  {
    target: 'privacy-online',
    text: 'This policy only covers what happens on the website.',
  },
  {
    target: 'privacy-access',
    text: 'Email privacy@teia.xyz to correct or delete information about you.',
  },
  {
    target: 'privacy-dmca',
    text: 'How copyright complaints and counter-notices are handled.',
  },
  {
    target: 'privacy-consent',
    text: 'Using Teia means agreeing to this policy. Changes are posted here before they take effect.',
  },
]

// The page is rendered markdown, so targets are tagged by heading text.
const HEADING_TARGETS = {
  '1. ': 'privacy-data',
  '2. ': 'privacy-third-party',
  '3. ': 'privacy-children',
  '4. ': 'privacy-online',
  '5. ': 'privacy-access',
  '6. ': 'privacy-dmca',
  '7. ': 'privacy-consent',
}

export function PrivacyPolicy() {
  const ref = useRef(null)
  const title = useHeadingTargets(ref, HEADING_TARGETS)

  return (
    <Page title="privacypolicy">
      <Tour name="privacy" steps={PRIVACY_TOUR} />
      <div className={styles.privacypolicy} ref={ref}>
        <PrivacyPolicyMD />
      </div>
      {title &&
        createPortal(
          <>
            {' '}
            <TourLink name="privacy" title="What this privacy policy covers" />
          </>,
          title
        )}
    </Page>
  )
}
