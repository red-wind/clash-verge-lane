import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import { TestCard } from './test-card'

const state = vi.hoisted(() => {
  const verge: IVergeConfig = { test_list: null }
  return {
    verge,
    patchVerge: vi.fn().mockResolvedValue(undefined),
    viewer: vi.fn((_props: { testList: IVergeTestItem[] }) => null),
  }
})

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: (setup: () => void) => setup(),
}))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))
vi.mock('@/hooks/use-verge', () => ({ useVerge: () => state }))
vi.mock('@/components/base', () => ({ SortableItem: 'div' }))
vi.mock('@/components/test/test-item', () => ({ TestItem: () => null }))
vi.mock('@/components/test/test-viewer', () => ({ TestViewer: state.viewer }))
vi.mock('@/services/bus', () => ({ emitTestAll: vi.fn() }))
vi.mock('@/services/notice-service', () => ({ showNotice: { error: vi.fn() } }))

it('opens the default test list without competing with core startup', () => {
  state.verge = { test_list: null }
  renderToStaticMarkup(createElement(TestCard))
  renderToStaticMarkup(createElement(TestCard))
  expect(state.patchVerge).not.toHaveBeenCalled()
  expect(state.viewer.mock.lastCall?.[0].testList).toContainEqual(
    expect.objectContaining({ name: 'Apple' }),
  )
})

it('keeps an explicitly cleared list empty', () => {
  state.verge = { test_list: [] }
  renderToStaticMarkup(createElement(TestCard))
  expect(state.viewer.mock.lastCall?.[0].testList).toEqual([])
})
