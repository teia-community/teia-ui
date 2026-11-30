import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { Page } from '@atoms/layout'
import Tour, { TourLink, useHeadingTargets } from '@components/tour'
import styles from '@style'
import { ReactComponent as CoreValuesMD } from '../../lang/en/corevalues.md'

const VALUES_TOUR = [
  {
    target: 'values-inclusivity',
    text: 'Teia is for everyone and every art form, whoever you are and wherever you come from.',
  },
  {
    target: 'values-respect',
    text: "Respect each other's dignity, ideas and art.",
  },
  {
    target: 'values-community',
    text: 'No ranks or popularity contests: build what helps the whole community, and protect it and its art.',
  },
  {
    target: 'values-decentralization',
    text: 'Shared ownership, open source code, and big decisions voted on openly and fairly.',
  },
  {
    target: 'values-accessibility',
    text: 'Easy to use, anonymous if you like, and no personal data kept beyond your wallet address and username.',
  },
  {
    target: 'values-sustainability',
    text: 'Think long term, including keeping the files behind every OBJKT available for good.',
  },
  {
    target: 'values-creativity',
    text: 'As few limits as possible on what you make, while protecting the rights of artists.',
  },
]

// The page is rendered markdown, so targets are tagged by heading text.
const HEADING_TARGETS = {
  '1. ': 'values-inclusivity',
  '2. ': 'values-respect',
  '3. ': 'values-community',
  '4. ': 'values-decentralization',
  '5. ': 'values-accessibility',
  '6. ': 'values-sustainability',
  '7. ': 'values-creativity',
}

export function CoreValues() {
  const ref = useRef(null)
  const title = useHeadingTargets(ref, HEADING_TARGETS)

  return (
    <Page title="corevalues">
      <Tour name="values" steps={VALUES_TOUR} />
      <div className={styles.corevalues} ref={ref}>
        <CoreValuesMD />
      </div>
      {title &&
        createPortal(
          <>
            {' '}
            <TourLink name="values" title="What Teia's core values are" />
          </>,
          title
        )}
    </Page>
  )
}
