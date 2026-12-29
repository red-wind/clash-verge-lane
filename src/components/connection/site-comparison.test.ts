import { afterEach, expect, it, vi } from 'vitest'

import delayManager from '@/services/delay'
import type { ProxyNodeView } from '@/types/proxy-view'

import {
  comparisonNodes,
  getSiteURL,
  runComparison,
  summarizeSamples,
} from './site-comparison-model'

vi.mock('@/services/delay', () => ({
  default: { unifiedDelayCheck: vi.fn() },
}))

const check = vi.mocked(delayManager.unifiedDelayCheck)

afterEach(() => {
  check.mockReset()
  vi.useRealTimers()
})

it('accepts only an HTTPS root on a public domain', () => {
  expect(getSiteURL(' HTTPS://Example.com/ ')).toBe('https://example.com/')
  expect(getSiteURL('bücher.de')).toBe('https://xn--bcher-kva.de/')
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
  ]) {
    expect(getSiteURL(input), input).toBeUndefined()
  }
})

function node(
  recordId: string,
  name: string,
  providerName?: string,
): ProxyNodeView {
  return {
    recordId,
    name,
    type: 'Vmess',
    history: [],
    udp: false,
    xudp: false,
    tfo: false,
    mptcp: false,
    smux: false,
    source: providerName
      ? { kind: 'provider', proxyName: name, providerName }
      : { kind: 'core', proxyName: name },
  }
}

const records = {
  a: node('a', 'London'),
  b: node('b', 'London', 'B'),
}
const nodes = comparisonNodes({ records, providers: [] })

it('keeps separately addressable names and excludes non-proxies and ambiguous entries', () => {
  const choices = comparisonNodes({
    records: {
      ...records,
      c: node('c', 'London', 'C'),
      d: node('d', 'London', 'C'),
      direct: node('direct', 'DIRECT'),
      reject: { ...node('reject', 'Block'), type: 'RejectDrop' },
      hidden: { ...node('hidden', 'Hidden'), hidden: true },
      chain: { ...node('chain', 'Idle'), type: 'Chain' },
    },
    providers: [],
  })
  expect(choices).toEqual(nodes)
  expect(choices.map((choice) => choice.provider)).toEqual([undefined, 'B'])
})

it('ignores history changes but invalidates identities after a provider update', () => {
  const refreshed = comparisonNodes({
    records: {
      ...records,
      a: { ...records.a, history: [{ time: 'now', delay: 30 }] },
    },
    providers: [
      {
        name: 'B',
        updatedAt: 'now',
        vehicleType: 'HTTP',
        proxyRecordIds: ['b'],
      },
    ],
  })
  expect(refreshed[0]).toEqual(nodes[0])
  expect(refreshed[1]).not.toEqual(nodes[1])
})

it('takes the median of responses and counts failures separately', () => {
  expect(summarizeSamples([80, 10, 40])).toEqual({
    responses: 3,
    failures: 0,
    median: 40,
  })
  expect(summarizeSamples([90, null, 31])).toEqual({
    responses: 2,
    failures: 1,
    median: 60.5,
  })
  expect(summarizeSamples([null])).toEqual({
    responses: 0,
    failures: 1,
    median: null,
  })
})

it('alternates three probes per node with the same URL, without retrying failures', async () => {
  check
    .mockResolvedValueOnce({ delay: 40 })
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ delay: 0 })
    .mockResolvedValueOnce({ delay: 10 })
    .mockResolvedValueOnce({ delay: Number.NaN })
    .mockResolvedValueOnce({ delay: 1e6 })
  const report = vi.fn()
  await runComparison(
    nodes,
    'example.org',
    new AbortController().signal,
    report,
  )
  expect(check.mock.calls).toEqual(
    Array.from({ length: 6 }, (_, i) => [
      'London',
      'https://example.org/',
      expect.any(Number),
      i % 2 ? 'B' : undefined,
    ]),
  )
  expect(report).toHaveBeenLastCalledWith([
    [40, null, null],
    [null, 10, null],
  ])
})

it('sends nothing for invalid targets or selection sizes', async () => {
  const signal = new AbortController().signal
  await runComparison(nodes, 'localhost', signal, vi.fn())
  await runComparison(nodes.slice(0, 1), 'example.org', signal, vi.fn())
  await runComparison(
    [...nodes, ...nodes, ...nodes],
    'example.org',
    signal,
    vi.fn(),
  )
  expect(check).not.toHaveBeenCalled()
})

it('counts hung requests as failures and stops before scheduling more', async () => {
  vi.useFakeTimers()
  const controller = new AbortController()
  check.mockImplementation(() => new Promise(() => {}))
  const report = vi.fn(() => controller.abort())
  const run = runComparison(nodes, 'example.org', controller.signal, report)
  await vi.runAllTimersAsync()
  await run
  expect(report).toHaveBeenCalledWith([[null], []])
  expect(check).toHaveBeenCalledTimes(1)
})

it('discards an in-flight reply on cancellation and releases the timer', async () => {
  vi.useFakeTimers()
  const controller = new AbortController()
  const report = vi.fn()
  let reply!: (result: { delay: number }) => void
  check.mockReturnValueOnce(
    new Promise((resolve) => {
      reply = resolve
    }),
  )
  const run = runComparison(nodes, 'example.org', controller.signal, report)
  controller.abort()
  reply({ delay: 10 })
  await run
  expect(report).not.toHaveBeenCalled()
  expect(check).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})
