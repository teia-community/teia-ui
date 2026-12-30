import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  channelDocument,
  curationDocument,
  eventDocument,
  licenseDocument,
  postDocument,
  wikiDocument,
} from '../src/utils/documents.mjs'
import { expandOccurrences } from '../src/data/calendar-chain/recurrence.mjs'

const WRONG = [null, 5, 'text', [], [null], { a: 1 }, true]

/** Text fields hold text and lists hold no null, whatever came in. */
function check(doc, texts, lists) {
  for (const key of texts) {
    assert.ok(
      ['string', 'undefined'].includes(typeof (doc[key] ?? undefined)),
      key
    )
  }
  for (const key of lists) {
    assert.ok(Array.isArray(doc[key]) && !doc[key].includes(null), key)
  }
}

test('any value in any field gives a document the pages can show', () => {
  const kinds = [
    [
      (v) => channelDocument(v, '1'),
      ['name', 'description', 'image'],
      ['participants'],
    ],
    [
      curationDocument,
      ['title', 'description', 'cover_image', 'cover_thumbnail'],
      ['tokens', 'tags', 'channels', 'events'],
    ],
    [
      eventDocument,
      ['title', 'startDate', 'endDate', 'location', 'description', 'color'],
      ['locations', 'links', 'images', 'tags'],
    ],
    [wikiDocument, ['title', 'slug', 'parent', 'content', 'summary'], []],
    [licenseDocument, ['documentText'], []],
  ]
  for (const [clean, texts, lists] of kinds) {
    for (const v of WRONG) {
      check(clean(v), texts, lists)
      const doc = Object.fromEntries([...texts, ...lists].map((k) => [k, v]))
      check(clean({ ...doc, fee: v, clauses: v, recurrence: v }), texts, lists)
    }
  }
})

test('good documents come through unchanged', () => {
  const channel = {
    type: 'teia-channel',
    version: 1,
    kind: 'dm',
    name: 'a',
    description: 'b',
    image: 'ipfs://c',
    participants: ['tz1a', 'tz1b'],
  }
  assert.deepEqual(channelDocument(channel, '1'), channel)

  const curation = {
    schema_version: 2,
    title: 'a',
    description: 'b',
    cover_image: 'ipfs://c',
    cover_thumbnail: 'ipfs://d',
    display: { layout: 'list' },
    tokens: [{ fa2_address: 'KT1a', token_id: '1', fee_mutez: 5, fee_bps: 1 }],
    tags: ['x'],
    channels: [{ id: 3, name: 'c' }],
    events: [
      { slug: 's', title: 't', image: 'ipfs://i', startDate: '2026-01-01' },
    ],
    fee: { mode: 'global', unit: 'tez', global_mutez: 7, global_bps: 0 },
    owner: 'tz1a',
  }
  assert.deepEqual(curationDocument(curation), curation)

  const event = {
    title: 'a',
    startDate: '2026-01-01T10:00',
    endDate: '2026-01-01T12:00',
    location: 'x',
    locations: ['x'],
    description: 'd',
    links: [{ label: 'l', url: 'https://a.b' }],
    images: ['ipfs://i'],
    recurrence: {
      freq: 'WEEKLY',
      interval: 2,
      until: '2026-02-01',
      count: undefined,
    },
    color: '#ffffff',
    author: 'tz1a',
    tags: ['x'],
    channels: [{ id: '1', name: 'c' }],
  }
  assert.deepEqual(eventDocument(event), event)
})

test('postDocument needs the right type and text', () => {
  const post = {
    type: 't',
    content: 'hi',
    embeds: [{ fa2: 'KT1a', tokenId: '1' }],
  }
  assert.deepEqual(postDocument(post, 't'), {
    content: 'hi',
    embeds: [{ fa2: 'KT1a', tokenId: '1' }],
  })
  assert.equal(postDocument(post, 'other'), null)
  assert.equal(postDocument({ type: 't', content: { a: 1 } }, 't'), null)
  assert.equal(postDocument(null, 't'), null)
  assert.deepEqual(postDocument({ ...post, embeds: 'x' }, 't').embeds, [])
  assert.deepEqual(
    postDocument({ ...post, embeds: [null, {}] }, 't').embeds,
    []
  )
})

test('an event with a date or repeat that cannot exist does not throw', () => {
  const window = { windowStart: '2026-01-01', windowEnd: '2027-01-01' }
  const rules = [
    { freq: 'YEARLY', interval: 1e9 },
    { freq: 'DAILY', interval: 'x', until: 5, count: {} },
    { freq: { a: 1 } },
  ]
  for (const startDate of [
    '2026-01-01TfooZ',
    '2026-01-01T10:00:00Z',
    '2026-99-99',
    5,
  ]) {
    for (const recurrence of rules) {
      const doc = eventDocument({
        startDate,
        endDate: '2026-01-01TxZ',
        recurrence,
      })
      expandOccurrences(doc.startDate, doc.endDate, doc.recurrence, window)
    }
  }
  assert.equal(eventDocument({ startDate: '2026-01-01TfooZ' }).startDate, '')
})
