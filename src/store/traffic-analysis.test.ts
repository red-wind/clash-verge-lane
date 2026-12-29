import type { ConnectionFrame } from 'tauri-plugin-mihomo-api'
import { expect, it } from 'vitest'

import {
  indexExits,
  MINUTE,
  summarizeTraffic,
  TrafficWindow,
} from './traffic-analysis'

const exits = indexExits([
  { name: 'Node', type: 'Vless' },
  { name: 'Local', type: 'Direct' },
  { name: 'Duplicate', type: 'Socks5' },
  { name: 'Duplicate', type: 'Direct' },
])

const connection = (
  id: string,
  download: number,
  exit = 'Node',
  type = 'TUN',
) => ({
  id,
  start: new Date(500).toISOString(),
  upload: 0,
  download,
  chains: [exit, 'Group'],
  rule: 'ProcessName',
  rulePayload: 'example.exe',
  metadata: {
    type,
    processPath: 'C:\\Apps\\example.exe',
    network: 'tcp',
    host: '',
    sourceIP: '',
    sourcePort: '',
    destinationPort: '',
  },
})

const frame = (
  ...connections: NonNullable<ConnectionFrame['connections']>
): ConnectionFrame => ({ uploadTotal: 0, downloadTotal: 1000, connections })

it('accounts for observed deltas once and re-establishes a baseline after reconnect', () => {
  const traffic = new TrafficWindow()
  for (const [time, total] of [100, 160, 160, 500, 520].entries()) {
    if (time === 3) traffic.disconnect()
    traffic.observe(frame(connection('same', total)), exits, time * 1000)
  }
  traffic.observe(frame(), exits, 5000)
  expect(summarizeTraffic(traffic.minutes.values(), 0)).toMatchObject({
    proxyBytes: 80,
    gaps: 1,
    rows: [{ app: 'example.exe', download: 80 }],
  })
})

it('uses the actual leaf, keeps unknowns separate, and counts inner proxy bytes only once', () => {
  const traffic = new TrafficWindow()
  traffic.observe(frame(), exits, 0)
  traffic.observe(
    frame(
      connection('proxy', 330),
      connection('direct', 620, 'Local'),
      connection('inner', 3, 'Node', 'INNER'),
      connection('ambiguous', 1, 'Duplicate'),
      connection('missing', 1, 'Group'),
      connection('reject', 10, 'REJECT'),
    ),
    exits,
    1000,
  )
  expect(summarizeTraffic(traffic.minutes.values(), 0)).toMatchObject({
    totals: { proxy: 330, direct: 620, inner: 3, unknown: 2 },
    proxyBytes: 333,
    rejected: 1,
  })
})

it('keeps a conflicting leaf unresolved until the connection changes', () => {
  const traffic = new TrafficWindow()
  const direct = indexExits([{ name: 'Shared', type: 'Direct' }])
  const proxy = indexExits([{ name: 'Shared', type: 'Vless' }])
  for (const [i, nodes] of [direct, direct, proxy, proxy, proxy].entries()) {
    traffic.observe(
      frame(connection('same', 100 * i, 'Shared')),
      nodes,
      1000 * (i + 1),
    )
  }
  expect(summarizeTraffic(traffic.minutes.values(), 0).totals).toMatchObject({
    direct: 100,
    unknown: 300,
    proxy: 0,
  })
  traffic.disconnect()
  traffic.observe(frame(connection('same', 500, 'Shared')), proxy, 6000)
  traffic.observe(frame(connection('same', 600, 'Shared')), proxy, 7000)
  expect(summarizeTraffic(traffic.minutes.values(), 0).totals.proxy).toBe(0)
  const next = {
    ...connection('same', 20, 'Shared'),
    start: new Date(7500).toISOString(),
  }
  traffic.observe(frame(next), proxy, 8000)
  traffic.observe(frame({ ...next, download: 70 }), proxy, 9000)
  expect(summarizeTraffic(traffic.minutes.values(), 0).totals.proxy).toBe(50)
})

it('accepts a late initial lookup but does not forget prior evidence during a refresh', () => {
  const traffic = new TrafficWindow()
  const missing = indexExits([])
  const direct = indexExits([{ name: 'Node', type: 'Direct' }])
  for (const [i, nodes] of [
    missing,
    exits,
    exits,
    missing,
    direct,
    direct,
  ].entries()) {
    traffic.observe(frame(connection('same', 100 * i)), nodes, 1000 * (i + 1))
  }
  expect(summarizeTraffic(traffic.minutes.values(), 0).totals).toMatchObject({
    direct: 0,
    unknown: 400,
    proxy: 100,
  })
})

it('does not guess across route changes, resets or reused IDs, and expires old minutes', () => {
  const traffic = new TrafficWindow()
  traffic.observe(frame(connection('a', 10)), exits, 1000)
  traffic.observe(frame(connection('a', 15, 'DIRECT')), exits, 2000)
  traffic.observe(frame(connection('a', 1, 'DIRECT')), exits, 3000)
  traffic.observe(
    frame({ ...connection('a', 40), start: new Date(3500).toISOString() }),
    exits,
    4000,
  )
  expect(summarizeTraffic(traffic.minutes.values(), 0)).toMatchObject({
    totals: { proxy: 0, direct: 0, inner: 0, unknown: 5 },
    gaps: 2,
  })
  traffic.observe(frame(connection('a', 80)), exits, 60 * MINUTE)
  expect(summarizeTraffic(traffic.minutes.values(), 0).rows).toEqual([])
  traffic.clear()
  expect(summarizeTraffic(traffic.minutes.values(), 0).first).toBeUndefined()
})
