import { dump } from 'js-yaml'

import { parseRuleExtension } from './connection-rule'

type ProcessInfo = Pick<IConnectionsItem['metadata'], 'process' | 'processPath'>

export interface ProcessTarget {
  type: 'PROCESS-PATH' | 'PROCESS-NAME'
  value: string
}

export function validRuleField(value: string) {
  return !!value && value === value.trim() && !/[\r\n,]/u.test(value)
}

export function collectProcesses(items: ProcessInfo[]) {
  const unique = new Map<string, ProcessTarget>()
  let unavailable = 0
  for (const { process, processPath } of items) {
    const value = processPath || process
    if (!value || !validRuleField(value)) {
      unavailable++
      continue
    }
    const type = processPath ? 'PROCESS-PATH' : 'PROCESS-NAME'
    unique.set(type + ',' + value, { type, value })
  }
  return { targets: [...unique.values()], unavailable }
}

export function planProcessRules(
  source: string,
  targets: ProcessTarget[],
  policy: string,
) {
  if (!validRuleField(policy)) throw new Error('Invalid process policy')
  const config = parseRuleExtension(source)
  for (const key of ['prepend', 'append', 'delete']) config[key] ??= []
  const pending = new Set(
    targets.map(({ type, value }) => {
      if (!validRuleField(value)) throw new Error('Invalid process condition')
      return type + ',' + value
    }),
  )
  const changes: { condition: string; previous?: string }[] = []
  const seen = new Set<string>()
  let ambiguous = false
  for (const key of ['prepend', 'append'] as const) {
    const rules = config[key]
    if (!rules) continue
    const next: string[] = []
    for (const rule of rules) {
      const [type, value, previous, ...rest] = rule
        .split(',')
        .map((part) => part.trim())
      const condition = type + ',' + value
      if (seen.has(condition)) ambiguous = true
      if (pending.delete(condition)) {
        seen.add(condition)
        if (!previous || rest.length) ambiguous = true
        if (previous !== policy) {
          changes.push({ condition, previous })
          next.push(condition + ',' + policy)
          continue
        }
      }
      next.push(rule)
    }
    config[key] = next
  }
  if (pending.size) {
    const added = [...pending].map((condition) => {
      changes.push({ condition })
      return condition + ',' + policy
    })
    config.prepend = [...added, ...(config.prepend ?? [])]
  }
  const header = source.match(/^(?:[ \t]*(?:#[^\r\n]*)?\r?\n)*/u)?.[0] ?? ''
  return {
    changes,
    ambiguous,
    content:
      ambiguous || !changes.length
        ? source
        : header + dump(config, { forceQuotes: true, lineWidth: -1 }),
  }
}
