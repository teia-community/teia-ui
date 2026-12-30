import test from 'node:test'
import assert from 'node:assert/strict'
import { lagText } from '../src/utils/indexer-lag.mjs'

test('nothing to say when the indexer keeps up', () => {
  assert.equal(lagText(1000, 1000), null)
  assert.equal(lagText(1002, 1000), null)
  assert.equal(lagText(951, 1000), null)
})

test('nothing to say when a level is unknown', () => {
  assert.equal(lagText(undefined, 1000), null)
  assert.equal(lagText(1000, undefined), null)
  assert.equal(lagText(NaN, 1000), null)
  assert.equal(lagText(0, 1000), null)
})

test('says how far behind it is', () => {
  assert.equal(lagText(10000, 10050), 'about 5 minutes')
  assert.equal(lagText(10000, 10600), 'about 1 hour')
  assert.equal(lagText(10000, 16000), 'about 10 hours')
  assert.equal(lagText(10000, 53200), 'about 3 days')
})
