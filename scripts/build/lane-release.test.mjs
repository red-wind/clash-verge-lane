import assert from 'node:assert/strict'
import { test } from 'node:test'

import { planRelease } from './lane-release.mjs'

test('bump the highest stable Lane patch, ignoring previews and upstream tags', () => {
  const tags = ['lane-0.3.9', 'v2.6.1', 'lane-0.3.10', 'lane-1.0.0-preview.1']
  assert.deepEqual(planRelease(tags, ['v2.6.1']), {
    version: '0.3.11',
    publish: true,
  })
  assert.throws(() => planRelease(['v2.6.1'], []), /No stable Lane tag/)
})

test('rebuilding an already tagged commit never publishes a new version', () => {
  assert.deepEqual(planRelease(['lane-0.3.2'], ['lane-0.2.0']), {
    version: '0.2.0',
    publish: false,
  })
})
