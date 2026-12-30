import {
  eligibleNodes,
  normalizeSite,
  probe,
} from '@/components/proxy/site-probe'
import { providerNameOf, type ProxyViewV1 } from '@/types/proxy-view'

export const MAX_NODES = 4
export const SAMPLE_COUNT = 3

export function getSiteURL(input: string) {
  const host = normalizeSite(input)
  if (host) return 'https://' + host + '/'
}

export type ComparisonNode = {
  key: string
  name: string
  provider?: string
}

export function comparisonNodes(
  view: Pick<ProxyViewV1, 'records' | 'providers'>,
) {
  const updates = new Map(view.providers.map((p) => [p.name, p.updatedAt]))
  const eligible = eligibleNodes(view)
  const choices: ComparisonNode[] = []
  for (const node of Object.values(view.records)) {
    if (!eligible.has(node.recordId)) continue
    const name = node.source.proxyName
    const provider = providerNameOf(node)
    const key = JSON.stringify([
      provider,
      name,
      node.recordId,
      node.type,
      node.id,
      node.dialerProxy,
      provider && updates.get(provider),
    ])
    choices.push({ name, provider, key })
  }
  return choices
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

export async function runComparison(
  nodes: ComparisonNode[],
  input: string,
  signal: AbortSignal,
  report: (samples: Sample[][]) => void,
) {
  const url = getSiteURL(input)
  if (!url || nodes.length < 2 || nodes.length > MAX_NODES) return
  const results = nodes.map((): Sample[] => [])
  const aborted = () => signal.aborted
  for (let round = 0; round < SAMPLE_COUNT; round++) {
    for (const [index, node] of nodes.entries()) {
      if (aborted()) return
      const delay = await probe(node, url, signal)
      if (aborted()) return
      results[index] = [...results[index], delay || null]
      report([...results])
    }
  }
}
