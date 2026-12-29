import { parse } from 'tldts'
import isFQDN from 'validator/es/lib/isFQDN'

import delayManager from '@/services/delay'
import {
  createMemberResolver,
  isChainNodeName,
  providerNameOf,
  type ProxyNodeView,
  type ProxyViewV1,
} from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'

import { filterSort } from './use-filter-sort'
import type { HeadState } from './use-head-state'

export const SITE_BATCH_LIMIT = 20
export const SITE_TIMEOUT = 5000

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
      excluded.test(name) ||
      isChainNodeName(name)
    ) {
      ids.set(key, null)
    } else {
      ids.set(key, node.recordId)
    }
  }
  return new Set([...ids.values()].filter((id) => id !== null))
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
        id,
        hidden,
        dialerProxy,
      ],
    ),
  ])
}

export function visibleNodes(
  view: ProxyViewV1,
  name: string,
  state: Pick<
    HeadState,
    | 'filterText'
    | 'filterMatchCase'
    | 'filterMatchWholeWord'
    | 'filterUseRegularExpression'
  >,
  eligible: Set<string>,
) {
  const group =
    view.global?.name === name
      ? view.global
      : view.groups.find((group) => group.name === name)
  if (!group) return []
  const resolve = createMemberResolver(view)
  const items = group.members.map((ref, memberIndex) => ({
    memberIndex,
    member: resolve(ref),
  }))
  const matches = filterSort(items, name, state.filterText, 0, undefined, {
    matchCase: state.filterMatchCase,
    matchWholeWord: state.filterMatchWholeWord,
    useRegularExpression: state.filterUseRegularExpression,
  })
  const nodes = new Set<ProxyNodeView>()
  for (const { member } of matches) {
    if (member.kind === 'node' && eligible.has(member.node.recordId))
      nodes.add(member.node)
  }
  return [...nodes]
}

type ProbeHistory = {
  history: ProxyNodeView['history']
  started: number
  finished: number
  delay: number
}

const snapshots = new Map<string, Map<string, ProbeHistory>>()
const HISTORY_TTL = 30 * 60 * 1000

export const hasProbeHistory = () => snapshots.size > 0

export function rememberProbe(
  revision: string,
  node: ProxyNodeView,
  delay: number,
) {
  const held = snapshots.get(revision) ?? new Map<string, ProbeHistory>()
  const now = Date.now()
  if (delay === -2) {
    snapshots.delete(revision)
    snapshots.set(revision, held)
    if (snapshots.size > 4) snapshots.delete(snapshots.keys().next().value!)
    held.set(node.recordId, {
      history: node.history.slice(-1),
      started: now,
      finished: now + SITE_TIMEOUT,
      delay,
    })
  } else {
    const entry = held.get(node.recordId)
    if (!entry) return
    entry.delay = delay
    if (delay > 0) entry.finished = now
  }
}

export function regularView(view: ProxyViewV1, revision: string) {
  const held = snapshots.get(revision)
  if (!held) return view
  let records = view.records
  for (const [id, entry] of held) {
    const node = records[id]
    const latest = node?.history.at(-1)
    if (!latest || (entry.delay > 0 && latest.delay !== entry.delay)) continue
    const timestamp = Date.parse(latest.time)
    if (timestamp < entry.started || timestamp > entry.finished) continue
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
    return classifyDelay(delay, SITE_TIMEOUT) === 'measured' ? delay : 0
  } catch {
    return 0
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
  if (!target || nodes.length > SITE_BATCH_LIMIT) return
  let next = 0
  async function worker() {
    while (!signal.aborted && next < nodes.length) {
      const node = nodes[next++]
      report(node.recordId, -2)
      const delay = await probe(
        { name: node.source.proxyName, provider: providerNameOf(node) },
        'https://' + target + '/',
        signal,
      )
      if (!signal.aborted) report(node.recordId, delay)
    }
  }
  await Promise.all([worker(), worker()])
}
