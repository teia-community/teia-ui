import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { Page } from '@atoms/layout'
import Tour, { TourLink, useHeadingTargets } from '@components/tour'
import styles from '@style'
import { ReactComponent as CodeOfConductMD } from '../../lang/en/codeofconduct.md'

const CONDUCT_TOUR = [
  {
    target: 'conduct-contribute',
    text: 'Help out, share what you know, and report bugs and security flaws responsibly.',
  },
  {
    target: 'conduct-unacceptable',
    text: 'Harassment, abuse and the other behaviour that is not allowed anywhere on Teia.',
  },
  {
    target: 'conduct-consequences',
    text: 'Breaking the rules can get you a temporary ban or removed for good.',
  },
  {
    target: 'conduct-fairplay',
    text: "No collecting bots, no hoarding cheap editions, no wash trading, and no minting other people's work.",
  },
  {
    target: 'conduct-reporting',
    text: 'How to report bad behaviour or copymints: the report form, Discord or email.',
  },
  {
    target: 'conduct-content',
    text: 'Moderators can restrict accounts to keep Teia fair and safe. Other Tezos marketplaces often follow these restrictions.',
  },
  {
    target: 'conduct-restriction-types',
    text: 'The difference between a restricted account and one that is under review.',
  },
  {
    target: 'conduct-classification',
    text: 'Always tick NSFW or Photosensitive when you mint work that needs it.',
  },
  {
    target: 'conduct-restricted',
    text: 'Restricted by mistake? Contest it in the #report-copyminters channel on Discord rather than making a new account.',
  },
]

// The page is rendered markdown, so targets are tagged by heading text.
const HEADING_TARGETS = {
  '1. ': 'conduct-contribute',
  '2. ': 'conduct-unacceptable',
  '3. ': 'conduct-consequences',
  '4. ': 'conduct-fairplay',
  '5. ': 'conduct-reporting',
  '6. ': 'conduct-content',
  '6.1. ': 'conduct-restriction-types',
  '6.3. ': 'conduct-classification',
  '6.5. ': 'conduct-restricted',
}

export function CodeOfConduct() {
  const ref = useRef(null)
  const title = useHeadingTargets(ref, HEADING_TARGETS)

  return (
    <Page title="codeofconduct">
      <Tour name="conduct" steps={CONDUCT_TOUR} />
      <div className={styles.codeofconduct} ref={ref}>
        <CodeOfConductMD />
      </div>
      {title &&
        createPortal(
          <>
            {' '}
            <TourLink name="conduct" title="What the code of conduct covers" />
          </>,
          title
        )}
    </Page>
  )
}
