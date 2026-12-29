import type { SiteResponse, SiteResponseTarget } from '@/services/bindings'

export type SiteResult = SiteResponse | 'testing' | 'failed'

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
  request: (host: string) => Promise<SiteResponse>,
  report: (host: string, result: SiteResult) => void,
) {
  const queue = hosts.values()
  const worker = async () => {
    while (!signal.aborted) {
      const { value: host, done } = queue.next()
      if (done) return
      report(host, 'testing')
      const response = await request(host).catch(() => 'failed' as const)
      if (!signal.aborted) report(host, response)
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, hosts.length) }, worker))
}
