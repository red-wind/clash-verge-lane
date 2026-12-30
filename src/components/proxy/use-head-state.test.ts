import { expect, test, vi } from 'vitest'

import { DEFAULT_STATE, nextSortType, parseHeadState } from './use-head-state'

vi.mock('@/hooks/use-profiles', () => ({}))

test('site sorting follows name sorting only with a target', () => {
  expect(nextSortType(0, true)).toBe(1)
  expect(nextSortType(1, true)).toBe(2)
  expect(nextSortType(2, false)).toBe(0)
  expect(nextSortType(2, true)).toBe(3)
  expect(nextSortType(3, true)).toBe(0)
})

test('restores site sorting from full and partial per-group settings', () => {
  const saved = { ...DEFAULT_STATE, sortType: 3 }
  expect(parseHeadState(saved)).toBe(saved)
  expect(parseHeadState({ sortType: 3 })?.sortType).toBe(3)
  expect(parseHeadState({ sortType: 4 })?.sortType).toBe(0)
  expect(parseHeadState({ sortType: '3' })?.sortType).toBe(0)
})
