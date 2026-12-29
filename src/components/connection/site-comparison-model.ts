import { parse } from 'tldts'
import isFQDN from 'validator/es/lib/isFQDN'

import delayManager from '@/services/delay'
import {
  isChainNodeName,
  providerNameOf,
  type ProxyViewV1,
} from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'

export const MAX_NODES = 4
export const SAMPLE_COUNT = 3
const TIMEOUT = 5000

export function getSiteURL(input: string) {
  const match = /^(?:https:\/\/)?([^/:?#@\\%\s]+)\/?$/i.exec(input.trim())
  if (!match) return
  try {
    const { hostname } = new URL('https://' + match[1])
    if (!isFQDN(hostname) || /\.(arpa|onion)$/.test(hostname)) return
    const { domain, isIcann } = parse(hostname)
    if (isIcann && domain) return 'https://' + hostname + '/'
  } catch {
    return
  }
}

export type ComparisonNode = {
  key: string
  name: string
  provider?: string
}

const excluded =
  /^(direct|reject|reject-?drop|pass|compatible|global|dns|chain|selector|urltest|fallback|loadbalance|relay)$/i

export function comparisonNodes(
  view: Pick<ProxyViewV1, 'records' | 'providers'>,
) {
  const updates = new Map(view.providers.map((p) => [p.name, p.updatedAt]))
  const choices = new Map<string, ComparisonNode | null>()
  for (const node of Object.values(view.records)) {
    const name = node.source.proxyName
    const provider = providerNameOf(node)
    const address = JSON.stringify([provider, name])
    if (
      choices.has(address) ||
      node.hidden ||
      !name ||
      provider === '' ||
      excluded.test(node.type) ||
      excluded.test(name) ||
      isChainNodeName(name)
    ) {
      choices.set(address, null)
      continue
    }
    const key = JSON.stringify([
      address,
      node.recordId,
      node.type,
      node.id,
      node.dialerProxy,
      provider && updates.get(provider),
    ])
    choices.set(address, { name, provider, key })
  }
  return [...choices.values()].filter((node) => node !== null)
}

type Sample = number | null

export function summarizeSamples(samples: Sample[]) {
  const values = samples.filter((value) => value !== null).sort((a, b) => a - b)
  const responses = values.length
  const middle = Math.floor(responses / 2)
  const median =
    responses === 0
      ? null
      : responses % 2
        ? values[middle]
        : (values[middle - 1] + values[middle]) / 2
  return { responses, failures: samples.length - responses, median }
}

async function probe(node: ComparisonNode, url: string, signal: AbortSignal) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let cancel: () => void
  const timeout = new Promise<{ delay: number }>((resolve) => {
    cancel = () => resolve({ delay: 0 })
    timer = setTimeout(cancel, TIMEOUT)
    signal.addEventListener('abort', cancel, { once: true })
  })
  try {
    const { delay } = await Promise.race([
      delayManager.unifiedDelayCheck(node.name, url, TIMEOUT, node.provider),
      timeout,
    ])
    return classifyDelay(delay, TIMEOUT) === 'measured' ? delay : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel!)
  }
}

export async function runComparison(
  nodes: ComparisonNode[],
  input: string,
  signal: AbortSignal,
  report: (samples: Sample[][]) => void,
) {
  const url = getSiteURL(input)
  if (!url || nodes.length < 2 || nodes.length > MAX_NODES) return
  const results = nodes.map((): Sample[] => [])
  for (let round = 0; round < SAMPLE_COUNT; round++) {
    for (const [index, node] of nodes.entries()) {
      if (signal.aborted) return
      const delay = await probe(node, url, signal)
      if (signal.aborted) return
      results[index] = [...results[index], delay]
      report([...results])
    }
  }
}
