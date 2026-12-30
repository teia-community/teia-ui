/**
 * What to tell the user when an operation fails because of their RPC node, or
 * null when the node works and it is the chain that refuses the operation.
 *
 * `fromNode` is for errors that can only come from the node, like an answer
 * that isn't JSON.
 */
export function nodeErrorText(error, node, fromNode = false) {
  let problem
  switch (error?.name) {
    case 'HttpRequestFailed':
    case 'HttpTimeoutError':
      problem = 'doesn’t answer'
      break
    case 'HttpResponseError':
      // The chain's own errors, like a balance that is too low
      if (error.status === 400 || /"proto\./.test(error.body)) return null
      problem = `gives an error (${error.status})`
      break
    default:
      if (!fromNode) return null
      problem = 'gives an unexpected answer'
  }
  return `Your RPC node ${node} ${problem}. Choose another one under “RPC Node” in the settings and try again.`
}
