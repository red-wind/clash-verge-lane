import { useMemo } from 'react'

import { readStorageItem, useLocalStorage } from '@/hooks/use-local-storage'
import { useProfiles } from '@/hooks/use-profiles'

import { normalizeSite } from './site-probe'

const defaults = { enabled: false, host: 'x.com' }
const siteKey = (uid: string) => 'proxy-site-test:' + uid

function parseSite(raw: string) {
  const stored: { host?: unknown; enabled?: unknown } | null = JSON.parse(raw)
  if (typeof stored?.host !== 'string') return defaults
  const host = normalizeSite(stored.host)
  return host ? { enabled: stored.enabled === true, host } : defaults
}

function legacySite(items: IProfilesConfig['items']) {
  let match: typeof defaults | undefined
  for (const { uid, type } of items ?? []) {
    if (!uid || (type !== 'remote' && type !== 'local')) continue
    try {
      const raw = readStorageItem(siteKey(uid))
      if (!raw) continue
      const site = parseSite(raw)
      if (match && (match.enabled !== site.enabled || match.host !== site.host))
        return defaults
      match = site
    } catch {
      return defaults
    }
  }
  return match ?? defaults
}

export function useProxySite() {
  const { current, error, profiles } = useProfiles()
  const [saved, setSaved] = useLocalStorage<typeof defaults | null>(
    siteKey(current?.uid ?? ''),
    null,
    parseSite,
  )
  const [fallback, setFallback] = useLocalStorage<typeof defaults | null>(
    'proxy-site-test-default',
    null,
    parseSite,
  )
  const available = !!current?.uid && !error
  const settings = useMemo(
    () => saved ?? fallback ?? legacySite(profiles?.items),
    [saved, fallback, profiles?.items],
  )
  function save(input: string, enabled: boolean) {
    const host = normalizeSite(input)
    if (!available || !host) return
    setSaved({ enabled, host })
    setFallback({ enabled, host })
  }
  return {
    current,
    available,
    enabled: available && settings.enabled,
    host: settings.host,
    save,
  }
}
