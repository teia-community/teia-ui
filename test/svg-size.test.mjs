import test from 'node:test'
import assert from 'node:assert/strict'
import { svgSize } from '../src/utils/svg-size.mjs'

test('fixed sizes are read in pixels', () => {
  assert.deepEqual(svgSize({ width: '800', height: '1160' }), {
    width: 800,
    height: 1160,
  })
  assert.deepEqual(svgSize({ width: '800px', height: ' 40.5 PX' }), {
    width: 800,
    height: 40.5,
  })
  assert.deepEqual(svgSize({ width: '1in', height: '72pt' }), {
    width: 96,
    height: 96,
  })
})

test('a missing side follows from the viewBox', () => {
  assert.deepEqual(svgSize({ width: '200', viewBox: '0 0 100 50' }), {
    width: 200,
    height: 100,
  })
  assert.deepEqual(svgSize({ height: '200', viewBox: '0,0,100,50' }), {
    width: 400,
    height: 200,
  })
})

test('SVGs that adapt to their frame have no fixed size', () => {
  assert.equal(svgSize({ viewBox: '0 0 300 300' }), undefined)
  assert.equal(
    svgSize({ width: '100%', height: '100%', viewBox: '0 0 300 300' }),
    undefined
  )
  assert.equal(svgSize({ width: '100%' }), undefined)
  assert.equal(svgSize({ width: '0', height: '0' }), undefined)
  assert.equal(svgSize({ width: '50vw', height: '10em' }), undefined)
  assert.equal(svgSize({ width: null, height: null, viewBox: null }), undefined)
})
