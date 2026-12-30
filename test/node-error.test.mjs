import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nodeErrorText } from '../src/utils/node-error.mjs'

const NODE = 'https://node.example'

test('a node that does not work is named, with what to do', () => {
  const text = nodeErrorText({ name: 'HttpRequestFailed' }, NODE)
  assert.match(text, /https:\/\/node\.example doesn’t answer\. Choose another/)
  assert.match(
    nodeErrorText({ name: 'HttpResponseError', status: 503, body: '' }, NODE),
    /gives an error \(503\)/
  )
})

test('a refusal by the chain is not blamed on the node', () => {
  const body = '[{"id":"proto.024-PtTALLiN.contract.balance_too_low"}]'
  assert.equal(
    nodeErrorText({ name: 'HttpResponseError', status: 500, body }, NODE),
    null
  )
  assert.equal(nodeErrorText(new Error('Aborted'), NODE), null)
})

test('an unreadable answer counts only when it came from the node', () => {
  const error = new SyntaxError('Unexpected token <')
  assert.equal(nodeErrorText(error, NODE), null)
  assert.match(nodeErrorText(error, NODE, true), /unexpected answer/)
})
