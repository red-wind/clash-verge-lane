import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { useProxiesData } from '@/providers/app-data-context'
import { showNotice } from '@/services/notice-service'
import type { ProxyNodeView } from '@/types/proxy-view'

import {
  eligibleNodes,
  groupNodes,
  probeNodes,
  readSiteDelays,
  regularView,
  rememberProbe,
  saveSiteDelay,
  siteRevision,
  SITE_SKIPPED,
} from './site-probe'
import { SiteContext } from './site-test-context'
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
  const activeSinceRef = useRef(0)
  useLayoutEffect(() => {
    activeSinceRef.current = Date.now()
  }, [profile, current?.updated])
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
      delays: target ? readSiteDelays(revision, target) : new Map(),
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
    async function start(list: ProxyNodeView[], skipped: string[] = []) {
      if (run || !target) return
      if (!list.length && !skipped.length) {
        showNotice.warning('proxies.site.empty')
        return
      }
      const controller = new AbortController()
      for (const id of skipped)
        saveSiteDelay(revision, target, id, SITE_SKIPPED)
      setSession((previous) => {
        const delays = new Map(previous.delays)
        for (const id of skipped) delays.set(id, SITE_SKIPPED)
        return { ...previous, run: controller, delays }
      })
      await probeNodes(list, target, controller.signal, (id, delay) => {
        saveSiteDelay(revision, target, id, delay)
        rememberProbe(profile, records[id], delay, nodes.size)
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
      const completed = target ? readSiteDelays(revision, target) : new Map()
      setSession((previous) => ({
        ...previous,
        run: undefined,
        delays: completed,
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
      batch: (name: string, timeout?: number) => {
        const group = groupNodes(
          view,
          name,
          nodes,
          timeout,
          activeSinceRef.current,
        )
        void start(group.nodes, group.skipped)
      },
    }
  }, [view, target, profile, proxyView, nodes, delays, run, revision])
  return <SiteContext value={value}>{children}</SiteContext>
}
