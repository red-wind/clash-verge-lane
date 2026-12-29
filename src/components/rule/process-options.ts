import { type AppRoute, processTarget } from './app-routing'

interface ProcessOption {
  name: string
  target: AppRoute
  running: boolean
  recent: boolean
}

export function processOptions(
  running: string[],
  recent: string[],
  query: string,
  byName: boolean,
) {
  const filter = query.trim().toLowerCase()
  const options = new Map<string, ProcessOption>()
  const matches = new Set<string>()
  const include = (value: string, source: 'running' | 'recent') => {
    const process = processTarget(value)
    if (!process || (!byName && process.type !== 'PROCESS-PATH')) return
    const name = value.split(/[/\\]/u).at(-1)
    if (!name) return
    const target = byName ? processTarget(name) : process
    if (!target) return
    const key = target.value.toLowerCase()
    const row = options.get(key) ?? {
      name,
      target,
      recent: false,
      running: false,
    }
    row[source] = true
    options.set(key, row)
    if (value.toLowerCase().includes(filter)) matches.add(key)
  }
  for (const path of running) include(path, 'running')
  for (const value of recent) include(value, 'recent')
  return [...options.entries()]
    .filter(([key]) => matches.has(key))
    .map(([, row]) => row)
    .sort(
      (a, b) =>
        Number(b.recent) - Number(a.recent) ||
        Number(b.running) - Number(a.running) ||
        a.name.localeCompare(b.name),
    )
}
