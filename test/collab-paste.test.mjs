import test from 'node:test'
import assert from 'node:assert/strict'
import { addPastedList, isPastedList } from '../src/utils/collab-paste.mjs'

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
