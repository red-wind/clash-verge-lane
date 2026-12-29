import { Alert } from '@mui/material'
import { useTranslation } from 'react-i18next'

import { useSystemState } from '@/hooks/use-system-state'
import { useClashConfigData } from '@/providers/app-data-context'

export function NetworkCoverage({ traffic = false }: { traffic?: boolean }) {
  const { t } = useTranslation()
  const { runningMode, isLoading, isTunModeAvailable } = useSystemState()
  const { clashConfig, isClashConfigPending } = useClashConfigData()
  if (isLoading) return null
  if (runningMode === 'NotRunning') {
    return <Alert severity="warning">{t('rules.appRouting.noCore')}</Alert>
  }
  if (!clashConfig) {
    return isClashConfigPending ? null : (
      <Alert severity="warning">{t('rules.appRouting.unknownCore')}</Alert>
    )
  }
  const lookupOff =
    traffic && clashConfig.findProcessMode?.toLowerCase() === 'off'
  const noTun = clashConfig.tun?.enable === false
  if (!noTun && !lookupOff) return null
  return (
    <Alert severity={lookupOff ? 'warning' : 'info'}>
      {noTun && t('rules.appRouting.noTun')}
      {noTun && !isTunModeAvailable && (
        <div>{t('home.components.proxyTun.status.tunModeServiceRequired')}</div>
      )}
      {lookupOff && <div>{t('rules.appRouting.noLookup')}</div>}
    </Alert>
  )
}
