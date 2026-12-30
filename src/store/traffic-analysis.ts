import type { ConnectionFrame } from 'tauri-plugin-mihomo-api'

import type { ProxyNodeView } from '@/types/proxy-view'

import { SiteRates } from './site-rates'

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

const builtInExits = indexExits([])

interface Sample {
  profile?: string | null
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
  route: string[] | null,
) => {
  const { metadata, rule, rulePayload } = connection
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
    const chain = route && [...route].reverse().join(' → ')
    row.routes.add(
      [metadata.type, match, chain || '?'].filter(Boolean).join(' → '),
    )
  }
  return row
}

export class TrafficWindow {
  readonly minutes = new Map<number, TrafficMinute>()
  readonly rates = new SiteRates()
  private earlier?: TrafficMinute
  private previous = new Map<string, Sample>()
  private totals?: {
    time: number
    upload: number
    download: number
    profile?: string | null
  }

  disconnect() {
    this.totals = undefined
    this.rates.clear()
  }

  clear() {
    this.disconnect()
    this.previous.clear()
    this.minutes.clear()
    this.earlier = undefined
  }

  *sessionMinutes() {
    if (this.earlier) yield this.earlier
    yield* this.minutes.values()
  }

  observe(
    frame: ConnectionFrame,
    exits: ReturnType<typeof indexExits>,
    now: number,
    profile?: string | null,
  ) {
    const { uploadTotal, downloadTotal } = frame
    const last = this.totals
    const reset =
      !last ||
      now < last.time ||
      now - last.time > FRAME_TIMEOUT ||
      uploadTotal < last.upload ||
      downloadTotal < last.download
    const switched = last?.profile !== profile
    this.rates.advance(now, reset || switched)
    const minute = Math.floor(now / MINUTE) * MINUTE
    const bucket = this.minutes.get(minute) ?? newMinute(now)
    if (reset && this.minutes.size) bucket.gaps++
    if (!reset) {
      bucket.coreBytes +=
        uploadTotal - last.upload + (downloadTotal - last.download)
    }
    bucket.last = now
    this.minutes.set(minute, bucket)
    this.totals = {
      time: now,
      upload: uploadTotal,
      download: downloadTotal,
      profile,
    }
    const samples = new Map<string, Sample>()
    const activeExits = profile === null ? builtInExits : exits
    let partial = false
    let proxyBytes = 0
    for (const connection of frame.connections ?? []) {
      const { id, start, upload, download } = connection
      const chains = Array.isArray(connection.chains) ? connection.chains : []
      if (samples.has(id)) continue
      const previous = this.previous.get(id)
      const old = reset ? undefined : previous
      const sameExit =
        previous?.start === start && previous.chains[0] === chains[0]
          ? previous
          : undefined
      const origin =
        sameExit?.profile === undefined ? profile : sameExit.profile
      const observed =
        sameExit && origin !== profile
          ? sameExit.exit
          : (activeExits.get(chains[0]) ?? 'unknown')
      const evidence = reconcileExit(previous, start, chains[0], observed)
      const exit = evidence === 'conflict' ? 'unknown' : observed
      samples.set(id, {
        profile: origin,
        start,
        upload,
        download,
        chains,
        exit,
        evidence,
      })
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
      if (exit === 'proxy' && !changed) proxyBytes += up + down
      const usage = record(
        bucket,
        connection,
        changed || exit === 'reject' ? 'unknown' : exit,
        up,
        down,
        changed ? null : chains,
      )
      if (!switched && usage.category !== 'inner') {
        this.rates.record(
          {
            app: usage.app,
            host: connection.metadata.host,
            exit: usage.exit,
            node: usage.exit === 'proxy' && origin === profile ? chains[0] : '',
          },
          last.time,
          up,
          down,
        )
      }
    }
    if (partial) bucket.gaps++
    this.previous = samples
    for (const [key, expired] of this.minutes) {
      if (key > minute - 60 * MINUTE && key <= minute) continue
      this.earlier ??= newMinute(expired.first)
      mergeMinute(this.earlier, expired, false)
      this.minutes.delete(key)
    }
    return { bucket, proxyBytes }
  }
}

export const archiveMinute = ({
  first,
  last,
  coreBytes,
  gaps,
  rejected,
  rows,
}: TrafficMinute): TrafficMinute => ({
  first,
  last,
  coreBytes,
  gaps,
  rejected,
  rows: new Map(
    [...rows].map(([key, { app, category, exit, upload, download }]) => [
      key,
      { app, category, exit, upload, download, routes: new Set<string>() },
    ]),
  ),
})

export const mergeMinute = (
  target: TrafficMinute,
  minute: TrafficMinute,
  includeRoutes = true,
) => {
  if (minute.first - target.last > FRAME_TIMEOUT && !minute.gaps) target.gaps++
  target.last = minute.last
  target.gaps += minute.gaps
  target.rejected += minute.rejected
  target.coreBytes += minute.coreBytes
  for (const [key, usage] of minute.rows) {
    const previous = target.rows.get(key)
    if (!previous) {
      target.rows.set(key, {
        ...usage,
        routes: new Set(includeRoutes ? usage.routes : undefined),
      })
      continue
    }
    previous.upload += usage.upload
    previous.download += usage.download
    if (!includeRoutes) continue
    for (const route of usage.routes) {
      if (previous.routes.size >= 12) break
      previous.routes.add(route)
    }
  }
}

export const summarizeTraffic = (
  minutes: Iterable<TrafficMinute>,
  since: number,
) => {
  const totals = { proxy: 0, direct: 0, unknown: 0, inner: 0 }
  let merged: TrafficMinute | undefined
  let proxyBytes = 0
  for (const minute of minutes) {
    if (minute.last < since) continue
    merged ??= newMinute(minute.first)
    mergeMinute(merged, minute)
  }
  const { last, gaps, rejected, coreBytes, rows: apps } = merged ?? newMinute(0)
  for (const usage of apps.values()) {
    const bytes = usage.upload + usage.download
    totals[usage.category] += bytes
    if (usage.exit === 'proxy') proxyBytes += bytes
  }
  const rows = [...apps.values()].sort(
    (a, b) => b.upload + b.download - a.upload - a.download,
  )
  return {
    totals,
    rows,
    first: merged?.first,
    last,
    gaps,
    rejected,
    proxyBytes,
    coreBytes,
  }
}

export class ProxyTrafficAlert {
  private samples: Array<{ time: number; bytes: number }> = []
  private total = 0
  private triggered = false

  observe(time: number, bytes: number, thresholdMiB: number) {
    while (this.samples.length && this.samples[0].time <= time - 5 * MINUTE) {
      this.total -= this.samples.shift()!.bytes
    }
    if (!this.samples.length) this.triggered = false
    if (bytes) {
      this.samples.push({ time, bytes })
      this.total += bytes
    }
    const above = thresholdMiB > 0 && this.total >= thresholdMiB * 1024 ** 2
    const alert = above && !this.triggered
    this.triggered = above
    return alert
  }
}
