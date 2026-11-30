import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { Page } from '@atoms/layout'
import Tour, { TourLink, useHeadingTargets } from '@components/tour'
import styles from '@style'
import { ReactComponent as TermsMD } from '../../lang/en/terms.md'

const TERMS_TOUR = [
  {
    target: 'terms-marketplace',
    text: 'Teia is a peer-to-peer marketplace. It never owns or holds your art or your tez, and creators are responsible for what they mint.',
  },
  {
    target: 'terms-license',
    text: 'You keep the rights to what you mint. Teia only needs permission to show it on the site. Teia itself is open source.',
  },
  {
    target: 'terms-risks',
    text: 'Prices go up and down, taxes are up to you, and assets you buy can turn out to be fake, broken or mislabelled.',
  },
  {
    target: 'terms-obligations',
    text: 'Follow the law and the Code of Conduct, only mint work you have the rights to, and check what you buy and its license first.',
  },
  {
    target: 'terms-removal',
    text: 'Tell us about content that breaks the rules and we may hide it.',
  },
  {
    target: 'terms-disclaimer',
    text: 'The site comes with no guarantees, and Teia can change it or these terms at any time.',
  },
  {
    target: 'terms-content-warning',
    text: 'Some art may not suit all ages. If you are underage, use Teia with a parent or guardian.',
  },
  {
    target: 'terms-jurisdiction',
    text: 'These terms follow the laws of the Marshall Islands, where Teia DAO LLC is registered.',
  },
]

// The page is rendered markdown, so targets are tagged by heading text.
const HEADING_TARGETS = {
  '1. ': 'terms-marketplace',
  '2. ': 'terms-license',
  '3. ': 'terms-risks',
  '4. ': 'terms-obligations',
  '5. ': 'terms-removal',
  Disclaimer: 'terms-disclaimer',
  'Content Warning': 'terms-content-warning',
  Jurisdiction: 'terms-jurisdiction',
}

export function Terms() {
  const ref = useRef(null)
  const title = useHeadingTargets(ref, HEADING_TARGETS)

  return (
    <Page title="terms">
      <Tour name="terms" steps={TERMS_TOUR} />
      <div className={styles.terms} ref={ref}>
        <TermsMD />
      </div>
      {title &&
        createPortal(
          <>
            {' '}
            <TourLink name="terms" title="What these terms cover" />
          </>,
          title
        )}
    </Page>
  )
}
