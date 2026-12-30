import { Loading } from '@atoms/loading'
import { useYearStats } from '@data/year-stats'
import styles from '@style'

const num = (value) => value.toLocaleString()
const tez = (mutez) => Math.round(mutez / 1e6).toLocaleString()

export default function YearsSection() {
  const { data, error, isValidating } = useYearStats()

  if (!data) {
    if (error && !isValidating) {
      return <p className={styles.muted}>Couldn’t load the years.</p>
    }
    return <Loading message="Loading years…" />
  }

  const { years, artists } = data
  const total = (key) => years.reduce((sum, year) => sum + year[key], 0)
  const current = new Date().getUTCFullYear()

  return (
    <div className={styles.section}>
      <p className={styles.muted}>
        Artworks minted per year, and their sales on Teia and hic et nunc. Sales
        on objkt.com are not included here.
      </p>

      <div className={styles.table_wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Year</th>
              <th>Minted</th>
              <th>Artists</th>
              <th>Collectors</th>
              <th>Sales</th>
              <th>Volume (tez)</th>
            </tr>
          </thead>
          <tbody>
            {[...years].reverse().map((row) => (
              <tr key={row.year}>
                <td>
                  {row.year}
                  {row.year === current && (
                    <span className={styles.ytd}> so far</span>
                  )}
                </td>
                <td>{num(row.mints)}</td>
                <td>{num(row.artists)}</td>
                <td>{num(row.collectors)}</td>
                <td>{num(row.sales)}</td>
                <td>{tez(row.volume)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>All time</td>
              <td>{num(total('mints'))}</td>
              <td>{num(artists)}</td>
              <td>—</td>
              <td>{num(total('sales'))}</td>
              <td>{tez(total('volume'))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
