import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'

import { useProxySite } from './use-proxy-site'

const profiles = {
  current: 'A',
  items: ['A', 'B', 'C'].map((uid) => ({ uid, type: 'remote' })),
}

vi.mock('@/hooks/use-profiles', () => ({
  useProfiles: () => ({
    profiles,
    current: profiles.items.find(({ uid }) => profiles.current === uid),
  }),
}))
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) =>
    snapshot(),
}))

afterEach(() => vi.unstubAllGlobals())

function setup() {
  const storage = new Map<string, string>()
  const localStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  }
  vi.stubGlobal('window', { localStorage })
  vi.stubGlobal('localStorage', localStorage)
  function switchTo(profile: string) {
    profiles.current = profile
    const Details = vi.fn((_props: ReturnType<typeof useProxySite>) => null)
    function Settings() {
      return createElement(Details, useProxySite())
    }
    renderToStaticMarkup(createElement(Settings))
    return Details.mock.lastCall![0]
  }
  return { storage, switchTo }
}

it('uses the last manual setting for unconfigured profiles and respects explicit choices', () => {
  const { switchTo } = setup()
  switchTo('A').save('https://ChatGPT.com/', true)
  expect(switchTo('B')).toMatchObject({ enabled: true, host: 'chatgpt.com' })
  switchTo('B').save('x.com', false)
  expect(switchTo('A')).toMatchObject({ enabled: true, host: 'chatgpt.com' })
  switchTo('A').save('example.org', true)
  expect(switchTo('B')).toMatchObject({ enabled: false, host: 'x.com' })
  expect(switchTo('C')).toMatchObject({ enabled: true, host: 'example.org' })
})

it('inherits a single legacy preference without guessing among conflicting profiles', () => {
  const { storage, switchTo } = setup()
  storage.set('proxy-site-test:A', '{"enabled":true,"host":"chatgpt.com"}')
  expect(switchTo('B')).toMatchObject({ enabled: true, host: 'chatgpt.com' })
  expect(storage.size).toBe(1)
  storage.set('proxy-site-test:C', '{"enabled":true,"host":"example.org"}')
  expect(switchTo('B')).toMatchObject({ enabled: false, host: 'x.com' })
})
