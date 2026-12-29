import FolderOpenOutlined from '@mui/icons-material/FolderOpenOutlined'
import ViewListOutlined from '@mui/icons-material/ViewListOutlined'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { open } from '@tauri-apps/plugin-dialog'
import { useLockFn } from 'ahooks'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useConnectionData } from '@/hooks/use-connection-data'
import { getRunningExecutables } from '@/services/cmds'
import { showNotice } from '@/services/notice-service'
import getSystem from '@/utils/get-system'

import { type AppRoute, processOverlaps, processTarget } from './app-routing'
import { processOptions } from './process-options'

interface PickerProps {
  apps: AppRoute[]
  onAdd: (apps: AppRoute[]) => void
}

function ProcessList({
  apps,
  recent,
  onAdd,
  onClose,
}: PickerProps & { recent: string[]; onClose: () => void }) {
  const { t } = useTranslation()
  const [running, setRunning] = useState<string[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [byName, setByName] = useState(false)
  const [selected, setSelected] = useState<AppRoute[]>([])

  useEffect(() => {
    let active = true
    getRunningExecutables().then(
      (paths) => {
        if (active) setRunning(paths)
      },
      () => {
        if (!active) return
        setFailed(true)
        setRunning([])
      },
    )
    return () => {
      active = false
    }
  }, [attempt])

  const options = processOptions(running ?? [], recent, query, byName)
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={onClose}>
      <DialogTitle>{t('rules.appRouting.pick')}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1}>
            <TextField
              autoFocus
              fullWidth
              size="small"
              type="search"
              label={t('rules.appRouting.search')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Button
              loading={!running}
              onClick={() => {
                setFailed(false)
                setRunning(undefined)
                setAttempt((prev) => prev + 1)
              }}
            >
              {t('shared.actions.refresh')}
            </Button>
          </Stack>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={byName}
            aria-label={t('connections.ruleDialog.matchBy')}
            onChange={(_, value: boolean | null) => {
              if (value === null) return
              setByName(value)
              setSelected([])
            }}
          >
            <ToggleButton value={false}>
              {t('connections.ruleDialog.fullPath')}
            </ToggleButton>
            <ToggleButton value={true}>
              {t('rules.appRouting.byName')}
            </ToggleButton>
          </ToggleButtonGroup>
          <Typography variant="caption" color="text.secondary">
            {t(
              byName
                ? 'connections.ruleDialog.processNameHint'
                : 'connections.ruleDialog.processPathHint',
            )}
          </Typography>
          {failed && (
            <Alert severity="warning">
              {t('rules.appRouting.unavailableProcesses')}
            </Alert>
          )}
          <List dense disablePadding sx={{ height: '40vh', overflowY: 'auto' }}>
            {running && !options.length && (
              <Typography variant="body2">
                {t('rules.appRouting.noMatches')}
              </Typography>
            )}
            {options.map(({ name, target, running, recent }) => {
              const covered = apps.some((app) => processOverlaps(app, target))
              const checked = selected.some((app) =>
                processOverlaps(app, target),
              )
              return (
                <ListItemButton
                  key={target.value}
                  role="checkbox"
                  aria-checked={covered || checked}
                  selected={checked}
                  disabled={covered}
                  onClick={() =>
                    setSelected(
                      checked
                        ? selected.filter(
                            (app) => !processOverlaps(app, target),
                          )
                        : [...selected, target],
                    )
                  }
                >
                  <Checkbox
                    tabIndex={-1}
                    disableRipple
                    checked={covered || checked}
                  />
                  <ListItemText
                    sx={{ overflowWrap: 'anywhere' }}
                    primary={name}
                    secondary={byName ? undefined : target.value}
                  />
                  <Stack sx={{ flexShrink: 0, ml: 1, alignItems: 'flex-end' }}>
                    {recent && (
                      <Typography variant="caption" color="primary">
                        {t('rules.appRouting.recent')}
                      </Typography>
                    )}
                    {running && (
                      <Typography variant="caption" color="text.secondary">
                        {t('rules.appRouting.running')}
                      </Typography>
                    )}
                  </Stack>
                </ListItemButton>
              )
            })}
          </List>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('shared.actions.cancel')}</Button>
        <Button
          variant="contained"
          disabled={!selected.length}
          onClick={() => {
            onAdd(selected)
            onClose()
          }}
        >
          {t('rules.appRouting.add')} ({selected.length})
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export function ProcessPicker({
  apps,
  onAdd,
  disabled,
}: PickerProps & { disabled: boolean }) {
  const { t } = useTranslation()
  const {
    response: { data },
  } = useConnectionData()
  const [input, setInput] = useState('')
  const [recent, setRecent] = useState<string[]>()
  const processes = new Set<string>()
  for (const { metadata } of [
    ...data.activeConnections,
    ...data.closedConnections,
  ]) {
    const value = metadata.processPath || metadata.process
    if (value) processes.add(value)
  }
  const target = processTarget(input.trim())
  const duplicate = target && apps.some((app) => processOverlaps(app, target))
  const browse = useLockFn(async () => {
    try {
      const file = await open({
        multiple: false,
        filters:
          getSystem() === 'windows'
            ? [{ name: 'EXE', extensions: ['exe'] }]
            : undefined,
      })
      if (!file) return
      const entry = processTarget(file)
      if (!entry || apps.some((app) => processOverlaps(app, entry))) {
        setInput(file)
        return
      }
      onAdd([entry])
      setInput('')
    } catch (error) {
      showNotice.error(error)
    }
  })
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 1,
        alignItems: 'flex-start',
      }}
    >
      <Button
        variant="contained"
        startIcon={<ViewListOutlined />}
        disabled={disabled}
        onClick={() => setRecent([...processes])}
      >
        {t('rules.appRouting.pick')}
      </Button>
      <Button
        variant="outlined"
        startIcon={<FolderOpenOutlined />}
        disabled={disabled}
        onClick={browse}
      >
        {t('rules.appRouting.file')}
      </Button>
      <Stack
        direction="row"
        spacing={1}
        sx={{ flex: '1 1 280px', alignItems: 'flex-start' }}
      >
        <Autocomplete
          freeSolo
          fullWidth
          size="small"
          disabled={disabled}
          options={Array.from(processes)}
          inputValue={input}
          onInputChange={(_, value) => setInput(value)}
          renderInput={(params) => (
            <TextField
              {...params}
              label={t('rules.appRouting.process')}
              helperText={
                duplicate
                  ? t('rules.appRouting.duplicate')
                  : target?.type === 'PROCESS-NAME'
                    ? t('connections.ruleDialog.processNameHint')
                    : input && !target
                      ? t('connections.ruleDialog.unsupportedValue')
                      : t('rules.appRouting.processHint')
              }
              error={duplicate || Boolean(input && !target)}
            />
          )}
        />
        <Button
          variant="outlined"
          disabled={disabled || !target || duplicate}
          onClick={() => {
            if (target) {
              onAdd([target])
              setInput('')
            }
          }}
        >
          {t('rules.appRouting.add')}
        </Button>
      </Stack>
      {recent && (
        <ProcessList
          apps={apps}
          recent={recent}
          onAdd={onAdd}
          onClose={() => setRecent(undefined)}
        />
      )}
    </Box>
  )
}
