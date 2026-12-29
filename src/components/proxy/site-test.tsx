import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react'

import { useProxiesData } from '@/providers/app-data-context'
import { showNotice } from '@/services/notice-service'
import type { ProxyNodeView } from '@/types/proxy-view'

import {
  eligibleNodes,
  probeNodes,
  regularView,
  rememberProbe,
  siteRevision,
  SITE_BATCH_LIMIT,
  visibleNodes,
} from './site-probe'
import { SiteContext } from './site-test-context'
import type { HeadState } from './use-head-state'
import { useProxySite } from './use-proxy-site'

type Session = {
  revision: string
  target?: string
  delays: ReadonlyMap<string, number>
  run?: AbortController
}

export function SiteTestProvider({
  children,
  chain = false,
}: {
  children: ReactNode
  chain?: boolean
}) {
  const { current, enabled, host } = useProxySite()
  const { proxyView, isProxyViewError } = useProxiesData(false)
  const target = enabled && !chain && !isProxyViewError ? host : undefined
  const profile = current?.uid ?? ''
  const [session, setSession] = useState<Session>(() => ({
    revision: '',
    delays: new Map(),
  }))
  const tracking = !!target
  const revision = useMemo(
    () =>
      tracking && proxyView && current?.uid
        ? siteRevision(current.uid, current.updated, proxyView)
        : '',
    [current?.uid, current?.updated, proxyView, tracking],
  )
  if (session.revision !== revision || session.target !== target) {
    setSession({
      revision,
      target,
      delays: new Map(),
    })
  }
  const { run, delays } = session
  useLayoutEffect(() => () => run?.abort(), [run])
  const view = useMemo(
    () => proxyView && regularView(proxyView, profile),
    [proxyView, profile],
  )
  const nodes = useMemo(
    () => (target && proxyView ? eligibleNodes(proxyView) : new Set<string>()),
    [proxyView, target],
  )

  const value = useMemo(() => {
    if (!view || (!target && view === proxyView)) return null
    const { records } = view
    async function start(list: ProxyNodeView[]) {
      if (run || !target) return
      if (!list.length || list.length > SITE_BATCH_LIMIT) {
        showNotice.warning('proxies.site.limit', { max: SITE_BATCH_LIMIT })
        return
      }
      const controller = new AbortController()
      setSession((previous) => ({ ...previous, run: controller }))
      await probeNodes(list, target, controller.signal, (id, delay) => {
        rememberProbe(profile, records[id], delay)
        setSession((previous) => {
          if (previous.run !== controller) return previous
          return {
            ...previous,
            delays: new Map(previous.delays).set(id, delay),
          }
        })
      })
      if (!controller.signal.aborted)
        setSession((previous) => ({ ...previous, run: undefined }))
    }
    const stop = () => {
      run?.abort()
      setSession((previous) => ({
        ...previous,
        run: undefined,
        delays: new Map(
          [...previous.delays].filter(([, delay]) => delay !== -2),
        ),
      }))
    }

    return {
      view,
      target,
      nodes,
      delays,
      busy: !!run,
      stop,
      single: (node: ProxyNodeView) => void start([node]),
      batch: (name: string, state: HeadState) =>
        void start(visibleNodes(view, name, state, nodes)),
    }
  }, [view, target, profile, proxyView, nodes, delays, run])
  return <SiteContext value={value}>{children}</SiteContext>
}
