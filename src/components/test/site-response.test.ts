import { expect, it } from 'vitest'

import { groupTargets, runSiteChecks, type SiteResult } from './site-response'

it('keeps the first target order and all names sharing a host', () => {
  expect(
    groupTargets([
      { name: 'X', host: 'x.com' },
      { name: 'A', host: 'www.example.com' },
      { name: 'B', host: 'WWW.Example.com' },
    ]),
  ).toEqual([
    { host: 'x.com', names: ['X'] },
    { host: 'www.example.com', names: ['A', 'B'] },
  ])
})

it('stops dispatching queued hosts and ignores late replies from the old run', async () => {
  const controller = new AbortController()
  const requested: string[] = []
  const results: SiteResult[] = []
  const run = runSiteChecks(
    ['a', 'b', 'c', 'd', 'e'],
    controller.signal,
    async (host) => {
      requested.push(host)
      return { status: 200, elapsedMs: 24 }
    },
    (_, result) => results.push(result),
  )
  expect(requested).toEqual(['a', 'b', 'c'])
  controller.abort()
  await run
  expect(requested).toEqual(['a', 'b', 'c'])
  expect(results).toEqual(['testing', 'testing', 'testing'])
})

it('reports HTTP responses separately from transport failures and continues the batch', async () => {
  const results = new Map<string, SiteResult>()
  await runSiteChecks(
    ['a', 'b', 'c', 'd'],
    new AbortController().signal,
    async (host) => {
      if (host === 'a') throw new Error('Timed out')
      return { status: host === 'b' ? 403 : 302, elapsedMs: 38 }
    },
    (host, result) => results.set(host, result),
  )
  expect(results.get('a')).toBe('failed')
  expect(results.get('b')).toEqual({ status: 403, elapsedMs: 38 })
  expect(results.get('d')).toEqual({ status: 302, elapsedMs: 38 })
})
