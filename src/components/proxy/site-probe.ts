import { parse } from 'tldts'
import isFQDN from 'validator/es/lib/isFQDN'

import delayManager from '@/services/delay'
import {
  createMemberResolver,
  findCurrentGroupMember,
  getRecord,
  isChainNodeName,
  providerNameOf,
  type ProxyGroupView,
  type ProxyNodeView,
  type ProxyViewV1,
} from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'

export const SITE_SKIPPED = -3
export const SITE_FAILED = -1
export const SITE_TIMEOUT = 5000

const readings = new Map<string, Map<string, Map<string, number>>>()

export function readSiteDelays(revision: string, host: string) {
  return new Map(readings.get(revision)?.get(host))
}

export function readNodeDelays(revision: string, recordId: string) {
  const delays = new Map<string, number>()
  for (const [host, nodes] of readings.get(revision) ?? []) {
    const delay = nodes.get(recordId)
    if (delay !== undefined && delay !== SITE_SKIPPED) delays.set(host, delay)
  }
  return delays
}

export function saveSiteDelay(
  revision: string,
  host: string,
  recordId: string,
  delay: number,
) {
  if (!revision || delay === -2) return
  const sites = readings.get(revision) ?? new Map<string, Map<string, number>>()
  const delays = sites.get(host) ?? new Map<string, number>()
  delays.set(recordId, delay)
  sites.delete(host)
  sites.set(host, delays)
  if (sites.size > 32) sites.delete(sites.keys().next().value!)
  readings.delete(revision)
  readings.set(revision, sites)
  if (readings.size > 4) readings.delete(readings.keys().next().value!)
}

export function normalizeSite(input: string) {
  const match = /^(?:https:\/\/)?([^/:?#@\\%\s]+)\/?$/i.exec(input.trim())
  if (!match) return
  try {
    const { hostname } = new URL('https://' + match[1])
    if (!isFQDN(hostname) || /\.(arpa|onion)$/.test(hostname)) return
    const { domain, isIcann } = parse(hostname)
    if (isIcann && domain) return hostname
  } catch {
    return
  }
}

const excluded =
  /^(direct|reject|reject-?drop|pass|compatible|global|dns|chain|selector|urltest|fallback|loadbalance|relay)$/i

export function eligibleNodes(view: Pick<ProxyViewV1, 'records'>) {
  const ids = new Map<string, string | null>()
  for (const node of Object.values(view.records)) {
    const name = node.source.proxyName
    const provider = providerNameOf(node)
    const key = JSON.stringify([provider, name])
    if (
      ids.has(key) ||
      node.hidden ||
      !name ||
      provider === '' ||
      excluded.test(node.type) ||
      /^(DIRECT|REJECT|REJECT-DROP|PASS|COMPATIBLE|GLOBAL)$/.test(name) ||
      isChainNodeName(name)
    ) {
      ids.set(key, null)
    } else {
      ids.set(key, node.recordId)
    }
  }
  return new Set([...ids.values()].filter((id) => id !== null))
}

export const isSiteGroup = (group: ProxyGroupView) =>
  ['Selector', 'Fallback', 'URLTest'].includes(group.type)

export function activeSiteNode(
  view: ProxyViewV1,
  group: ProxyGroupView,
): ProxyNodeView | undefined {
  const seen = new Set<string>()
  let current = group
  while (!seen.has(current.name) && isSiteGroup(current)) {
    seen.add(current.name)
    const matches = current.members.filter((ref) => ref.name === current.now)
    if (matches.length !== 1) return
    const selected = findCurrentGroupMember(view, current)?.member
    if (!selected) return
    if (selected.kind === 'node')
      return eligibleNodes(view).has(selected.node.recordId)
        ? selected.node
        : undefined
    current = selected.group
  }
}

export function siteRevision(
  uid: string,
  updated: number | null | undefined,
  view: ProxyViewV1,
) {
  return JSON.stringify([
    uid,
    updated,
    view.providers.map((provider) => [provider.name, provider.updatedAt]),
    Object.values(view.records).map(
      ({ recordId, source, type, id, hidden, dialerProxy }) => [
        recordId,
        source,
        type,
        updated ? undefined : id,
        hidden,
        dialerProxy,
      ],
    ),
  ])
}

export function siteInstance(view: ProxyViewV1) {
  return JSON.stringify(Object.values(view.records).map(({ id }) => id))
}

export function groupNodes(
  view: ProxyViewV1,
  name: string,
  eligible: Set<string>,
  timeout?: number,
  activeSince = 0,
) {
  const group =
    view.global?.name === name
      ? view.global
      : view.groups.find((group) => group.name === name)
  const resolve = createMemberResolver(view)
  const names = new Set<string>()
  const shared = new Set<string>()
  for (const ref of group?.members ?? []) {
    if (names.has(ref.name)) shared.add(ref.name)
    names.add(ref.name)
  }
  const seen = new Set<string>()
  const nodes: ProxyNodeView[] = []
  const skipped: string[] = []
  for (const ref of group?.members ?? []) {
    const member = resolve(ref)
    if (member.kind !== 'node') continue
    const { recordId } = member.node
    if (!eligible.has(recordId) || seen.has(recordId)) continue
    seen.add(recordId)
    const cached = shared.has(ref.name)
      ? undefined
      : delayManager.getDelayUpdate(ref.name, name)
    const delay =
      cached && cached.updatedAt >= activeSince
        ? cached.delay
        : (member.node.history.at(-1)?.delay ?? -1)
    const state = classifyDelay(delay, timeout)
    if (state === 'timeout' || state === 'error') skipped.push(recordId)
    else nodes.push(member.node)
  }
  return { nodes, skipped }
}

type ProbeHistory = {
  request?: symbol
  identity: string
  history: ProxyNodeView['history']
  started: number
  finished: number
  delay: number
}

const snapshots = new Map<string, Map<string, ProbeHistory[]>>()
const HISTORY_TTL = 30 * 60 * 1000
const nodeIdentity = (node: ProxyNodeView) =>
  JSON.stringify([node.source, node.type, node.id, node.dialerProxy])

export function rememberProbe(
  profile: string,
  node: ProxyNodeView,
  delay: number,
  nodeCount = 0,
  request?: symbol,
) {
  const held = snapshots.get(profile) ?? new Map<string, ProbeHistory[]>()
  const recent = held.get(node.recordId) ?? []
  const now = Date.now()
  if (delay === -2) {
    snapshots.delete(profile)
    snapshots.set(profile, held)
    if (snapshots.size > 4) snapshots.delete(snapshots.keys().next().value!)
    recent.unshift({
      request,
      identity: nodeIdentity(node),
      history: node.history.slice(-1),
      started: now,
      finished: now + SITE_TIMEOUT,
      delay,
    })
    held.delete(node.recordId)
    held.set(node.recordId, recent.slice(0, 10))
    if (held.size > Math.max(1024, nodeCount))
      held.delete(held.keys().next().value!)
    return
  }
  const entry = recent.find((sample) => sample.request === request)
  if (!entry) return
  entry.delay = delay
  if (delay > 0) entry.finished = now
}

export function regularView(view: ProxyViewV1, profile: string) {
  const held = snapshots.get(profile)
  if (!held) return view
  let records = view.records
  for (const [id, recent] of held) {
    const node = getRecord(view, id)
    if (!node) continue
    const latest = node.history.at(-1)
    if (!latest) continue
    const timestamp = Date.parse(latest.time)
    const entry = recent.find(
      (sample) =>
        timestamp >= sample.started &&
        timestamp <= sample.finished + (latest.delay === 0 ? 1000 : 0) &&
        (sample.delay === -2 ||
          sample.delay === latest.delay ||
          (sample.delay === SITE_FAILED && latest.delay === 0)) &&
        sample.identity === nodeIdentity(node),
    )
    if (!entry) continue
    const history =
      Date.now() - entry.started > HISTORY_TTL ? [] : entry.history
    if (records === view.records) records = { ...records }
    records[id] = { ...node, history }
  }
  return records === view.records ? view : { ...view, records }
}

export async function probe(
  node: { name: string; provider?: string },
  url: string,
  signal: AbortSignal,
) {
  if (signal.aborted) return 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let cancel!: () => void
  const timeout = new Promise<{ delay: number }>((resolve) => {
    cancel = () => resolve({ delay: 0 })
    timer = setTimeout(cancel, SITE_TIMEOUT)
    signal.addEventListener('abort', cancel, { once: true })
  })
  try {
    const { delay } = await Promise.race([
      delayManager.unifiedDelayCheck(
        node.name,
        url,
        SITE_TIMEOUT,
        node.provider,
      ),
      timeout,
    ])
    const state = classifyDelay(delay, SITE_TIMEOUT)
    if (state === 'timeout') return 0
    return state === 'measured' ? delay : null
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return /\b(timeout|timed out|deadline exceeded)\b/i.test(message) ? 0 : null
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}

export async function probeNodes(
  nodes: ProxyNodeView[],
  host: string,
  signal: AbortSignal,
  report: (recordId: string, delay: number) => void,
) {
  const target = normalizeSite(host)
  if (!target) return
  const aborted = () => signal.aborted
  let next = 0
  async function worker() {
    while (!aborted() && next < nodes.length) {
      const node = nodes[next++]
      report(node.recordId, -2)
      const delay = await probe(
        { name: node.source.proxyName, provider: providerNameOf(node) },
        'https://' + target + '/',
        signal,
      )
      if (!aborted()) report(node.recordId, delay ?? SITE_FAILED)
    }
  }
  await Promise.all([worker(), worker()])
}
