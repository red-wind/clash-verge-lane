import PublicRounded from '@mui/icons-material/PublicRounded'
import StopRounded from '@mui/icons-material/StopRounded'
import { Box, ButtonBase, IconButton } from '@mui/material'
import { useTranslation } from 'react-i18next'

import delayManager from '@/services/delay'
import type { ResolvedProxyMember } from '@/types/proxy-view'

import { SITE_TIMEOUT } from './site-probe'
import { useSiteTests } from './site-test-context'
import type { HeadState } from './use-head-state'

export function SiteDelay({ member }: { member: ResolvedProxyMember }) {
  const site = useSiteTests()
  const { t } = useTranslation()
  if (
    !site?.target ||
    member.kind !== 'node' ||
    !site.nodes.has(member.node.recordId)
  )
    return null
  const delay = site.delays.get(member.node.recordId)
  const title = t('proxies.site.single', { host: site.target })
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        whiteSpace: 'nowrap',
        fontSize: 13,
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{ color: 'text.disabled', mx: 0.25 }}
      >
        |
      </Box>
      <ButtonBase
        title={title + '\n' + t('proxies.site.warning')}
        aria-label={title}
        aria-disabled={site.busy}
        onClick={(event) => {
          event.stopPropagation()
          if (!site.busy) site.single(member.node)
        }}
        sx={{
          px: 0.5,
          py: 0.5,
          borderRadius: 1,
          cursor: site.busy ? 'wait' : 'pointer',
          color:
            delay === undefined
              ? 'text.secondary'
              : delayManager.formatDelayColor(delay, SITE_TIMEOUT),
          '&:hover': { bgcolor: 'action.hover' },
        }}
      >
        {delay === -2
          ? '…'
          : delay === 0
            ? t('proxies.site.failed')
            : (delay ?? '—') + ' ms'}
      </ButtonBase>
    </Box>
  )
}

export function SiteGroupButton({
  groupName,
  headState,
  onExpand,
}: {
  groupName: string
  headState: HeadState
  onExpand?: () => void
}) {
  const site = useSiteTests()
  const { t } = useTranslation()
  if (!site?.target) return null
  const title = site.busy
    ? t('proxies.site.stop')
    : t('proxies.site.group', { host: site.target })
  return (
    <IconButton
      size="small"
      title={site.busy ? title : title + '\n' + t('proxies.site.warning')}
      aria-label={title}
      color={site.busy ? 'warning' : 'primary'}
      onClick={(event) => {
        event.stopPropagation()
        if (site.busy) site.stop()
        else {
          if (!headState.open) onExpand?.()
          site.batch(groupName, headState)
        }
      }}
    >
      {site.busy ? (
        <StopRounded fontSize="inherit" />
      ) : (
        <PublicRounded fontSize="inherit" />
      )}
    </IconButton>
  )
}
