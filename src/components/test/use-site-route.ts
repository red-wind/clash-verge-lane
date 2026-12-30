import { useMemo, useState } from 'react'

import {
  activeSiteNode,
  isSiteGroup,
  probeNodes,
  readNodeDelays,
  regularView,
  rememberProbe,
  saveSiteDelay,
  siteRevision,
  SITE_FAILED,
} from '@/components/proxy/site-probe'
import { resolveClashMode } from '@/hooks/clash-mode'
import { useLocalStorage } from '@/hooks/use-local-storage'
import { useProfiles } from '@/hooks/use-profiles'
import {
  useClashConfigData,
  useProxiesData,
} from '@/providers/app-data-context'

import type { SiteResult } from './site-response'

const choices = new Map<string, string>()
const rawGroup = (value: string) => value

export function useSiteRoute(active: boolean) {
  const { current, error } = useProfiles()
  const { clashConfig } = useClashConfigData()
  const { proxyView, isProxyViewPending, isProxyViewError } =
    useProxiesData(active)
  const mode = resolveClashMode(clashConfig?.mode)
  const profile = current?.uid ?? ''
  const scope = JSON.stringify([profile, current?.updated, mode])
  const [homeGroup] = useLocalStorage(
    'clash-verge-selected-proxy-group:' + profile,
    '',
    rawGroup,
  )
  const [choice, setChoice] = useState(() => ({
    scope,
    value: choices.get(scope),
  }))
  const value = choice.scope === scope ? choice.value : choices.get(scope)
  const view =
    active && !isProxyViewError && !error && profile ? proxyView : undefined
  const inventory = useMemo(() => {
    if (!view) return
    const groups =
      mode === 'global' && view.global
        ? [view.global]
        : mode === 'rule'
          ? view.groups.filter((group) => !group.hidden && isSiteGroup(group))
          : []
    return {
      groups,
      revision: siteRevision(profile, current?.updated, view),
    }
  }, [view, profile, current?.updated, mode])
  const groups = inventory?.groups ?? []
  const revision = inventory?.revision ?? ''
  const http = !!view && value === 'http'
  const group = http
    ? undefined
    : (groups.find((item) => 'group:' + item.name === value) ??
      groups.find((item) => item.name === homeGroup) ??
      groups.find((item) => item.type === 'Selector') ??
      groups[0])
  const node = useMemo(() => {
    if (!view || !group) return
    return activeSiteNode(regularView(view, profile), group)
  }, [view, profile, group])

  function choose(next: string) {
    choices.delete(scope)
    choices.set(scope, next)
    if (choices.size > 4) choices.delete(choices.keys().next().value!)
    setChoice({ scope, value: next })
  }

  return {
    pending: isProxyViewPending,
    scope,
    key: http
      ? scope
      : JSON.stringify([
          scope,
          revision,
          group?.name,
          node?.recordId,
          node?.id,
        ]),
    profile,
    revision,
    groups,
    group,
    node,
    http,
    choose,
    count: view ? Object.keys(view.records).length : 0,
  }
}

export type SiteRoute = ReturnType<typeof useSiteRoute>

function nodeReading(delay: number): Exclude<SiteResult, 'testing'> {
  if (delay === 0) return 'timeout'
  if (delay < 0) return 'failed'
  return { elapsedMs: delay }
}

export function readNodeResponses(route: SiteRoute) {
  const results = new Map<string, SiteResult>()
  if (route.node) {
    for (const [host, delay] of readNodeDelays(
      route.revision,
      route.node.recordId,
    )) {
      results.set(host, nodeReading(delay))
    }
  }
  return results
}

export async function checkNodeResponse(
  route: SiteRoute,
  host: string,
  signal: AbortSignal,
) {
  const { node, profile, revision, count } = route
  if (!node) return 'failed' as const
  let result = SITE_FAILED
  const request = Symbol()
  await probeNodes([node], host, signal, (id, delay) => {
    rememberProbe(profile, node, delay, count, request)
    saveSiteDelay(revision, host, id, delay)
    result = delay
  })
  return nodeReading(result)
}
