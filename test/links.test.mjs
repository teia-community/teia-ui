import { test } from 'node:test'
import assert from 'node:assert/strict'
import { splitLinks } from '../src/utils/links.mjs'

test('links addresses, leaving trailing punctuation and other text alone', () => {
  assert.deepEqual(splitLinks('system: https://teia.art/copyright. Licensed'), [
    { text: 'system: ' },
    { text: 'https://teia.art/copyright', href: 'https://teia.art/copyright' },
    { text: '. Licensed' },
  ])
  const form =
    'https://teia.cafe/register/teia-licensing/?invite=display&artist=tz1abc'
  assert.deepEqual(splitLinks(`Here is the form: ${form}\n\nHopefully`), [
    { text: 'Here is the form: ' },
    { text: form, href: form },
    { text: '\n\nHopefully' },
  ])
})

test('leaves text without web addresses as it is', () => {
  assert.deepEqual(splitLinks('javascript:alert(1) and www.x.com'), [
    { text: 'javascript:alert(1) and www.x.com' },
  ])
})
