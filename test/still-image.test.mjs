import test from 'node:test'
import assert from 'node:assert/strict'
import { isStillImage } from '../src/utils/still-image.mjs'

const bytes = (text) => new TextEncoder().encode(text)

test('photos and still PNG / WebP files can be resized', () => {
  assert.equal(isStillImage('image/jpeg', bytes('')), true)
  assert.equal(isStillImage('image/png', bytes('\x89PNG IHDR IDAT')), true)
  assert.equal(isStillImage('image/webp', bytes('RIFF....WEBPVP8 ')), true)
})

test('animated images are left alone', () => {
  assert.equal(isStillImage('image/gif', bytes('GIF89a')), false)
  assert.equal(isStillImage('image/png', bytes('\x89PNG IHDR acTL')), false)
  assert.equal(isStillImage('image/webp', bytes('RIFF....WEBPVP8XANIM')), false)
})

test('other files are left alone', () => {
  assert.equal(isStillImage('image/svg+xml', bytes('<svg>')), false)
  assert.equal(isStillImage('application/json', bytes('{}')), false)
  assert.equal(isStillImage('', bytes('')), false)
})
