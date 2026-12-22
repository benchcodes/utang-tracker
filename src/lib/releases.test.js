import test from 'node:test'
import assert from 'node:assert/strict'
import { LATEST_RELEASE, RELEASES, formatReleaseDate } from './releases.js'

test('release notes are newest first and complete', () => {
  assert.ok(RELEASES.length >= 2)
  assert.equal(LATEST_RELEASE, RELEASES[0])

  const versions = RELEASES.map((release) => release.version)
  assert.equal(new Set(versions).size, versions.length)
  assert.deepEqual(
    versions,
    [...versions].sort((a, b) => b.localeCompare(a, undefined, { numeric: true })),
  )

  for (const release of RELEASES) {
    assert.match(release.version, /^\d+\.\d+\.\d+$/)
    assert.match(release.date, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(release.title.trim().length > 0)
    assert.ok(Array.isArray(release.highlights) && release.highlights.length > 0)
    assert.ok(
      release.highlights.every((item) => typeof item === 'string' && item.trim().length > 0),
    )
  }
})

test('release dates format for Settings', () => {
  assert.equal(formatReleaseDate('2026-12-22'), 'December 22, 2026')
  assert.equal(formatReleaseDate(''), '')
  assert.equal(formatReleaseDate('not-a-date'), 'not-a-date')
})
