import { RefreshRounded, StopRounded } from '@mui/icons-material'
import {
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  Stack,
  Typography,
} from '@mui/material'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BaseEmpty } from '@/components/base'
import { ProxySiteSettings } from '@/components/proxy/proxy-site-settings'
import { useProxySite } from '@/components/proxy/use-proxy-site'
import { useProfiles } from '@/hooks/use-profiles'
import { checkSiteResponse, getSiteResponseTargets } from '@/services/cmds'
import { useQuery } from '@/services/query-client'

import {
  groupTargets,
  readResponses,
  runSiteChecks,
  saveResponse,
  type SiteResult,
} from './site-response'

type Result = SiteResult | 'queued' | 'stopped'

const statusKeys = {
  queued: 'tests.response.queued',
  testing: 'tests.unlock.page.actions.testing',
  stopped: 'tests.response.stopped',
  failed: 'tests.statuses.test.failed',
  pending: 'tests.statuses.test.pending',
} as const

export function SiteResponsePanel({ active }: { active: boolean }) {
  const { current } = useProfiles()
  const scope = JSON.stringify([current?.uid, current?.updated])
  return <SiteTests key={scope} active={active} scope={scope} />
}

function SiteTests({ active, scope }: { active: boolean; scope: string }) {
  const { t } = useTranslation()
  const site = useProxySite()
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['siteResponseTargets'],
    queryFn: getSiteResponseTargets,
    enabled: active,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const [results, setResults] = useState<Map<string, Result>>(() =>
    readResponses(scope),
  )
  const [phase, setPhase] = useState<'idle' | 'running' | 'stopping'>('idle')
  const batchRef = useRef<AbortController | null>(null)

  useLayoutEffect(
    () => () => {
      const batch = batchRef.current
      batchRef.current = null
      batch?.abort()
    },
    [],
  )

  useLayoutEffect(() => {
    if (!active) batchRef.current?.abort()
  }, [active])

  const run = async (hosts: string[]) => {
    if (batchRef.current) return
    const controller = new AbortController()
    batchRef.current = controller
    controller.signal.onabort = () => {
      if (batchRef.current !== controller) return
      setPhase('stopping')
      const completed = readResponses(scope)
      setResults((previous) => {
        const next = new Map(previous)
        for (const [host, result] of next) {
          if (result === 'testing' || result === 'queued')
            next.set(host, completed.get(host) ?? 'stopped')
        }
        return next
      })
    }
    setPhase('running')
    setResults((previous) => {
      const next = new Map(previous)
      for (const host of hosts) next.set(host, 'queued')
      return next
    })
    try {
      await runSiteChecks(
        hosts,
        controller.signal,
        checkSiteResponse,
        (host, result) => {
          saveResponse(scope, host, result)
          setResults((previous) => new Map(previous).set(host, result))
        },
      )
    } finally {
      if (batchRef.current === controller) {
        batchRef.current = null
        setPhase('idle')
      }
    }
  }

  if (!active) return null
  if (isPending) return <CircularProgress size={22} />
  if (error || !data?.length)
    return (
      <BaseEmpty
        textKey="tests.response.unavailable"
        extra={
          <Button onClick={() => void refetch()}>
            {t('shared.actions.retry')}
          </Button>
        }
      />
    )

  const targets = groupTargets(data)
  const busy = phase !== 'idle'
  return (
    <Stack spacing={1.5}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
      >
        <Typography variant="body2">{t('tests.response.target')}</Typography>
        <ProxySiteSettings />
        <Button
          sx={{ ml: 'auto' }}
          size="small"
          variant="contained"
          startIcon={busy ? <StopRounded /> : <RefreshRounded />}
          disabled={phase === 'stopping'}
          onClick={() =>
            busy
              ? batchRef.current?.abort()
              : void run(targets.map(({ host }) => host))
          }
        >
          {busy ? t('tests.response.stop') : t('tests.page.actions.testAll')}
        </Button>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {t('tests.response.description')}
      </Typography>
      {busy && (
        <Typography role="status" variant="caption" color="text.secondary">
          {t('tests.response.stopHint')}
        </Typography>
      )}
      <Grid container spacing={1.5} columns={{ xs: 1, sm: 2, md: 3 }}>
        {targets.map(({ host, names }) => {
          const selected = site.enabled && site.host === host
          const result = results.get(host) ?? 'pending'
          const response = typeof result === 'object' ? result : undefined
          const color = response
            ? response.status >= 400
              ? 'warning'
              : 'info'
            : result === 'failed'
              ? 'error'
              : 'default'
          return (
            <Grid size={1} key={host}>
              <Card
                variant="outlined"
                sx={({ palette }) => ({
                  display: 'flex',
                  flexDirection: 'column',
                  height: '100%',
                  borderRadius: 2,
                  borderLeftWidth: 4,
                  borderLeftColor:
                    color === 'default' ? palette.divider : palette[color].main,
                  backgroundColor:
                    palette.mode === 'dark' ? '#282a36' : '#ffffff',
                })}
              >
                <Stack
                  direction="row"
                  sx={{ p: 1.3, flex: 1, alignItems: 'center', gap: 1 }}
                >
                  <Box sx={{ flex: 1, overflowWrap: 'anywhere' }}>
                    <Typography
                      variant="subtitle1"
                      sx={{ fontWeight: 600, lineHeight: 1.4 }}
                    >
                      {names.join(' / ')}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {host}
                    </Typography>
                  </Box>
                  <Button
                    variant="outlined"
                    size="small"
                    disabled={busy}
                    aria-label={t('tests.response.testHost', { host })}
                    sx={{
                      minWidth: 32,
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                    }}
                    onClick={() => void run([host])}
                  >
                    {result === 'testing' ? (
                      <CircularProgress size={16} />
                    ) : (
                      <RefreshRounded />
                    )}
                  </Button>
                </Stack>
                <Divider sx={{ borderStyle: 'dashed', mx: 1.3 }} />
                <Stack
                  direction="row"
                  sx={{
                    px: 1.3,
                    py: 0.75,
                    gap: 1,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                  }}
                >
                  <Chip
                    size="small"
                    color={color}
                    variant="outlined"
                    label={
                      typeof result === 'object'
                        ? 'HTTP ' + result.status
                        : t(statusKeys[result])
                    }
                  />
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {response ? response.elapsedMs + ' ms' : '—'}
                  </Typography>
                  <Button
                    size="small"
                    aria-label={t('tests.response.chooseTarget', { host })}
                    aria-pressed={selected}
                    disabled={!site.available}
                    onClick={() => site.save(host, !selected)}
                    variant={selected ? 'outlined' : 'text'}
                    sx={{ ml: 'auto', py: 0.25, textTransform: 'none' }}
                  >
                    {selected
                      ? t('tests.response.currentTarget')
                      : t('tests.response.setTarget')}
                  </Button>
                </Stack>
              </Card>
            </Grid>
          )
        })}
      </Grid>
    </Stack>
  )
}
