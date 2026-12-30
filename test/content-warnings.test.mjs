import test from 'node:test'
import assert from 'node:assert/strict'
import { looksFlashing, looksNsfw } from '../src/utils/content-warnings.mjs'

test('tags that hint at NSFW content', () => {
  for (const tags of ['nsfw', 'art, NudeArt', 'nsfwmeme', 'erotic'])
    assert.equal(looksNsfw(tags), true, tags)
  for (const tags of ['', undefined, 'portrait,kinkajou', 'glitch'])
    assert.equal(looksNsfw(tags), false, String(tags))
})

test('tags that hint at flashing content', () => {
  for (const tags of ['glitchart', 'art, Psychedelic', 'psychadelic', 'flash'])
    assert.equal(looksFlashing(tags), true, tags)
  for (const tags of ['', undefined, 'flashback', 'upbeats', 'nude'])
    assert.equal(looksFlashing(tags), false, String(tags))
})

test('still images do not flash', () => {
  assert.equal(looksFlashing('glitch', 'image/png'), false)
  assert.equal(looksFlashing('glitch', 'image/jpeg'), false)
  assert.equal(looksFlashing('glitch', 'image/gif'), true)
  assert.equal(looksFlashing('glitch', 'video/mp4'), true)
})
