// Web addresses in plain text (chat messages), split out so they can be shown
// as links. Trailing punctuation stays text: "see https://teia.art/copyright."
// links the address without the full stop.
const URL_PATTERN = /https?:\/\/[^\s<>"]+/g

export function splitLinks(text) {
  const parts = []
  let last = 0
  for (const match of text.matchAll(URL_PATTERN)) {
    const href = match[0].replace(/[.,;:!?)\]'"]+$/, '')
    if (match.index > last) parts.push({ text: text.slice(last, match.index) })
    parts.push({ text: href, href })
    last = match.index + href.length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}
