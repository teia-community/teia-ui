import styles from '../index.module.scss'

/** Lines of a pasted list that were left out, so nobody is missed unseen. */
export const SkippedLines = ({ lines }) =>
  lines.length > 0 && (
    <div className={styles.mt2} role="status">
      <p>Left out, no valid tz or KT address or already in the list:</p>
      <ul>
        {lines.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
    </div>
  )
