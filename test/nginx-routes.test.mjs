// A page that nginx doesn't know is looked up as a profile name, and then gets
// the link preview of whoever registered that name.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('nginx knows every page of the app', () => {
  const routes = readFileSync('src/index.jsx', 'utf8')
  const nginx = readFileSync('docker/nginx.conf', 'utf8')

  const location = nginx.match(
    /location ~\* "\^\/\(\(([^)]+)\)\(\/\|\$\)\|\(([^)]+)\)\/\.\)"/
  )
  assert.ok(location, 'location with the pages not found in nginx.conf')

  const paths = [
    ...routes.matchAll(/^ {6,8}<Route\b[^>]*?\bpath="([^":*][^"]*)"/gm),
  ].map((m) => m[1])
  assert.ok(paths.length > 30, 'routes not found in index.jsx')

  const firstParts = (list) =>
    [...new Set(list.map((path) => path.split('/')[0]))].filter(Boolean).sort()
  const pages = firstParts(paths.filter((path) => /^[^/]+(\/\*)?$/.test(path)))
  // Only a page with something after it: /kt is the profile of the user kt
  const parents = firstParts(paths).filter((name) => !pages.includes(name))

  assert.deepEqual(location[1].split('|'), pages)
  assert.deepEqual(location[2].split('|'), parents)
})
