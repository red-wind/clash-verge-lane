import { createContext, use } from 'react'

import type { ProxyNodeView, ProxyViewV1 } from '@/types/proxy-view'

type SiteTests = {
  view: ProxyViewV1
  target?: string
  nodes: Set<string>
  delays: ReadonlyMap<string, number>
  busy: boolean
  single: (node: ProxyNodeView) => void
  batch: (name: string, timeout?: number) => void
  stop: () => void
}

export const SiteContext = createContext<SiteTests | null>(null)
export const useSiteTests = () => use(SiteContext)
