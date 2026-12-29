import {
  Alert,
  Autocomplete,
  Button,
  createFilterOptions,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { useLayoutEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useProfiles } from '@/hooks/use-profiles'
import { useProxiesData } from '@/providers/app-data-context'

import {
  comparisonNodes,
  getSiteURL,
  MAX_NODES,
  runComparison,
  SAMPLE_COUNT,
  summarizeSamples,
  type ComparisonNode,
} from './site-comparison-model'

type ComparisonProps = {
  initialHost?: string
  onClose: () => void
}

const filterOptions = createFilterOptions<ComparisonNode>({ limit: 100 })
const nodeLabel = (node: ComparisonNode) =>
  node.provider ? node.name + ' · ' + node.provider : node.name

export function SiteComparison(props: ComparisonProps) {
  const { current, error, isLoading } = useProfiles()
  const { proxyView, isProxyViewPending, isProxyViewError } = useProxiesData()
  const available = current?.uid && !error && !isProxyViewError
  const nodes = useMemo(
    () => (available && proxyView ? comparisonNodes(proxyView) : []),
    [available, proxyView],
  )
  const revision = useMemo(
    () =>
      JSON.stringify([
        current?.uid,
        current?.updated,
        nodes.map((node) => node.key),
      ]),
    [current?.uid, current?.updated, nodes],
  )
  return (
    <ComparisonDialog
      key={revision}
      {...props}
      nodes={nodes}
      pending={isProxyViewPending || (!current && isLoading)}
    />
  )
}

function ComparisonDialog({
  initialHost,
  onClose,
  nodes,
  pending,
}: ComparisonProps & { nodes: ComparisonNode[]; pending: boolean }) {
  const { t } = useTranslation()
  const [host, setHost] = useState(() =>
    initialHost && getSiteURL(initialHost) ? initialHost : '',
  )
  const [selected, setSelected] = useState<ComparisonNode[]>([])
  const [samples, setSamples] = useState<(number | null)[][]>([])
  const [run, setRun] = useState<AbortController>()
  useLayoutEffect(() => () => run?.abort(), [run])

  const valid = !!getSiteURL(host)
  const invalid = !!host && !valid
  const start = async () => {
    const controller = new AbortController()
    setSamples([])
    setRun(controller)
    await runComparison(selected, host, controller.signal, setSamples)
    if (!controller.signal.aborted) setRun(undefined)
  }
  const stop = () => {
    run?.abort()
    setRun(undefined)
  }
  const close = () => {
    stop()
    onClose()
  }
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={close}>
      <DialogTitle>{t('proxies.siteComparison.title')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label={t('proxies.siteComparison.host')}
            placeholder="example.com"
            value={host}
            autoComplete="off"
            slotProps={{ htmlInput: { spellCheck: false } }}
            disabled={!!run}
            onChange={(event) => {
              setHost(event.target.value)
              setSamples([])
            }}
            error={invalid}
            helperText={invalid && t('proxies.siteComparison.invalid')}
          />
          <Autocomplete
            multiple
            disableCloseOnSelect
            filterSelectedOptions
            filterOptions={filterOptions}
            disabled={!!run || nodes.length < 2}
            options={nodes}
            value={selected}
            getOptionLabel={nodeLabel}
            getOptionKey={(node) => node.key}
            isOptionEqualToValue={(a, b) => a.key === b.key}
            getOptionDisabled={() => selected.length >= MAX_NODES}
            onChange={(_, value) => {
              setSelected(value)
              setSamples([])
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label={t('proxies.siteComparison.selection', {
                  max: MAX_NODES,
                })}
              />
            )}
          />
          {pending ? (
            <LinearProgress />
          ) : nodes.length < 2 ? (
            <Alert severity="info">{t('proxies.siteComparison.missing')}</Alert>
          ) : (
            <Alert severity="warning">
              {t('proxies.siteComparison.warning')}
            </Alert>
          )}
          <Typography variant="body2" color="text.secondary">
            {t('proxies.siteComparison.detail', { samples: SAMPLE_COUNT })}
          </Typography>
          {run && (
            <LinearProgress
              aria-label={t('proxies.siteComparison.title')}
              variant="determinate"
              value={
                (samples.flat().length * 100) / (selected.length * SAMPLE_COUNT)
              }
            />
          )}
          {samples.length > 0 && (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>{t('proxies.siteComparison.node')}</TableCell>
                    <TableCell align="right">
                      {t('proxies.siteComparison.responses')}
                    </TableCell>
                    <TableCell align="right">
                      {t('proxies.siteComparison.median')}
                    </TableCell>
                    <TableCell align="right">
                      {t('proxies.siteComparison.failures')}
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {selected.map((node, index) => {
                    const row = samples[index]
                    const { responses, median, failures } =
                      summarizeSamples(row)
                    return (
                      <TableRow key={node.key}>
                        <TableCell sx={{ overflowWrap: 'anywhere' }}>
                          {nodeLabel(node)}
                        </TableCell>
                        <TableCell align="right">
                          {row.length ? responses + '/' + row.length : '—'}
                        </TableCell>
                        <TableCell align="right">
                          {median === null ? '—' : median + ' ms'}
                        </TableCell>
                        <TableCell align="right">
                          {row.length ? failures : '—'}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{t('shared.actions.close')}</Button>
        {run ? (
          <Button variant="outlined" onClick={stop}>
            {t('proxies.siteComparison.stop')}
          </Button>
        ) : (
          <Button
            variant="contained"
            disabled={!valid || selected.length < 2 || pending}
            onClick={start}
          >
            {t('proxies.siteComparison.start')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
