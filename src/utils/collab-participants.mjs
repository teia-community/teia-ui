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

/** What misses before these participants can go in a contract. */
export function missingData(participants) {
  const isAddress = (address) =>
    /^(tz[1-4]|KT1)[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)
  const started = participants.filter((p) => p.address || p.shares)
  return {
    addresses: started.filter((p) => !isAddress(p.address)).length,
    shares: started.filter((p) => isAddress(p.address) && !(p.shares > 0))
      .length,
  }
}

/**
 * Shares for each of the `count` people without any: an equal part of what is
 * left of 100, or as much as the others get on average when that is under 1.
 */
export function equalShares(count, others) {
  const given = others.map((p) => p.shares).filter((shares) => shares > 0)
  const total = given.reduce((sum, shares) => sum + shares, 0)
  const part = (100 - total) / count
  const shares = part < 1 && given.length ? total / given.length : part
  return Math.max(Math.floor(shares * 100 + 1e-6) / 100, 0.01)
}

/** One entry per address for the contract, also when someone is listed twice. */
export function contractShares(collaborators, beneficiaries) {
  const data = {}
  const add = (isCore) => (participant) => {
    const { address, shares } = participant
    if (!shares) return
    data[address] = {
      share: (data[address]?.share || 0) + Math.floor(shares * 1000),
      isCore: isCore || Boolean(data[address]?.isCore),
    }
  }
  collaborators.forEach(add(true))
  beneficiaries.forEach(add(false))
  return data
}
