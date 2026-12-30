/**
 * Anyone can put anything in the IPFS documents behind channels, comments,
 * curations and events. These give each field the type the pages expect, so one
 * malformed document cannot break a page.
 */

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)

const object = (v) => (isObject(v) ? v : {})

/** @returns {string} */
export const text = (v, fallback = '') => (typeof v === 'string' ? v : fallback)

/** @returns {string | undefined} */
const optionalText = (v) => text(v) || undefined

const id = (v) => (Number.isSafeInteger(v) && v >= 0 ? String(v) : text(v))

const amount = (v) => (Number.isFinite(v) && v >= 0 ? v : undefined)

const texts = (v) =>
  Array.isArray(v) ? v.filter((s) => typeof s === 'string') : []

const objects = (v) => (Array.isArray(v) ? v.filter(isObject) : [])

/** A `YYYY-MM-DD...` date that exists, or ''. */
const date = (v) =>
  /^\d{4}-\d{2}-\d{2}/.test(text(v)) && !Number.isNaN(Date.parse(v)) ? v : ''

/**
 * A chat message or comment, or null when it is not one of `type`.
 * @returns {{ content: string, embeds: { fa2: string, tokenId: string }[] } | null}
 */
export function postDocument(json, type) {
  if (json?.type !== type || typeof json.content !== 'string') return null
  return {
    content: json.content,
    embeds: objects(json.embeds)
      .map((e) => ({ fa2: text(e.fa2), tokenId: id(e.tokenId) }))
      .filter((e) => e.fa2 && e.tokenId),
  }
}

export function channelDocument(json, channelId) {
  const doc = object(json)
  return {
    type: 'teia-channel',
    version: 1,
    kind: doc.kind === 'dm' ? 'dm' : 'channel',
    name: text(doc.name, `Channel #${channelId}`),
    description: text(doc.description),
    image: optionalText(doc.image),
    participants: texts(doc.participants),
  }
}

export function curationDocument(json) {
  const doc = object(json)
  const fee = object(doc.fee)
  return {
    ...doc,
    title: text(doc.title),
    description: text(doc.description),
    cover_image: optionalText(doc.cover_image),
    cover_thumbnail: optionalText(doc.cover_thumbnail),
    tokens: objects(doc.tokens)
      .map((t) => ({
        ...t,
        fa2_address: text(t.fa2_address),
        token_id: id(t.token_id),
        fee_mutez: amount(t.fee_mutez),
        fee_bps: amount(t.fee_bps),
      }))
      .filter((t) => t.fa2_address && t.token_id),
    tags: texts(doc.tags),
    channels: objects(doc.channels)
      .filter((c) => id(c.id))
      .map((c) => ({ id: c.id, name: text(c.name) })),
    events: objects(doc.events)
      .map((e) => ({
        slug: text(e.slug),
        title: text(e.title),
        image: optionalText(e.image),
        startDate: optionalText(e.startDate),
      }))
      .filter((e) => e.slug),
    fee: {
      ...fee,
      global_mutez: amount(fee.global_mutez) ?? 0,
      global_bps: amount(fee.global_bps),
    },
  }
}

function recurrence(v) {
  if (!isObject(v) || !text(v.freq)) return undefined
  const { interval, count } = v
  return {
    freq: v.freq,
    interval:
      Number.isInteger(interval) && interval > 0 && interval <= 1000
        ? interval
        : 1,
    until: date(v.until) || undefined,
    count: Number.isInteger(count) && count > 0 ? count : undefined,
  }
}

export function eventDocument(json) {
  const doc = object(json)
  return {
    ...doc,
    title: text(doc.title),
    startDate: date(doc.startDate),
    endDate: date(doc.endDate) || undefined,
    location: optionalText(doc.location),
    locations: texts(doc.locations),
    description: optionalText(doc.description),
    links: objects(doc.links)
      .filter((l) => text(l.url))
      .map((l) => ({ label: text(l.label), url: l.url })),
    images: texts(doc.images),
    recurrence: recurrence(doc.recurrence),
    color: optionalText(doc.color),
    author: text(doc.author),
    tags: texts(doc.tags),
  }
}

export function wikiDocument(json) {
  const doc = object(json)
  return {
    ...doc,
    title: text(doc.title),
    slug: text(doc.slug),
    parent: text(doc.parent) || null,
    content: text(doc.content),
    author: text(doc.author),
    summary: optionalText(doc.summary),
  }
}

/** The custom license of an OBJKT; only the fields its page prints. */
export function licenseDocument(json) {
  const doc = object(json)
  const clauses = object(doc.clauses)
  return {
    clauses: {
      ...clauses,
      exclusiveRights: text(clauses.exclusiveRights),
      expirationDate: text(clauses.expirationDate),
      customUri: text(clauses.customUri),
      addendum: text(clauses.addendum),
    },
    documentText: text(doc.documentText),
  }
}
