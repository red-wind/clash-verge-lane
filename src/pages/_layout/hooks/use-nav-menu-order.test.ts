import { expect, it } from 'vitest'

import { resolveMenuOrder } from './use-nav-menu-order'

it('places new sidebar entries after their default neighbor without reordering saved items', () => {
  const paths = ['/', '/rules', '/a', '/b', '/logs', '/settings']
  const items = new Map(paths.map((path) => [path, { path }]))
  const previous = ['/', '/settings', '/rules', '/rules', '/gone', '/logs']
  const upgraded = ['/', '/settings', '/rules', '/a', '/b', '/logs']
  expect(resolveMenuOrder(previous, paths, items)).toEqual(upgraded)
  expect(resolveMenuOrder(upgraded, paths, items)).toEqual(upgraded)
  expect(resolveMenuOrder(null, paths, items)).toEqual(paths)
})
