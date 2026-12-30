import type { SiteResponse, SiteResponseTarget } from '@/services/bindings'

export type SiteResult =
  | SiteResponse
  | { elapsedMs: number; status?: never }
  | 'testing'
  | 'timeout'
  | 'failed'

const responses = new Map<string, Map<string, SiteResult>>()

export function readResponses(scope: string) {
  return new Map(responses.get(scope))
}

export function saveResponse(scope: string, host: string, result: SiteResult) {
  if (result === 'testing') return
  const saved = responses.get(scope) ?? new Map<string, SiteResult>()
  saved.set(host, result)
  responses.delete(scope)
  responses.set(scope, saved)
  if (responses.size > 4) responses.delete(responses.keys().next().value!)
}

export function groupTargets(targets: SiteResponseTarget[]) {
  const groups = new Map<string, string[]>()
  for (const target of targets) {
    const host = target.host.toLowerCase()
    const names = groups.get(host) ?? []
    names.push(target.name)
    groups.set(host, names)
  }
  return Array.from(groups, ([host, names]) => ({ host, names }))
}

export async function runSiteChecks(
  hosts: string[],
  signal: AbortSignal,
  request: (host: string) => Promise<Exclude<SiteResult, 'testing'>>,
  report: (host: string, result: SiteResult) => void,
) {
  const queue = hosts.values()
  const aborted = () => signal.aborted
  const worker = async () => {
    while (!aborted()) {
      const { value: host, done } = queue.next()
      if (done) return
      report(host, 'testing')
      const response = await request(host).catch(() => 'failed' as const)
      if (!aborted()) report(host, response)
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, hosts.length) }, worker))
}
