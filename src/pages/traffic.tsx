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
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BaseDialog, BasePage } from '@/components/base'
import { useTrafficAnalysis } from '@/hooks/use-traffic-analysis'
import { categories, type Category } from '@/store/traffic-analysis'
import parseTraffic from '@/utils/parse-traffic'

const colors = {
  proxy: 'primary',
  direct: 'success',
  inner: 'info',
  unknown: 'warning',
}
const bytes = (value: number) => parseTraffic(value).join(' ')

const TrafficPage = () => {
  const { t } = useTranslation()
  const [duration, setDuration] = useState(60)
  const [category, setCategory] = useState<Category>('proxy')
  const [confirmClear, setConfirmClear] = useState(false)
  const { stats, recording, setRecording, interrupted, clearTraffic } =
    useTrafficAnalysis(duration)
  const rows = stats.rows.filter((row) => row.category === category)
  const total = Object.values(stats.totals).reduce((a, b) => a + b, 0)
  const sampled = stats.first !== undefined

  return (
    <BasePage
      title={t('layout.components.navigation.tabs.traffic')}
      header={
        <Stack direction="row" spacing={1}>
          <Button
            size="small"
            disabled={!sampled}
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
            onChange={(event) => setDuration(Number(event.target.value))}
            inputProps={{
              'aria-label': t('connections.components.fields.time'),
            }}
          >
            <MenuItem value={5}>{t('connections.traffic.five')}</MenuItem>
            <MenuItem value={15}>{t('connections.traffic.quarter')}</MenuItem>
            <MenuItem value={60}>{t('connections.traffic.hour')}</MenuItem>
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
          {interrupted && (
            <Typography variant="body2" color="warning.main">
              {t('connections.traffic.waiting')}
            </Typography>
          )}
          {stats.first !== undefined && (
            <>
              <Typography variant="body2">
                {t('connections.traffic.observed', {
                  from: new Date(stats.first).toLocaleTimeString(),
                  to: new Date(stats.last).toLocaleTimeString(),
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
            <Table
              size="small"
              aria-label={t(`connections.traffic.${category}`)}
            >
              <TableHead>
                <TableRow>
                  <TableCell>
                    {t('connections.components.fields.process')}
                  </TableCell>
                  <TableCell>{t('connections.traffic.exit')}</TableCell>
                  <TableCell align="right">
                    {t('shared.labels.uploaded')}
                  </TableCell>
                  <TableCell align="right">
                    {t('shared.labels.downloaded')}
                  </TableCell>
                  <TableCell align="right">
                    {t('connections.traffic.total')}
                  </TableCell>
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
                      {row.app ||
                        t(
                          category === 'inner'
                            ? 'connections.traffic.innerName'
                            : 'connections.traffic.unknownApp',
                        )}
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
                        t('connections.traffic.noRoute')
                      )}
                    </TableCell>
                    <TableCell>
                      {t(`connections.traffic.${row.exit}Exit`)}
                    </TableCell>
                    <TableCell align="right">{bytes(row.upload)}</TableCell>
                    <TableCell align="right">{bytes(row.download)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {bytes(row.upload + row.download)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Typography align="center" color="text.secondary" sx={{ py: 4 }}>
            {sampled
              ? t('connections.traffic.emptyCategory')
              : t('connections.traffic.empty')}
          </Typography>
        )}
        <Typography color="text.secondary" variant="caption">
          {t('connections.traffic.coverage')}
        </Typography>
      </Stack>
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
