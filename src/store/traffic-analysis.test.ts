import type { ConnectionFrame } from 'tauri-plugin-mihomo-api'
import { expect, it } from 'vitest'

import {
  archiveMinute,
  indexExits,
  MINUTE,
  ProxyTrafficAlert,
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

const visit = (id: string, host: string, bytes: number, node = 'Node') => {
  const entry = connection(id, bytes, node)
  entry.metadata.host = host
  entry.upload = bytes / 2
  return entry
}

it('measures the same domain separately per exit and merges parallel connections over real elapsed time', () => {
  const traffic = new TrafficWindow()
  const sample = (n: number) =>
    frame(
      visit('first', 'Files.Example.org.', n * 400),
      visit('second', 'files.example.org', n * 200),
      visit('direct', 'files.example.org', n * 100, 'DIRECT'),
      visit('other', 'static.example.org', n * 50),
      connection('check', n * 10000, 'Node', 'INNER'),
    )
  traffic.observe(sample(1), exits, 1000)
  traffic.observe(sample(2), exits, 2500)
  const rows = traffic.rates.read()
  expect(rows).toHaveLength(3)
  expect(rows).toContainEqual(
    expect.objectContaining({
      app: 'example.exe',
      host: 'files.example.org',
      node: 'Node',
      exit: 'proxy',
      download: 400,
      upload: 200,
      bytes: 900,
    }),
  )
  expect(rows.find((row) => row.exit === 'direct')?.bytes).toBe(150)
  expect(traffic.minutes.size).toBe(1)
  for (const item of traffic.minutes.values()) {
    expect(JSON.stringify([...archiveMinute(item).rows])).not.toContain(
      'example.org',
    )
  }
})

it('limits live site detail without losing any bytes in application totals', () => {
  const traffic = new TrafficWindow()
  traffic.observe(frame(), exits, 0)
  const connections = Array.from({ length: 300 }, (_, i) =>
    visit(String(i), 'site-' + i + '.example.org', 100),
  )
  traffic.observe(frame(...connections), exits, 1000)
  expect(traffic.rates.read()).toHaveLength(256)
  expect(summarizeTraffic(traffic.minutes.values(), 0).proxyBytes).toBe(45_000)
})

it('expires rate samples on idle, disconnect, counter reset and clear', () => {
  const traffic = new TrafficWindow()
  const push = (n: number, time: number) =>
    traffic.observe(frame(visit('file', 'files.example.org', n)), exits, time)
  push(0, 0)
  push(500, 1000)
  push(500, 5000)
  expect(traffic.rates.read()[0].download).toBe(100)
  push(500, 6000)
  expect(traffic.rates.read()[0]).toMatchObject({ download: 0, bytes: 750 })
  for (let now = 11000; now <= 61000; now += 5000) push(500, now)
  expect(traffic.rates.read()).toEqual([])
  push(600, 62000)
  traffic.disconnect()
  expect(traffic.rates.read()).toEqual([])
  push(900, 63000)
  push(1000, 64000)
  expect(traffic.rates.read()[0].download).toBe(100)
  push(5000, 70000)
  expect(traffic.rates.read()).toEqual([])
  push(10, 71000)
  expect(traffic.rates.read()).toEqual([])
  push(110, 72000)
  traffic.clear()
  expect(traffic.rates.read()).toEqual([])
})

it('avoids assigning ambiguous bytes to a node and drops IP addresses and URL contents', () => {
  const traffic = new TrafficWindow()
  traffic.observe(frame(visit('file', 'files.example.org', 0)), exits, 0)
  traffic.observe(
    frame(
      visit('file', 'files.example.org', 300, 'DIRECT'),
      visit('ip', '10.1.1.1', 500),
      visit('url', 'https://user@example.org/private', 200),
      visit('rejected', 'example.org', 800, 'REJECT'),
    ),
    exits,
    1000,
  )
  expect(traffic.rates.read()).toMatchObject([
    { host: 'files.example.org', exit: 'unknown', node: '', download: 300 },
    { host: '', download: 700 },
  ])
})

it('uses only the observed fraction of an interval that overlaps the five-second window', () => {
  const traffic = new TrafficWindow()
  for (const time of [0, 3000, 6500]) {
    traffic.observe(frame(visit('stream', 'example.org', time)), exits, time)
  }
  expect(traffic.rates.read()[0]).toMatchObject({ download: 1000, upload: 500 })
})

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

it('keeps active connections on their original exit when another profile reuses its name', () => {
  const traffic = new TrafficWindow()
  const swapped = indexExits([{ name: 'Node', type: 'Direct' }])
  const first = (bytes: number) => connection('first', bytes)
  const second = (bytes: number) => ({
    ...connection('second', bytes),
    start: new Date(1500).toISOString(),
  })
  traffic.observe(frame(first(0)), exits, 0, 'A')
  traffic.observe(frame(first(100)), exits, 1000, 'A')
  traffic.observe(frame(first(120), second(5)), swapped, 2000, 'B')
  traffic.observe(frame(first(130), second(10)), swapped, 3000, 'B')
  expect(traffic.rates.read()).not.toContainEqual(
    expect.objectContaining({ node: 'Node' }),
  )
  traffic.observe(frame(first(160), second(20)), exits, 4000, 'A')
  expect(summarizeTraffic(traffic.sessionMinutes(), 0)).toMatchObject({
    totals: { proxy: 160, direct: 20, unknown: 0 },
    gaps: 0,
  })
})

it('does not resolve a previously unknown exit from an unrelated subscription', () => {
  const traffic = new TrafficWindow()
  const unresolved = indexExits([])
  traffic.observe(frame(connection('same', 0)), unresolved, 0, 'A')
  traffic.observe(frame(connection('same', 10)), exits, 1000, 'B')
  traffic.observe(frame(connection('same', 30)), exits, 2000, 'B')
  expect(summarizeTraffic(traffic.sessionMinutes(), 0).totals).toMatchObject({
    unknown: 30,
    proxy: 0,
  })
})

it('keeps connections first seen during a profile switch unassigned', () => {
  const traffic = new TrafficWindow()
  traffic.observe(frame(), exits, 0, 'A')
  traffic.observe(frame(connection('pending', 10)), exits, 1000, null)
  traffic.observe(frame(connection('pending', 20)), exits, 2000, 'B')
  traffic.observe(frame(connection('pending', 30)), exits, 3000, 'B')
  expect(summarizeTraffic(traffic.sessionMinutes(), 0).totals).toMatchObject({
    unknown: 30,
    proxy: 0,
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
  const frameBytes = [direct, direct, proxy, proxy, proxy].map(
    (nodes, i) =>
      traffic.observe(
        frame(connection('same', 100 * i, 'Shared')),
        nodes,
        1000 * (i + 1),
      ).proxyBytes,
  )
  expect(frameBytes).toEqual([0, 0, 0, 0, 0])
  expect(summarizeTraffic(traffic.minutes.values(), 0).totals).toMatchObject({
    direct: 100,
    unknown: 300,
    proxy: 0,
  })
  traffic.disconnect()
  traffic.observe(frame(connection('same', 500, 'Shared')), proxy, 6000)
  expect(
    traffic.observe(frame(connection('same', 600, 'Shared')), proxy, 7000)
      .proxyBytes,
  ).toBe(0)
  const next = {
    ...connection('same', 20, 'Shared'),
    start: new Date(7500).toISOString(),
  }
  traffic.observe(frame(next), proxy, 8000)
  expect(
    traffic.observe(frame({ ...next, download: 70 }), proxy, 9000).proxyBytes,
  ).toBe(50)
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

it('keeps session totals when minute details expire and clears both together', () => {
  const traffic = new TrafficWindow()
  const sample = (bytes: number, time: number) =>
    traffic.observe(frame(connection('id', bytes)), exits, time)
  sample(10, 0)
  sample(110, 1000)
  sample(150, 60 * MINUTE)
  sample(175, 60 * MINUTE + 1000)
  expect(summarizeTraffic(traffic.minutes.values(), 0).proxyBytes).toBe(25)
  expect(summarizeTraffic(traffic.sessionMinutes(), 0)).toMatchObject({
    first: 0,
    proxyBytes: 125,
    gaps: 1,
    rows: [{ app: 'example.exe', download: 125 }],
  })
  traffic.disconnect()
  sample(300, 125 * MINUTE)
  sample(315, 125 * MINUTE + 1000)
  expect(summarizeTraffic(traffic.sessionMinutes(), 0).proxyBytes).toBe(140)
  traffic.clear()
  expect(summarizeTraffic(traffic.sessionMinutes(), 0).first).toBeUndefined()
  sample(400, 126 * MINUTE)
  sample(406, 126 * MINUTE + 1000)
  expect(summarizeTraffic(traffic.sessionMinutes(), 0).proxyBytes).toBe(6)
})

it('keeps routes in memory and restores only application totals from history', () => {
  const traffic = new TrafficWindow()
  traffic.observe(frame(), exits, 0)
  const { bucket } = traffic.observe(
    frame(connection('private-id', 100)),
    exits,
    1000,
  )
  const archived = archiveMinute(bucket)
  const item = [...archived.rows.values()][0]
  expect(item.app).toBe('example.exe')
  expect(item.routes.size).toBe(0)
  expect([...bucket.rows.values()][0].routes.size).toBe(1)
  expect([...archived.rows.keys()]).toEqual(['["example.exe","proxy","proxy"]'])

  const resumed = new TrafficWindow()
  resumed.observe(frame(connection('next', 500)), exits, MINUTE)
  resumed.observe(frame(connection('next', 525)), exits, MINUTE + 1000)
  expect(
    summarizeTraffic([archived, ...resumed.minutes.values()], 0),
  ).toMatchObject({
    proxyBytes: 125,
    gaps: 1,
    rows: [{ app: 'example.exe', download: 125 }],
  })
  expect(item.download).toBe(100)
})

it('alerts once per proxy traffic burst and expires the rolling window', () => {
  const threshold = new ProxyTrafficAlert()
  const mib = 1024 ** 2
  expect(threshold.observe(0, 80 * mib, 100)).toBe(false)
  expect(threshold.observe(MINUTE, 20 * mib, 100)).toBe(true)
  expect(threshold.observe(2 * MINUTE, mib, 100)).toBe(false)
  expect(threshold.observe(5 * MINUTE, 0, 100)).toBe(false)
  expect(threshold.observe(6 * MINUTE, 99 * mib, 100)).toBe(true)
  expect(threshold.observe(12 * MINUTE, 100 * mib, 100)).toBe(true)
})
