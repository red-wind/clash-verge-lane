import { useLocalStorage } from '@/hooks/use-local-storage'
import { useProfiles } from '@/hooks/use-profiles'

import { normalizeSite } from './site-probe'

const defaults = { enabled: false, host: 'x.com' }

function parseSite(raw: string) {
  const stored = JSON.parse(raw)
  const host = typeof stored?.host === 'string' && normalizeSite(stored.host)
  return host ? { enabled: stored.enabled === true, host } : defaults
}

export function useProxySite() {
  const { current, error } = useProfiles()
  const [settings, setSettings] = useLocalStorage(
    'proxy-site-test:' + (current?.uid ?? ''),
    defaults,
    parseSite,
  )
  const available = !!current?.uid && !error
  function save(input: string, enabled: boolean) {
    const host = normalizeSite(input)
    if (available && host) setSettings({ enabled, host })
  }
  return {
    current,
    available,
    enabled: available && settings.enabled,
    host: settings.host,
    save,
  }
}
