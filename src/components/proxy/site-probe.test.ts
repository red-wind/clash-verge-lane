import { afterEach, expect, it, vi } from 'vitest'

import delayManager from '@/services/delay'
import {
  resolveMember,
  type ProxyNodeView,
  type ProxyViewV1,
} from '@/types/proxy-view'

import {
  activeSiteNode,
  eligibleNodes,
  groupNodes,
  normalizeSite,
  probeNodes,
  readNodeDelays,
  readSiteDelays,
  regularView,
  rememberProbe,
  saveSiteDelay,
  siteInstance,
  siteRevision,
} from './site-probe'
import { filterSort } from './use-filter-sort'

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function node(
  recordId: string,
  proxyName: string,
  providerName?: string,
): ProxyNodeView {
  return {
    recordId,
    name: proxyName,
    type: 'Vmess',
    history: [{ delay: 186, time: 'before' }],
    udp: false,
    xudp: false,
    tfo: false,
    mptcp: false,
    smux: false,
    source: providerName
      ? { kind: 'provider', proxyName, providerName }
      : { kind: 'core', proxyName },
  }
}

const a = node('a', 'Tokyo')
const b = node('b', 'Tokyo', 'B')
const c = node('c', 'Paris')
const direct = node('d', 'DIRECT')
const refs = [a, b, c, a, direct].map(({ name, recordId }) => ({
  kind: 'node' as const,
  name,
  recordId,
}))
const view: ProxyViewV1 = {
  schemaVersion: 1,
  orderSource: 'runtime',
  providerState: 'ready',
  global: null,
  direct: 'd',
  records: { a, b, c, d: direct },
  groups: [
    {
      name: 'group',
      type: 'Selector',
      history: [],
      members: refs,
      udp: false,
      xudp: false,
      tfo: false,
      mptcp: false,
      smux: false,
    },
  ],
  providers: [
    {
      name: 'B',
      vehicleType: 'HTTP',
      updatedAt: 'before',
      proxyRecordIds: ['b'],
    },
  ],
  standalone: ['a', 'c', 'd'],
}

it('accepts only public hostnames and bare HTTPS roots', () => {
  expect(normalizeSite(' HTTPS://X.Com/ ')).toBe('x.com')
  expect(normalizeSite('bücher.de')).toBe('xn--bcher-kva.de')
  for (const input of [
    '',
    'localhost',
    'printer.local',
    'office.internal',
    'home.arpa',
    'x.onion',
    'co.uk',
    '127.0.0.1',
    'https://[::1]/',
    '0x7f000001',
    '127.1',
    '2130706433',
    'http://example.org',
    'https://user:pass@example.org',
    'https://@example.org',
    'example.org:443',
    'example.org?token',
    'example.org#section',
    'example.org/.',
    'example.org/path',
    'example.org\\path',
    'example%2Eorg',
    'ex ample.org',
  ])
    expect(normalizeSite(input), input).toBeUndefined()
})

it('probes the full group once per eligible endpoint, including distinct providers', () => {
  expect(groupNodes(view, 'group', eligibleNodes(view), 10000)).toEqual({
    nodes: [a, b, c],
    skipped: [],
  })
})

it('skips failed regular delays but still tests nodes with no history', () => {
  const fresh = { ...c, history: [] }
  const current = {
    ...view,
    records: {
      ...view.records,
      a: { ...a, history: [{ delay: 0, time: 'before' }] },
      b: { ...b, history: [{ delay: 3500, time: 'before' }] },
      c: fresh,
    },
  }
  expect(groupNodes(current, 'group', eligibleNodes(current), 3000)).toEqual({
    nodes: [fresh],
    skipped: ['a', 'b'],
  })
  expect(
    groupNodes(current, 'group', eligibleNodes(current), 5000).skipped,
  ).toEqual(['a'])
})

it('ignores a shared delay cache for names used by multiple providers', () => {
  const selected = {
    ...view,
    groups: [{ ...view.groups[0], name: 'duplicate' }],
    records: {
      ...view.records,
      a: {
        ...node('a', 'Tokyo', 'A'),
        history: [{ delay: 0, time: 'before' }],
      },
    },
  }
  delayManager.setDelay('Tokyo', 'duplicate', 0)
  expect(
    groupNodes(selected, 'duplicate', eligibleNodes(selected), 5000),
  ).toEqual({
    nodes: [b, c],
    skipped: ['a'],
  })
})

it('does not skip a node using a cached failure from another profile', () => {
  const selected = { ...view, groups: [{ ...view.groups[0], name: 'old' }] }
  const { updatedAt } = delayManager.setDelay('Paris', 'old', 0)
  const eligible = eligibleNodes(selected)
  expect(
    groupNodes(selected, 'old', eligible, 5000, updatedAt).skipped,
  ).toEqual(['c'])
  expect(
    groupNodes(selected, 'old', eligible, 5000, updatedAt + 5).skipped,
  ).toEqual([])
})

it('skips hidden, built-in, chain and ambiguous targets', () => {
  const records = {
    ...view.records,
    duplicate: node('duplicate', 'Tokyo', 'B'),
    blocked: { ...node('blocked', 'Block'), type: 'RejectDrop' },
    chain: { ...node('chain', 'Chain example'), type: 'Chain' },
    hide: { ...node('hide', 'hidden'), hidden: true },
    relay: node('relay', 'Relay'),
    fallback: node('fallback', 'Fallback'),
  }
  expect([...eligibleNodes({ ...view, records })]).toEqual([
    'a',
    'c',
    'relay',
    'fallback',
  ])
})

it('invalidates readings for a changed source, provider or profile but ignores delay history', () => {
  const revision = siteRevision('A', 1, view)
  expect(
    siteRevision('A', 1, {
      ...view,
      records: { ...view.records, a: { ...a, history: [] } },
    }),
  ).toBe(revision)
  expect(siteRevision('B', 1, view)).not.toBe(revision)
  expect(siteRevision('A', 2, view)).not.toBe(revision)
  expect(
    siteRevision('A', 1, {
      ...view,
      records: { ...view.records, a: node('a', 'new') },
    }),
  ).not.toBe(revision)
  expect(
    siteRevision('A', 1, {
      ...view,
      providers: [{ ...view.providers[0], updatedAt: 'after' }],
    }),
  ).not.toBe(revision)
})

it('restores completed readings by target and subscription without reviving active probes', () => {
  const revision = siteRevision('restore', 1, view)
  saveSiteDelay(revision, 'x.com', 'a', 320)
  saveSiteDelay(revision, 'x.com', 'b', 0)
  saveSiteDelay(revision, 'x.com', 'c', -1)
  saveSiteDelay(revision, 'x.com', 'a', -2)
  const visible = readSiteDelays(revision, 'x.com')
  expect(Object.fromEntries(visible)).toEqual({ a: 320, b: 0, c: -1 })
  visible.clear()
  expect(readSiteDelays(revision, 'chatgpt.com').size).toBe(0)
  expect(readSiteDelays(siteRevision('restore', 2, view), 'x.com').size).toBe(0)
  expect(readSiteDelays(siteRevision('other', 1, view), 'x.com').size).toBe(0)
  expect(readSiteDelays(revision, 'x.com').get('a')).toBe(320)
})

it('recovers both pages after the core rebuilds the same subscription with new instance IDs', () => {
  const loaded = (id: string) => ({
    ...view,
    records: { ...view.records, a: { ...a, id } },
  })
  const initial = siteRevision('first', 42, loaded('initial'))
  const next = siteRevision('second', 42, loaded('other'))
  const back = siteRevision('first', 42, loaded('reloaded'))
  expect(siteInstance(loaded('initial'))).not.toBe(
    siteInstance(loaded('reloaded')),
  )
  expect(siteRevision('first', null, loaded('initial'))).not.toBe(
    siteRevision('first', null, loaded('reloaded')),
  )
  saveSiteDelay(initial, 'x.com', 'a', 178)
  expect(readNodeDelays(next, 'a').size).toBe(0)
  saveSiteDelay(next, 'x.com', 'a', 299)
  expect(readNodeDelays(back, 'a').get('x.com')).toBe(178)
  expect(readSiteDelays(back, 'x.com').get('a')).toBe(178)
})

it('resolves the actual provider through nested selections without guessing an exit', () => {
  const group = { ...view.groups[0], now: 'Tokyo', members: [refs[1]] }
  const nested = {
    ...group,
    name: 'outer',
    now: group.name,
    members: [{ kind: 'group' as const, name: group.name }],
  }
  const current = { ...view, groups: [nested, group] }
  expect(activeSiteNode(current, nested)).toBe(b)
  expect(
    activeSiteNode(view, { ...view.groups[0], now: 'Tokyo' }),
  ).toBeUndefined()
  expect(
    activeSiteNode(view, { ...view.groups[0], now: 'DIRECT' }),
  ).toBeUndefined()
  expect(
    activeSiteNode(view, { ...group, type: 'LoadBalance' }),
  ).toBeUndefined()
  const cycle = { ...nested, name: group.name }
  expect(activeSiteNode({ ...view, groups: [cycle] }, cycle)).toBeUndefined()
})

it('preserves each prior regular history without masking a new regular test', () => {
  vi.useFakeTimers()
  const after = {
    ...a,
    history: [...a.history, { delay: 320, time: new Date().toISOString() }],
  }
  const raw = { ...view, records: { ...view.records, a: after } }
  const revision = siteRevision('A', 1, view)
  rememberProbe(revision, a, -2)
  rememberProbe(revision, a, 320)
  const held = regularView(raw, revision)
  const member = resolveMember(held, refs[0])
  expect(delayManager.getDelayFix(member, 'held')).toBe(186)
  expect(held.records.b).toBe(b)
  expect(raw.records.a.history.at(-1)?.delay).toBe(320)
  delayManager.setDelay('Tokyo', 'held', 201)
  expect(delayManager.getDelayFix(member, 'held')).toBe(201)
})

it('keeps the ordinary reading after reopening and releases it for fresh health checks', () => {
  vi.useFakeTimers()
  const revision = siteRevision('reopen', 1, view)
  const sampled = () => ({
    ...view,
    records: {
      ...view.records,
      a: { ...a, history: [{ delay: 320, time: new Date().toISOString() }] },
    },
  })
  rememberProbe(revision, a, -2)
  const raw = sampled()
  rememberProbe(revision, a, 320)
  expect(regularView(raw, revision).records.a.history).toEqual(a.history)
  const reopened = siteRevision('reopen', 1, raw)
  expect(regularView(raw, reopened).records.a.history).toEqual(a.history)
  expect(regularView(raw, siteRevision('other', 1, raw))).toBe(raw)
  vi.advanceTimersByTime(1000)
  const fresh = sampled()
  expect(regularView(fresh, reopened)).toBe(fresh)
  vi.advanceTimersByTime(30 * 60 * 1000)
  expect(regularView(raw, reopened).records.a.history).toEqual([])
})

it('keeps a completed sample separate during a retry and after a cancelled probe replies late', () => {
  vi.useFakeTimers()
  const revision = siteRevision('retry', 1, view)
  const sample = (delay: number) => ({
    ...view,
    records: {
      ...view.records,
      a: { ...a, history: [{ delay, time: new Date().toISOString() }] },
    },
  })
  rememberProbe(revision, a, -2)
  vi.advanceTimersByTime(320)
  const first = sample(320)
  rememberProbe(revision, a, 320)
  const changed = {
    ...first,
    records: { ...first.records, a: { ...first.records.a, id: 'replaced' } },
  }
  expect(regularView(changed, revision)).toBe(changed)
  const updated = { ...first, providers: [] }
  expect(regularView(updated, revision).records.a.history).toEqual(a.history)
  vi.advanceTimersByTime(100)
  rememberProbe(revision, a, -2)
  expect(regularView(first, revision).records.a.history).toEqual(a.history)
  vi.advanceTimersByTime(100)
  rememberProbe(revision, a, -2)
  vi.advanceTimersByTime(50)
  rememberProbe(revision, a, 50)
  vi.advanceTimersByTime(100)
  expect(regularView(sample(250), revision).records.a.history).toEqual(
    a.history,
  )
  vi.advanceTimersByTime(5000)
  const check = sample(201)
  expect(regularView(check, revision)).toBe(check)
})

it('keeps a fresh ping when concurrent site checks on one node finish out of order', () => {
  vi.useFakeTimers()
  const profile = 'concurrent'
  const first = Symbol()
  const second = Symbol()
  rememberProbe(profile, a, -2, 1, first)
  rememberProbe(profile, a, -2, 1, second)
  vi.advanceTimersByTime(180)
  rememberProbe(profile, a, 180, 1, second)
  vi.advanceTimersByTime(60)
  rememberProbe(profile, a, 240, 1, first)
  vi.advanceTimersByTime(100)
  const fresh = {
    ...view,
    records: {
      ...view.records,
      a: { ...a, history: [{ delay: 81, time: new Date().toISOString() }] },
    },
  }
  expect(regularView(fresh, profile)).toBe(fresh)
})

it('keeps late timeout history out of regular latency for large groups', () => {
  vi.useFakeTimers()
  const profile = 'large'
  rememberProbe(profile, a, -2)
  vi.advanceTimersByTime(5000)
  rememberProbe(profile, a, 0)
  vi.advanceTimersByTime(20)
  const raw = {
    ...view,
    records: {
      ...view.records,
      a: { ...a, history: [{ delay: 0, time: new Date().toISOString() }] },
    },
  }
  expect(regularView(raw, profile).records.a.history).toEqual(a.history)
  for (let i = 0; i < 1024; i++) {
    rememberProbe(profile, node(String(i), 'n' + i), -2, 1025)
  }
  expect(regularView(raw, profile).records.a.history).toEqual(a.history)
})

it('orders site responses before failed and untested nodes without changing normal sorts', () => {
  const list = refs.map((ref, memberIndex) => ({
    memberIndex,
    member: resolveMember(view, ref),
  }))
  const delays = new Map([
    ['a', 320],
    ['b', 50],
    ['c', 0],
  ])
  expect(
    filterSort(list, 'order', '', 3, 5000, {}, delays).map(
      (row) => row.memberIndex,
    ),
  ).toEqual([1, 0, 3, 2, 4])
  expect(filterSort(list, 'order', '', 3, 5000)).toEqual(list)
  expect(filterSort(list, 'order', '', 1, 5000, {}, delays)).toEqual(list)
})

it('probes each endpoint once without writing the regular cache, even on rejection or timeout', async () => {
  vi.useFakeTimers()
  const check = vi
    .spyOn(delayManager, 'unifiedDelayCheck')
    .mockResolvedValueOnce({ delay: 320 })
    .mockRejectedValueOnce(new Error())
    .mockImplementationOnce(() => new Promise(() => {}))
  const write = vi.spyOn(delayManager, 'setDelay')
  const report = vi.fn()
  const task = probeNodes(
    [a, b, c],
    'x.com',
    new AbortController().signal,
    report,
  )
  await vi.runAllTimersAsync()
  await task
  expect(check.mock.calls).toEqual([
    ['Tokyo', 'https://x.com/', 5000, undefined],
    ['Tokyo', 'https://x.com/', 5000, 'B'],
    ['Paris', 'https://x.com/', 5000, undefined],
  ])
  expect(write).not.toHaveBeenCalled()
  expect(report).toHaveBeenCalledWith('a', 320)
  expect(report).toHaveBeenCalledWith('b', -1)
  expect(report).toHaveBeenCalledWith('c', 0)
  expect(vi.getTimerCount()).toBe(0)
})

it('bounds concurrency and discards in-flight replies on stop', async () => {
  const check = vi
    .spyOn(delayManager, 'unifiedDelayCheck')
    .mockResolvedValue({ delay: 50 })
  const controller = new AbortController()
  const report = vi.fn()
  const task = probeNodes([a, b, c], 'x.com', controller.signal, report)
  expect(check).toHaveBeenCalledTimes(2)
  controller.abort()
  await task
  expect(report.mock.calls).toEqual([
    ['a', -2],
    ['b', -2],
  ])
  expect(check).toHaveBeenCalledTimes(2)
})

it('finishes a hundred nodes with at most two probes in flight', async () => {
  let active = 0
  let peak = 0
  vi.spyOn(delayManager, 'unifiedDelayCheck').mockImplementation(async () => {
    peak = Math.max(peak, ++active)
    await Promise.resolve()
    active--
    return { delay: 20 }
  })
  const completed = new Set<string>()
  await probeNodes(
    Array.from({ length: 100 }, (_, i) => node(String(i), 'n' + i)),
    'x.com',
    new AbortController().signal,
    (id, delay) => {
      if (delay === 20) completed.add(id)
    },
  )
  expect(completed.size).toBe(100)
  expect(peak).toBe(2)
})

it('reports explicit timeouts separately from connection errors', async () => {
  vi.spyOn(delayManager, 'unifiedDelayCheck')
    .mockResolvedValueOnce({ delay: 0 })
    .mockRejectedValueOnce('context deadline exceeded')
    .mockRejectedValueOnce(new Error('connection refused'))
  const results = new Map<string, number>()
  await probeNodes(
    [a, b, c],
    'x.com',
    new AbortController().signal,
    (id, delay) => results.set(id, delay),
  )
  expect(Object.fromEntries(results)).toEqual({ a: 0, b: 0, c: -1 })
})

it('rejects invalid input before any network request', async () => {
  const check = vi.spyOn(delayManager, 'unifiedDelayCheck')
  await probeNodes([a], 'x.com?token', new AbortController().signal, vi.fn())
  expect(check).not.toHaveBeenCalled()
})
