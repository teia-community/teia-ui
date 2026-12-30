import useSWR from 'swr'
import { fetchGraphQL } from './api'

export interface YearStats {
  year: number
  mints: number
  artists: number
  collectors: number
  sales: number
  /** in mutez */
  volume: number
}

/**
 * Past years never change, and the indexer needs up to a minute to count the
 * sales of 2021. Later years are counted live; one can be added here once it
 * is over, but nothing breaks without it.
 */
const PAST_YEARS: YearStats[] = [
  [2021, 611941, 44331, 53834, 3821525, 10766735927092],
  [2022, 192180, 18995, 36258, 1039649, 2135337476503],
  [2023, 39341, 3831, 10177, 128726, 543941201561],
  [2024, 19495, 1578, 4580, 46186, 171055226477],
  [2025, 12890, 1091, 3029, 43662, 296995983491],
].map(([year, mints, artists, collectors, sales, volume]) => ({
  year,
  mints,
  artists,
  collectors,
  sales,
  volume,
}))

/** Sales on the marketplaces of Teia and hic et nunc. */
const SALE =
  'implements: {_eq: "SALE"}, type: {_in: ["TEIA_COLLECT", "HEN_COLLECT", "HEN_COLLECT_V2"]}'

const distinct = (column: string) =>
  `aggregate { count(columns: [${column}], distinct: true) }`

export function useYearStats() {
  const current = new Date().getUTCFullYear()

  return useSWR<{ years: YearStats[]; artists: number }>(
    `stats:years:${current}`,
    async () => {
      const live: number[] = []
      for (
        let year = PAST_YEARS[PAST_YEARS.length - 1].year + 1;
        year <= current;
        year++
      ) {
        live.push(year)
      }

      const { data, errors } = await fetchGraphQL(
        `query yearStats {
          artists: tokens_aggregate { ${distinct('artist_address')} }
          ${live
            .map((year) => {
              const range = `{_gte: "${year}-01-01", _lt: "${year + 1}-01-01"}`
              const minted = `where: {minted_at: ${range}}`
              const sold = `where: {${SALE}, timestamp: ${range}}`
              return `
          mints${year}: tokens_aggregate(${minted}) { aggregate { count } }
          artists${year}: tokens_aggregate(${minted}) { ${distinct(
            'artist_address'
          )} }
          sales${year}: events_aggregate(${sold}) { aggregate { count sum { price } } }
          collectors${year}: events_aggregate(${sold}) { ${distinct(
            'buyer_address'
          )} }`
            })
            .join('')}
        }`,
        'yearStats',
        {}
      )
      if (errors?.length) throw new Error(errors[0].message)

      const count = (alias: string) => Number(data[alias].aggregate.count)
      return {
        years: [
          ...PAST_YEARS,
          ...live.map((year) => ({
            year,
            mints: count(`mints${year}`),
            artists: count(`artists${year}`),
            collectors: count(`collectors${year}`),
            sales: count(`sales${year}`),
            volume: Number(data[`sales${year}`].aggregate.sum.price ?? 0),
          })),
        ],
        artists: count('artists'),
      }
    },
    { revalidateOnFocus: false, dedupingInterval: 300_000 }
  )
}
