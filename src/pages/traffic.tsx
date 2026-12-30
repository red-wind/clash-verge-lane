import CompareArrowsOutlined from '@mui/icons-material/CompareArrowsOutlined'
import {
  Box,
  Button,
  CardActionArea,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  ToggleButton,
  ToggleButtonGroup,
  TextField,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { BaseDialog, BasePage } from '@/components/base'
import { SiteComparison } from '@/components/connection/site-comparison'
import { SiteRatesTable } from '@/components/connection/site-rates'
import {
  compareTraffic,
  nextTrafficOrder,
  type TrafficOrder,
} from '@/components/connection/traffic-sort'
import { processTarget } from '@/components/rule/app-routing'
import { NetworkCoverage } from '@/components/rule/network-coverage'
import { useProfiles } from '@/hooks/use-profiles'
import {
  type TrafficDuration,
  useTrafficAnalysis,
} from '@/hooks/use-traffic-analysis'
import { categories, type Category } from '@/store/traffic-analysis'
import parseTraffic from '@/utils/parse-traffic'

import { navigationItems } from './_navigation-meta'

const colors = {
  proxy: 'primary',
  direct: 'success',
  inner: 'info',
  unknown: 'warning',
}
const bytes = (value: number) => parseTraffic(value).join(' ')

const TrafficPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { current, error } = useProfiles()
  const profile = !error && current?.option?.rules ? current.uid : undefined
  const [showRates, setShowRates] = useState(false)
  const [duration, setDuration] = useState<TrafficDuration>('session')
  const [category, setCategory] = useState<Category>('proxy')
  const [order, setOrder] = useState<TrafficOrder>({
    column: 'total',
    direction: 'desc',
  })
  const [confirmClear, setConfirmClear] = useState(false)
  const [comparison, setComparison] = useState<string>()
  const {
    stats,
    rates,
    recording,
    setRecording,
    interrupted,
    canClear,
    clearTraffic,
    days,
    changeRetention,
    threshold,
    changeThreshold,
    loading,
    historyError,
  } = useTrafficAnalysis(duration, showRates)
  const sampled = stats.first !== undefined

  const renderUsage = () => {
    const columns = [
      ['process', t('connections.components.fields.process'), 'left'],
      ['exitLabel', t('connections.traffic.exit'), 'left'],
      ['upload', t('shared.labels.uploaded'), 'right'],
      ['download', t('shared.labels.downloaded'), 'right'],
      ['total', t('connections.traffic.total'), 'right'],
    ] as const
    const rows = stats.rows
      .filter((row) => row.category === category)
      .map((row) => ({
        ...row,
        process:
          row.app ||
          t(
            category === 'inner'
              ? 'connections.traffic.innerName'
              : 'connections.traffic.unknownApp',
          ),
        exitLabel: t(`connections.traffic.${row.exit}Exit`),
        routable:
          category !== 'inner' &&
          processTarget(row.app)?.type === 'PROCESS-NAME',
      }))
      .sort(compareTraffic(order))
    const showRouting = rows.some((row) => row.routable)
    const routingLabel = t('connections.traffic.addToRouting')
    const addToRouting = (app: string) => {
      if (!profile) return
      void navigate(navigationItems.appRouting.path, {
        state: { routingProcess: app, routingProfile: profile },
      })
    }
    const total = Object.values(stats.totals).reduce((a, b) => a + b, 0)
    const time = (value: number) =>
      duration !== 'session' && duration && duration <= 60
        ? new Date(value).toLocaleTimeString()
        : new Date(value).toLocaleString()

    return (
      <Stack spacing={2}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1,
          }}
        >
          <Box sx={{ flexGrow: 1 }}>
            <Typography color="text.secondary" variant="body2">
              {t('connections.traffic.exitTotal')}
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {sampled ? bytes(stats.proxyBytes) : '—'}
            </Typography>
            <Typography color="text.secondary" variant="caption">
              {t('connections.traffic.exitHint')}
            </Typography>
          </Box>
          <Select
            size="small"
            value={duration}
            onChange={({ target: { value } }) =>
              setDuration(value === 'session' ? value : Number(value))
            }
            inputProps={{
              'aria-label': t('connections.components.fields.time'),
            }}
          >
            <MenuItem value="session">
              {t('connections.traffic.session')}
            </MenuItem>
            <MenuItem value={5}>{t('connections.traffic.five')}</MenuItem>
            <MenuItem value={15}>{t('connections.traffic.quarter')}</MenuItem>
            <MenuItem value={60}>{t('connections.traffic.hour')}</MenuItem>
            {!!days && (
              <MenuItem value={0}>{t('connections.traffic.today')}</MenuItem>
            )}
            {days >= 7 && (
              <MenuItem value={10080}>{t('connections.traffic.week')}</MenuItem>
            )}
            {days >= 30 && (
              <MenuItem value={43200}>
                {t('connections.traffic.month')}
              </MenuItem>
            )}
          </Select>
        </Box>
        <Box
          sx={{
            display: 'grid',
            gap: 1,
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          }}
        >
          {categories.map((key) => (
            <Paper
              key={key}
              variant="outlined"
              sx={{
                overflow: 'hidden',
                borderColor: category === key ? 'primary.main' : undefined,
              }}
            >
              <CardActionArea
                aria-pressed={key === category}
                onClick={() => setCategory(key)}
                sx={{
                  px: 1.5,
                  py: 1,
                  bgcolor: key === category ? 'action.selected' : undefined,
                }}
              >
                <Typography variant="body2" color="text.secondary">
                  {t(`connections.traffic.${key}`)}
                </Typography>
                <Typography sx={{ fontWeight: 700 }}>
                  {sampled ? bytes(stats.totals[key]) : '—'}
                </Typography>
                <Box sx={{ mt: 1, bgcolor: 'action.hover', height: 4 }}>
                  <Box
                    sx={{
                      height: '100%',
                      width: total
                        ? (100 * stats.totals[key]) / total + '%'
                        : 0,
                      bgcolor: colors[key] + '.main',
                    }}
                  />
                </Box>
              </CardActionArea>
            </Paper>
          ))}
        </Box>
        <Stack
          direction="row"
          useFlexGap
          spacing={1.5}
          sx={{ color: 'text.secondary', flexWrap: 'wrap' }}
        >
          {!recording && sampled && (
            <Typography variant="body2">
              {t('connections.traffic.paused')}
            </Typography>
          )}
          {loading && (
            <Typography variant="body2">
              {t('connections.traffic.loading')}
            </Typography>
          )}
          {historyError && (
            <Typography variant="body2" color="error">
              {t('connections.traffic.historyError')}
            </Typography>
          )}
          {interrupted && (
            <Typography variant="body2" color="warning.main">
              {t('connections.traffic.waiting')}
            </Typography>
          )}
          {stats.first !== undefined && (
            <>
              <Typography variant="body2">
                {t('connections.traffic.observed', {
                  from: time(stats.first),
                  to: time(stats.last),
                })}
              </Typography>
              <Typography variant="body2">
                {t('connections.traffic.rejected', {
                  rejected: stats.rejected,
                })}
              </Typography>
              {stats.gaps > 0 && (
                <Typography variant="body2" color="warning.main">
                  {t('connections.traffic.gaps', { gaps: stats.gaps })}
                </Typography>
              )}
              {stats.coreBytes > total && (
                <Typography variant="body2" color="warning.main">
                  {t('connections.traffic.unobserved', {
                    bytes: bytes(stats.coreBytes - total),
                  })}
                </Typography>
              )}
            </>
          )}
        </Stack>
        {rows.length ? (
          <TableContainer component={Paper} variant="outlined">
            {showRouting && !profile && (
              <Typography
                role="status"
                variant="body2"
                color="text.secondary"
                sx={{ px: 2, py: 1 }}
              >
                {t('connections.ruleDialog.noProfile')}
              </Typography>
            )}
            <Table
              size="small"
              aria-label={t(`connections.traffic.${category}`)}
            >
              <TableHead>
                <TableRow>
                  {columns.map(([column, label, align]) => (
                    <TableCell
                      key={column}
                      scope="col"
                      align={align}
                      sortDirection={
                        order.column === column ? order.direction : false
                      }
                      sx={{ whiteSpace: 'nowrap' }}
                    >
                      <TableSortLabel
                        active={order.column === column}
                        direction={
                          order.column === column
                            ? order.direction
                            : nextTrafficOrder(order, column).direction
                        }
                        onClick={() =>
                          setOrder((currentOrder) =>
                            nextTrafficOrder(currentOrder, column),
                          )
                        }
                      >
                        {label}
                      </TableSortLabel>
                    </TableCell>
                  ))}
                  {showRouting && (
                    <TableCell scope="col" align="right">
                      {t('layout.components.navigation.tabs.appRouting')}
                    </TableCell>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow
                    key={JSON.stringify([row.app, row.exit])}
                    sx={{ '& td': { whiteSpace: 'nowrap' } }}
                  >
                    <TableCell
                      component="th"
                      scope="row"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {row.process}
                      {row.routes.size ? (
                        <Box
                          component="details"
                          sx={{
                            fontSize: '0.8rem',
                            maxWidth: 340,
                            color: 'text.secondary',
                          }}
                        >
                          <Box component="summary" sx={{ cursor: 'pointer' }}>
                            {t('connections.traffic.routes')}
                          </Box>
                          {[...row.routes].map((route) => (
                            <Box key={route} sx={{ py: 0.5 }}>
                              {route}
                            </Box>
                          ))}
                        </Box>
                      ) : (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ display: 'block' }}
                        >
                          {t('connections.traffic.noRoute')}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{row.exitLabel}</TableCell>
                    <TableCell align="right">{bytes(row.upload)}</TableCell>
                    <TableCell align="right">{bytes(row.download)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {bytes(row.upload + row.download)}
                    </TableCell>
                    {showRouting && (
                      <TableCell align="right">
                        {row.routable && (
                          <Button
                            size="small"
                            disabled={!profile}
                            aria-label={`${routingLabel} (${row.app})`}
                            onClick={() => addToRouting(row.app)}
                          >
                            {routingLabel}
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Typography align="center" color="text.secondary" sx={{ py: 4 }}>
            {loading
              ? t('connections.traffic.loading')
              : sampled
                ? t('connections.traffic.emptyCategory')
                : t('connections.traffic.empty')}
          </Typography>
        )}
        <Stack
          direction="row"
          useFlexGap
          spacing={1.5}
          sx={{ flexWrap: 'wrap', pt: 1 }}
        >
          <TextField
            select
            size="small"
            label={t('connections.traffic.retention')}
            value={days}
            sx={{ flex: '1 1 180px' }}
            onChange={(event) => {
              const next = Number(event.target.value)
              if (
                duration !== 'session' &&
                ((!next && duration === 0) ||
                  (duration > 60 && duration > next * 1440))
              )
                setDuration('session')
              changeRetention(next)
            }}
          >
            <MenuItem value={0}>{t('connections.traffic.off')}</MenuItem>
            {[1, 7, 30].map((value) => (
              <MenuItem key={value} value={value}>
                {t('connections.traffic.days', { days: value })}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label={t('connections.traffic.threshold')}
            value={threshold}
            sx={{ flex: '1 1 220px' }}
            onChange={(event) => changeThreshold(Number(event.target.value))}
          >
            <MenuItem value={0}>{t('connections.traffic.off')}</MenuItem>
            {[50, 100, 500, 1000].map((value) => (
              <MenuItem key={value} value={value}>
                {value} MiB
              </MenuItem>
            ))}
          </TextField>
        </Stack>
        <Typography color="text.secondary" variant="caption">
          {t('connections.traffic.privacy')} {t('connections.traffic.coverage')}
        </Typography>
      </Stack>
    )
  }

  return (
    <BasePage
      title={t('layout.components.navigation.tabs.traffic')}
      header={
        <Stack direction="row" spacing={1}>
          <Button
            size="small"
            disabled={!canClear}
            onClick={() => setConfirmClear(true)}
          >
            {t('shared.actions.clear')}
          </Button>
          <Button
            size="small"
            variant={recording ? 'outlined' : 'contained'}
            onClick={() => setRecording(!recording)}
          >
            {recording
              ? t('connections.traffic.pause')
              : t('connections.traffic.start')}
          </Button>
        </Stack>
      }
      contentStyle={{ height: '100%', overflow: 'auto' }}
    >
      <Stack spacing={2} sx={{ p: 2, fontVariantNumeric: 'tabular-nums' }}>
        <NetworkCoverage traffic />
        {!recording && (
          <Typography variant="body2" color="text.secondary">
            {t('rules.appRouting.pausedStats')}
          </Typography>
        )}
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <ToggleButtonGroup
            size="small"
            exclusive
            value={showRates}
            aria-label={t('layout.components.navigation.tabs.traffic')}
            onChange={(_, value: boolean | null) => {
              if (value !== null) setShowRates(value)
            }}
          >
            <ToggleButton value={false}>
              {t('connections.traffic.usage')}
            </ToggleButton>
            <ToggleButton value={true}>
              {t('connections.traffic.liveRates')}
            </ToggleButton>
          </ToggleButtonGroup>
          <Button
            size="small"
            variant="outlined"
            startIcon={<CompareArrowsOutlined />}
            onClick={() => setComparison('')}
          >
            {t('proxies.siteComparison.title')}
          </Button>
        </Stack>
        {showRates ? (
          <SiteRatesTable
            onCompare={setComparison}
            rates={rates}
            recording={recording}
            interrupted={interrupted}
          />
        ) : (
          renderUsage()
        )}
      </Stack>
      {comparison !== undefined && (
        <SiteComparison
          initialHost={comparison}
          onClose={() => setComparison(undefined)}
        />
      )}
      <BaseDialog
        open={confirmClear}
        title={t('connections.traffic.clear')}
        cancelBtn={t('shared.actions.cancel')}
        okBtn={t('shared.actions.clear')}
        onCancel={() => setConfirmClear(false)}
        onClose={() => setConfirmClear(false)}
        onOk={() => {
          clearTraffic()
          setConfirmClear(false)
        }}
      />
    </BasePage>
  )
}

export default TrafficPage
