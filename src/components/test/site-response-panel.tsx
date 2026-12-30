import { RefreshRounded, StopRounded } from '@mui/icons-material'
import {
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BaseEmpty } from '@/components/base'
import { ProxySiteSettings } from '@/components/proxy/proxy-site-settings'
import { useProxySite } from '@/components/proxy/use-proxy-site'
import { checkSiteResponse, getSiteResponseTargets } from '@/services/cmds'
import { useQuery } from '@/services/query-client'

import {
  groupTargets,
  readResponses,
  runSiteChecks,
  saveResponse,
  type SiteResult,
} from './site-response'
import {
  checkNodeResponse,
  readNodeResponses,
  useSiteRoute,
  type SiteRoute,
} from './use-site-route'

type Result = SiteResult | 'queued' | 'stopped'

const statusKeys = {
  queued: 'tests.response.queued',
  testing: 'tests.unlock.page.actions.testing',
  stopped: 'tests.response.stopped',
  timeout: 'shared.labels.timeout',
  failed: 'tests.statuses.test.failed',
  pending: 'tests.statuses.test.pending',
} as const

export function SiteResponsePanel({ active }: { active: boolean }) {
  const route = useSiteRoute(active)
  if (!active) return null
  if (route.pending) return <CircularProgress size={22} />
  return <SiteTests key={route.key} route={route} />
}

function SiteTests({ route }: { route: SiteRoute }) {
  const { t } = useTranslation()
  const site = useProxySite()
  const { scope, node, http, group, groups } = route
  const available = http || !!node
  const completedResults = () =>
    http ? readResponses(scope) : readNodeResponses(route)
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['siteResponseTargets'],
    queryFn: getSiteResponseTargets,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const [results, setResults] = useState<Map<string, Result>>(completedResults)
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

  const run = async (hosts: string[]) => {
    if (batchRef.current || !available) return
    const controller = new AbortController()
    batchRef.current = controller
    controller.signal.onabort = () => {
      if (batchRef.current !== controller) return
      setPhase('stopping')
      const completed = completedResults()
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
        http
          ? checkSiteResponse
          : (host) => checkNodeResponse(route, host, controller.signal),
        (host, result) => {
          if (http) saveResponse(scope, host, result)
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
        <Select
          size="small"
          displayEmpty
          disabled={busy}
          value={http ? 'http' : group ? 'group:' + group.name : ''}
          onChange={(event) => route.choose(event.target.value)}
          inputProps={{ 'aria-label': t('tests.response.route') }}
          sx={{ minWidth: 160, maxWidth: '100%', fontSize: 14 }}
          renderValue={() =>
            http
              ? t('tests.response.http')
              : group
                ? [group.name, node?.name ?? group.now]
                    .filter(Boolean)
                    .join(' → ')
                : t('tests.response.route')
          }
        >
          {groups.map((item) => (
            <MenuItem key={item.name} value={'group:' + item.name}>
              {[item.name, item.now].filter(Boolean).join(' → ')}
            </MenuItem>
          ))}
          <MenuItem value="http">{t('tests.response.http')}</MenuItem>
        </Select>
        <Typography variant="body2">{t('tests.response.target')}</Typography>
        <ProxySiteSettings />
        <Button
          sx={{ ml: 'auto' }}
          size="small"
          variant="contained"
          startIcon={busy ? <StopRounded /> : <RefreshRounded />}
          disabled={!available || phase === 'stopping'}
          onClick={() =>
            busy
              ? batchRef.current?.abort()
              : void run(targets.map(({ host }) => host))
          }
        >
          {busy ? t('tests.response.stop') : t('tests.page.actions.testAll')}
        </Button>
      </Stack>
      <Typography
        variant="body2"
        color={available ? 'text.secondary' : 'warning.main'}
      >
        {http
          ? t('tests.response.description')
          : node
            ? t('tests.response.nodeHint')
            : t('tests.response.noNode')}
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
            ? response.status !== undefined && response.status >= 400
              ? 'warning'
              : 'info'
            : result === 'failed' || result === 'timeout'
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
                    disabled={!available || busy}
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
                        ? result.status === undefined
                          ? t('tests.response.received')
                          : 'HTTP ' + result.status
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
