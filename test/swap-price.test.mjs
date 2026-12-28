import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getSwapPriceError } from '../src/utils/postMintSwap.js'

test('valid prices have no error', () => {
  for (const price of [
    '0',
    '0.1',
    '3.5',
    '.5',
    '5.',
    ' 8.2 ',
    '0.000001',
    '1000000',
    3.5,
  ]) {
    assert.equal(getSwapPriceError(price), '', `"${price}"`)
  }
})

test('anything else is refused instead of guessed', () => {
  for (const price of [
    '3,5',
    '1,000',
    '1.000,50',
    'abc',
    '3.5.1',
    '-1',
    '+1',
    '1e3',
    '.',
    '3 5',
    '0.0000001',
    '1000001',
    '3.5 tez',
    'NaN',
    '0x10',
  ]) {
    assert.match(getSwapPriceError(price), /^Invalid price/, `"${price}"`)
  }
})

test('a blank price asks for one', () => {
  for (const price of ['', ' ']) {
    assert.match(getSwapPriceError(price), /^Please enter a price/)
  }
})
