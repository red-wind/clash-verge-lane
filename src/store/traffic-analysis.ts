import type { ConnectionFrame } from 'tauri-plugin-mihomo-api'

import type { ProxyNodeView } from '@/types/proxy-view'

export const MINUTE = 60_000
export const FRAME_TIMEOUT = 5_000
export const categories = ['proxy', 'direct', 'inner', 'unknown'] as const
export type Category = (typeof categories)[number]
type Exit = Exclude<Category, 'inner'>
type Connection = NonNullable<ConnectionFrame['connections']>[number]

const protocols = new Set([
  'shadowsocks',
  'shadowsocksr',
  'snell',
  'socks5',
  'http',
  'vmess',
  'vless',
  'trojan',
  'hysteria',
  'hysteria2',
  'wireguard',
  'tuic',
  'ssh',
  'mieru',
  'masque',
  'anytls',
  'sudoku',
  'trusttunnel',
  'openvpn',
  'gostrelay',
])

const adapterExit = (type: string) => {
  const value = type.toLowerCase()
  if (value === 'direct') return 'direct'
  if (value === 'reject' || value === 'rejectdrop') return 'reject'
  return protocols.has(value) ? 'proxy' : 'unknown'
}

export const indexExits = (nodes: Pick<ProxyNodeView, 'name' | 'type'>[]) => {
  const exits = new Map<string, Exit | 'reject'>([
    ['DIRECT', 'direct'],
    ['REJECT', 'reject'],
    ['REJECT-DROP', 'reject'],
  ])
  for (const { name, type } of nodes) {
    const exit = adapterExit(type)
    const previous = exits.get(name)
    exits.set(name, previous && previous !== exit ? 'unknown' : exit)
  }
  return exits
}

interface Sample {
  start: string
  upload: number
  download: number
  chains: string[]
  exit: Exit | 'reject'
  evidence: Exit | 'reject' | 'conflict'
}

const reconcileExit = (
  previous: Sample | undefined,
  start: string,
  leaf: string,
  observed: Sample['exit'],
): Sample['evidence'] => {
  if (!previous || previous.start !== start) return observed
  if (previous.evidence === 'conflict') return 'conflict'
  if (previous.chains[0] !== leaf || previous.evidence === 'unknown')
    return observed
  if (observed === 'unknown') return previous.evidence
  return previous.evidence === observed ? observed : 'conflict'
}

interface Usage {
  app: string
  category: Category
  exit: Exit
  upload: number
  download: number
  routes: Set<string>
}

export interface TrafficMinute {
  first: number
  last: number
  coreBytes: number
  gaps: number
  rejected: number
  rows: Map<string, Usage>
}

const newMinute = (now: number): TrafficMinute => ({
  first: now,
  last: now,
  coreBytes: 0,
  gaps: 0,
  rejected: 0,
  rows: new Map(),
})

const record = (
  minute: TrafficMinute,
  connection: Connection,
  exit: Exit,
  upload: number,
  download: number,
  changed: boolean,
) => {
  const { metadata, chains, rule, rulePayload } = connection
  const inner = metadata.type.toLowerCase() === 'inner'
  const category = inner ? 'inner' : exit
  const app = inner
    ? ''
    : ((metadata.process || metadata.processPath || '').split(/[\\/]/).at(-1) ??
      '')
  const key = JSON.stringify([app, category, exit])
  let row = minute.rows.get(key)
  if (!row) {
    row = { app, category, exit, upload: 0, download: 0, routes: new Set() }
    minute.rows.set(key, row)
  }
  row.upload += upload
  row.download += download
  if (row.routes.size < 12) {
    const match = rulePayload ? rule + '(' + rulePayload + ')' : rule
    const chain = changed ? '?' : [...(chains ?? [])].reverse().join(' → ')
    row.routes.add(
      [metadata.type, match, chain || '?'].filter(Boolean).join(' → '),
    )
  }
}

export class TrafficWindow {
  readonly minutes = new Map<number, TrafficMinute>()
  private previous = new Map<string, Sample>()
  private totals?: { time: number; upload: number; download: number }

  disconnect() {
    this.totals = undefined
  }

  clear() {
    this.disconnect()
    this.previous.clear()
    this.minutes.clear()
  }

  observe(
    frame: ConnectionFrame,
    exits: ReturnType<typeof indexExits>,
    now: number,
  ) {
    const { uploadTotal, downloadTotal } = frame
    const last = this.totals
    const reset =
      !last ||
      now < last.time ||
      now - last.time > FRAME_TIMEOUT ||
      uploadTotal < last.upload ||
      downloadTotal < last.download
    const minute = Math.floor(now / MINUTE) * MINUTE
    const bucket = this.minutes.get(minute) ?? newMinute(now)
    if (reset && this.minutes.size) bucket.gaps++
    if (!reset) {
      bucket.coreBytes +=
        uploadTotal - last.upload + (downloadTotal - last.download)
    }
    bucket.last = now
    this.minutes.set(minute, bucket)
    this.totals = { time: now, upload: uploadTotal, download: downloadTotal }
    const samples = new Map<string, Sample>()
    let partial = false
    for (const connection of frame.connections ?? []) {
      const { id, start, upload, download } = connection
      const chains = connection.chains ?? []
      if (samples.has(id)) continue
      const previous = this.previous.get(id)
      const old = reset ? undefined : previous
      const observed = exits.get(chains[0]) ?? 'unknown'
      const evidence = reconcileExit(previous, start, chains[0], observed)
      const exit = evidence === 'conflict' ? 'unknown' : observed
      samples.set(id, { start, upload, download, chains, exit, evidence })
      if (reset) continue
      if (
        old &&
        (old.start !== start || old.upload > upload || old.download > download)
      ) {
        partial = true
        continue
      }
      if (!old) {
        const started = Date.parse(start)
        if (!(started > last.time && started <= now)) {
          partial = true
          continue
        }
        if (exit === 'reject') bucket.rejected++
      }
      const up = upload - (old?.upload ?? 0)
      const down = download - (old?.download ?? 0)
      if (!up && !down) continue
      const changed =
        !!old &&
        (old.exit !== exit ||
          old.chains.length !== chains.length ||
          old.chains.some((hop, index) => hop !== chains[index]))
      if (exit === 'reject' && !changed) continue
      record(
        bucket,
        connection,
        changed || exit === 'reject' ? 'unknown' : exit,
        up,
        down,
        changed,
      )
    }
    if (partial) bucket.gaps++
    this.previous = samples
    for (const key of this.minutes.keys()) {
      if (key <= minute - 60 * MINUTE || key > minute) this.minutes.delete(key)
    }
  }
}

export const summarizeTraffic = (
  minutes: Iterable<TrafficMinute>,
  since: number,
) => {
  const totals = { proxy: 0, direct: 0, unknown: 0, inner: 0 }
  const apps = new Map<string, Usage>()
  let first: number | undefined
  let last = 0
  let rejected = 0
  let gaps = 0
  let proxyBytes = 0
  let coreBytes = 0
  for (const minute of minutes) {
    if (minute.last < since) continue
    first ??= minute.first
    last = minute.last
    gaps += minute.gaps
    rejected += minute.rejected
    coreBytes += minute.coreBytes
    for (const [key, usage] of minute.rows) {
      const bytes = usage.upload + usage.download
      totals[usage.category] += bytes
      if (usage.exit === 'proxy') proxyBytes += bytes
      const previous = apps.get(key)
      if (!previous) {
        apps.set(key, { ...usage, routes: new Set(usage.routes) })
        continue
      }
      previous.upload += usage.upload
      previous.download += usage.download
      for (const route of usage.routes) {
        if (previous.routes.size >= 12) break
        previous.routes.add(route)
      }
    }
  }
  const rows = [...apps.values()].sort(
    (a, b) => b.upload + b.download - a.upload - a.download,
  )
  return { totals, rows, first, last, gaps, rejected, proxyBytes, coreBytes }
}
