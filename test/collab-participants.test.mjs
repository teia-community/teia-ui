import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addPastedList,
  contractShares,
  equalShares,
  isPastedList,
  missingData,
} from '../src/utils/collab-participants.mjs'

const A = 'tz1cYwWMmsMS9kFVu4Rk4HwXP6x4SkPQo6Cj'
const B = 'tz2RQP3GBNhZgPeUk3Wnj2aGZsgNofufAo9Q'
const K = 'KT1UjZCZ2jaNZdtLwTGS3Z9q1Q92ebDzgJ2f'

test('reads shares after the address', () => {
  const text = `Artist 7, ${A}, 60\n${B}\t30.5%\r\n${K}; "10"\n`
  assert.deepEqual(addPastedList([], text), {
    rows: [
      { address: A, shares: 60 },
      { address: B, shares: 30.5 },
      { address: K, shares: 10 },
    ],
    skipped: [],
    hasShares: true,
  })
})

test('a number before the address is not a share', () => {
  const { rows, hasShares } = addPastedList([], `1, ${A}\n2, ${B}`)
  assert.deepEqual(rows, [{ address: A }, { address: B }])
  assert.equal(hasShares, false)
})

test('keeps the people already there, and updates their shares', () => {
  const current = [{ address: A, shares: 5, name: 'x' }, { address: '' }]
  assert.deepEqual(addPastedList(current, `${B}, 3\n${A}, 7`).rows, [
    { address: A, shares: 7, name: 'x' },
    { address: B, shares: 3 },
  ])
})

test('reports bad and repeated lines', () => {
  const { rows, skipped } = addPastedList(
    [],
    `${A}\n\nartist.tez\n${B.slice(0, 30)}\n${B}x\n${A}`
  )
  assert.deepEqual(rows, [{ address: A }])
  assert.deepEqual(skipped, ['artist.tez', B.slice(0, 30), `${B}x`, A])
})

test('tells a list from the content of one field', () => {
  assert.equal(isPastedList(A), false)
  assert.equal(isPastedList(`${A}\n`), false)
  assert.equal(isPastedList('30'), false)
  assert.equal(isPastedList(`${A}, ${B}`), true)
  assert.equal(isPastedList(`${A}\n${B}`), true)
})

test('finds what is not filled in, but ignores empty rows', () => {
  const rows = [
    { address: A, shares: 5 },
    { address: B },
    { address: K, shares: 0 },
    { address: 'tz1short', shares: 5 },
    { shares: 5 },
    { address: '' },
  ]
  assert.deepEqual(missingData(rows), { addresses: 2, shares: 2 })
})

test('splits the rest equally', () => {
  assert.equal(equalShares(4, []), 25)
  assert.equal(equalShares(2, [{ shares: 60 }, {}]), 20)
  assert.equal(equalShares(1, [{ shares: 99.9 }, { shares: 0.1 }]), 50)
  assert.equal(
    equalShares(2, [{ shares: 33 }, { shares: 33 }, { shares: 33 }]),
    33
  )
  assert.equal(equalShares(200, []), 0.5)
})

test('adds up the shares of someone listed twice', () => {
  const core = [
    { address: A, shares: 50 },
    { address: B, shares: 50 },
  ]
  const others = [{ address: A, shares: 10 }, { address: K }]
  assert.deepEqual(contractShares(core, others), {
    [A]: { share: 60000, isCore: true },
    [B]: { share: 50000, isCore: true },
  })
})
