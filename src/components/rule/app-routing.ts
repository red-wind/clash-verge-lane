import { load } from 'js-yaml'
import { isEqual } from 'lodash-es'

import { isRecord, isStringList } from '@/utils/values'

export interface AppRoute {
  type: 'PROCESS-NAME' | 'PROCESS-PATH'
  value: string
  group: string | null
}

export interface AppRouting {
  profile: string
  mode: 'off' | 'only' | 'direct'
  apps: AppRoute[]
}

const validField = (value: string) =>
  Boolean(value) &&
  value.trim() === value &&
  !value.includes(',') &&
  !Array.from(value).some((char) => char.charCodeAt(0) < 32)

export function processTarget(value: string): AppRoute | undefined {
  if (!validField(value)) return
  if (!/[/\\]/u.test(value)) return { type: 'PROCESS-NAME', value, group: null }
  if (/^(?:\/|[A-Za-z]:[/\\]|\\\\)/u.test(value)) {
    return { type: 'PROCESS-PATH', value, group: null }
  }
}

export function availableGroups(runtime: string[], live: string[]) {
  const names = new Set(live)
  return runtime.filter(
    (name, index) =>
      names.has(name) &&
      validField(name) &&
      !['DIRECT', 'GLOBAL', 'REJECT', 'REJECT-DROP', 'PASS'].includes(name) &&
      runtime.indexOf(name) === index &&
      runtime.lastIndexOf(name) === index,
  )
}

function processKey(value: string) {
  const key = value.toLowerCase()
  return /^(?:[a-z]:[/\\]|\\\\)/u.test(key) ? key.replaceAll('/', '\\') : key
}

export function processOverlaps(app: AppRoute, other: AppRoute) {
  const left = processKey(app.value)
  const right = processKey(other.value)
  if (app.type === other.type) return left === right
  return left.split(/[/\\]/u).at(-1) === right.split(/[/\\]/u).at(-1)
}

export function unavailableRoutes(policy: AppRouting, groups: string[]) {
  return policy.mode === 'only'
    ? policy.apps.filter(
        (app) => app.group !== null && !groups.includes(app.group),
      )
    : []
}

export function canApplyRouting(policy: AppRouting, groups: string[]) {
  if (policy.mode === 'off') return true
  return (
    policy.apps.length > 0 &&
    !unavailableRoutes(policy, groups).length &&
    policy.apps.every(
      (app, index) =>
        processTarget(app.value)?.type === app.type &&
        !policy.apps.some(
          (other, i) => i < index && processOverlaps(app, other),
        ),
    )
  )
}

function extension(source: string) {
  const mapping: unknown = load(source)
  if (!isRecord(mapping)) throw new Error('Expected a rule extension.')
  for (const key of ['prepend', 'append', 'delete']) {
    if (!(key in mapping)) mapping[key] = []
    if (!isStringList(mapping[key])) {
      throw new Error('Invalid rule extension list.')
    }
  }
  return mapping
}

function isRouting(data: unknown): data is AppRouting {
  return (
    isRecord(data) &&
    typeof data.profile === 'string' &&
    (data.mode === 'only' || data.mode === 'direct' || data.mode === 'off') &&
    Array.isArray(data.apps) &&
    data.apps.every(
      (app: unknown) =>
        isRecord(app) &&
        typeof app.value === 'string' &&
        (app.type === 'PROCESS-PATH' || app.type === 'PROCESS-NAME') &&
        (app.group === null || typeof app.group === 'string'),
    )
  )
}

export function readRouting(source: string, profile: string): AppRouting {
  const data = extension(source)['app-routing']
  if (data === undefined) return { profile, mode: 'off', apps: [] }
  if (!isRouting(data) || data.profile !== profile) {
    throw new Error('Invalid or mismatched app routing policy.')
  }
  return data
}

export function writeRouting(source: string, policy: AppRouting) {
  readRouting(source, policy.profile)
  const original = extension(source)
  delete original['app-routing']
  const body = source.replace(
    /^(?:app-routing|'app-routing'|"app-routing"):[^\r\n]*(?:\r?\n[ \t]+[^\r\n]*)*(?:\r?\n|$)/mu,
    '',
  )
  if (!isEqual(extension(body), original)) {
    throw new Error('Cannot edit the policy without changing other rules.')
  }
  if (policy.mode === 'off' && policy.apps.length === 0) return body
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const result =
    body +
    (body.endsWith('\n') ? '' : newline) +
    'app-routing: ' +
    JSON.stringify(policy) +
    newline
  if (!isEqual(readRouting(result, policy.profile), policy)) {
    throw new Error('Cannot write the app routing policy in this YAML format.')
  }
  return result
}
