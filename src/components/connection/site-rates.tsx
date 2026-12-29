import CompareArrowsOutlined from '@mui/icons-material/CompareArrowsOutlined'
import {
  Box,
  Button,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { SiteRate } from '@/store/site-rates'
import parseTraffic from '@/utils/parse-traffic'

import { getSiteURL } from './site-comparison-model'

const bytes = (value: number) => parseTraffic(value).join(' ')

export function SiteRatesTable({
  onCompare,
  rates,
  recording,
  interrupted,
}: {
  onCompare: (host: string) => void
  rates: SiteRate[]
  recording: boolean
  interrupted: boolean
}) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState('')
  const columns = [
    ['domain', t('connections.traffic.site'), 'left'],
    ['process', t('connections.components.fields.process'), 'left'],
    ['outlet', t('connections.traffic.exit'), 'left'],
    ['download', t('connections.components.fields.dlSpeed'), 'right'],
    ['upload', t('connections.components.fields.ulSpeed'), 'right'],
    ['bytes', t('connections.traffic.rateBytes'), 'right'],
  ] as const
  const [order, setOrder] = useState<{
    field: (typeof columns)[number][0]
    ascending: boolean
  }>({ field: 'download', ascending: false })
  const query = filter.trim().toLowerCase()
  const direction = order.ascending ? 'asc' : 'desc'
  const rows = rates
    .map((row) => ({
      ...row,
      domain: row.host || t('connections.traffic.noDomain'),
      process: row.app || t('connections.traffic.unknownApp'),
      outlet: row.node || t(`connections.traffic.${row.exit}Exit`),
    }))
    .filter(
      (row) =>
        !query ||
        [row.domain, row.process, row.outlet].some((value) =>
          value.toLowerCase().includes(query),
        ),
    )
    .sort((a, b) => {
      const left = a[order.field]
      const right = b[order.field]
      const difference =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right))
      return (order.ascending ? difference : -difference) || b.bytes - a.bytes
    })
  return (
    <Stack spacing={1.5}>
      <Box
        sx={{
          display: 'flex',
          gap: 1.5,
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <Typography variant="body2" sx={{ flex: '1 1 280px' }}>
          {t('connections.traffic.rateHint')}
        </Typography>
        <TextField
          size="small"
          type="search"
          sx={{ flex: '0 1 260px' }}
          label={t('connections.traffic.rateSearch')}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      </Box>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label={t('connections.traffic.liveRates')}>
          <TableHead>
            <TableRow>
              {columns.map(([field, label, align]) => (
                <TableCell
                  key={field}
                  align={align}
                  sortDirection={order.field === field ? direction : false}
                  sx={{ whiteSpace: 'nowrap' }}
                >
                  <TableSortLabel
                    active={order.field === field}
                    direction={order.field === field ? direction : 'asc'}
                    onClick={() =>
                      setOrder({
                        field,
                        ascending:
                          order.field === field
                            ? !order.ascending
                            : align === 'left',
                      })
                    }
                  >
                    {label}
                  </TableSortLabel>
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={JSON.stringify([row.host, row.app, row.exit, row.node])}
                sx={{ overflowWrap: 'anywhere' }}
              >
                <TableCell component="th" scope="row">
                  {getSiteURL(row.host) ? (
                    <Button
                      size="small"
                      sx={{ p: 0, textTransform: 'none', textAlign: 'left' }}
                      endIcon={<CompareArrowsOutlined />}
                      title={t('proxies.siteComparison.title')}
                      aria-label={
                        t('proxies.siteComparison.title') + ' ' + row.host
                      }
                      onClick={() => onCompare(row.host)}
                    >
                      {row.domain}
                    </Button>
                  ) : (
                    row.domain
                  )}
                </TableCell>
                <TableCell>{row.process}</TableCell>
                <TableCell>{row.outlet}</TableCell>
                <TableCell
                  align="right"
                  sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}
                >
                  {bytes(row.download)}/s
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {bytes(row.upload)}/s
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {bytes(row.bytes)}
                </TableCell>
              </TableRow>
            ))}
            {!rows.length && (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  align="center"
                  sx={{ py: 4, color: 'text.secondary' }}
                >
                  {!recording
                    ? t('connections.traffic.paused')
                    : interrupted
                      ? t('connections.traffic.waiting')
                      : query
                        ? t('connections.traffic.rateFiltered')
                        : t('connections.traffic.rateEmpty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <Typography color="text.secondary" variant="caption">
        {t('connections.traffic.ratePrivacy')}{' '}
        {t('connections.traffic.coverage')}
      </Typography>
    </Stack>
  )
}
