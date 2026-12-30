const ADDRESS = /\b(?:tz[1-4]|KT1)[1-9A-HJ-NP-Za-km-z]{33}\b/g

/** Whether pasted text is a list, instead of the content of one field. */
export const isPastedList = (text) =>
  /\n/.test(text.trim()) || (text.match(ADDRESS) || []).length > 1

/**
 * Add a pasted list of addresses to the participants. A number in a column
 * after the address (comma, semicolon or tab) is that person's shares.
 * `skipped` has the lines without a valid address and the repeated ones.
 */
export function addPastedList(participants, text) {
  const rows = participants.filter((p) => p.address).map((p) => ({ ...p }))
  const pasted = new Set()
  const skipped = []
  let hasShares = false

  for (const line of text.split(/\r?\n/).map((l) => l.trim())) {
    const addresses = line.match(ADDRESS) || []
    if (line && !addresses.length) skipped.push(line)

    const shares =
      addresses.length === 1
        ? line
            .split(addresses[0])[1]
            .split(/[,;\t]/)
            .map((column) => column.replace(/["%\s]/g, ''))
            .find((column) => /^\d+(\.\d+)?$/.test(column))
        : undefined

    for (const address of addresses) {
      if (pasted.has(address)) {
        skipped.push(line)
        continue
      }
      pasted.add(address)
      let row = rows.find((r) => r.address === address)
      if (!row) {
        row = { address }
        rows.push(row)
      }
      if (shares) {
        row.shares = Number(shares)
        hasShares = true
      }
    }
  }
  return { rows, skipped, hasShares }
}
