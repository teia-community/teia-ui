// Guesses from the tags of a mint whether a content warning is missing. The
// form only asks about it, the artist decides.

const NSFW = /nsfw|nfsw|nude|nudity|erotic|^(porn|hentai|fetish|kink)$/i
const FLASHING =
  /glitch|glych|epilep|seizure|strob|flicker|trippy|psych[ae]delic|^(flash|flashing|neonart|beats)$/i

const matches = (tags, pattern) =>
  String(tags || '')
    .split(',')
    .some((tag) => pattern.test(tag.trim()))

/** @param {string} tags - comma separated */
export const looksNsfw = (tags) => matches(tags, NSFW)

/**
 * @param {string} tags - comma separated
 * @param {string} [mimeType] - of the artifact, once there is one
 */
export const looksFlashing = (tags, mimeType) =>
  // a still image does not flash
  !['image/jpeg', 'image/png'].includes(mimeType) && matches(tags, FLASHING)
