import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import { isEqual } from 'lodash-es'
import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'

import { BaseLoading, BasePage } from '@/components/base'
import {
  type AppRoute,
  type AppRouting,
  availableGroups,
  canApplyRouting,
  processOverlaps,
  processTarget,
  readRouting,
  unavailableRoutes,
  writeRouting,
} from '@/components/rule/app-routing'
import { useConnectionData } from '@/hooks/use-connection-data'
import { useProfiles } from '@/hooks/use-profiles'
import { useVerge } from '@/hooks/use-verge'
import {
  useClashConfigData,
  useProxiesData,
} from '@/providers/app-data-context'
import {
  getProfiles,
  getProxyView,
  getRuntimeConfig,
  readProfileFile,
  saveProfileFile,
} from '@/services/cmds'
import { mutate } from '@/services/mutate'
import { showNotice } from '@/services/notice-service'

async function loadRouting(uid: string, rules: string) {
  const [source, runtime, live] = await Promise.all([
    readProfileFile(rules),
    getRuntimeConfig(),
    getProxyView(),
  ])
  const profiles = await getProfiles()
  const owners = profiles.items?.filter((item) => item.option?.rules === rules)
  if (
    !runtime ||
    profiles.current !== uid ||
    owners?.length !== 1 ||
    owners[0].uid !== uid
  ) {
    return
  }
  const groups = availableGroups(
    runtime['proxy-groups']?.map((group) => group.name) ?? [],
    live.groups.map((group) => group.name),
  )
  const conflicts =
    'rules' in runtime && Array.isArray(runtime.rules)
      ? runtime.rules.filter(
          (rule): rule is string =>
            typeof rule === 'string' && rule.includes('PROCESS-'),
        )
      : []
  const lookupOff =
    'find-process-mode' in runtime && runtime['find-process-mode'] === 'off'
  return {
    source,
    groups,
    conflicts,
    lookupOff,
    updated: owners[0].updated,
    policy: readRouting(source, uid),
  }
}

type Snapshot = NonNullable<Awaited<ReturnType<typeof loadRouting>>>

function ProcessPicker({
  apps,
  onAdd,
  disabled,
}: {
  apps: AppRoute[]
  onAdd: (app: AppRoute) => void
  disabled: boolean
}) {
  const { t } = useTranslation()
  const {
    response: { data },
  } = useConnectionData()
  const [input, setInput] = useState('')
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
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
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
            onAdd(target)
            setInput('')
          }
        }}
      >
        {t('rules.appRouting.add')}
      </Button>
    </Stack>
  )
}

function RoutingEditor({
  uid,
  rules,
  name,
  updated,
}: {
  uid: string
  rules: string
  name: string
  updated: number | null
}) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const { clashConfig } = useClashConfigData()
  const { proxyView } = useProxiesData()
  const { verge } = useVerge()
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [draft, setDraft] = useState<AppRouting>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const liveGroups = JSON.stringify(
    proxyView?.groups.map((group) => group.name),
  )

  const acceptProcess = useEffectEvent((policy: AppRouting) => {
    const request = location.state as {
      routingProcess?: unknown
      routingProfile?: unknown
    } | null
    if (typeof request?.routingProcess !== 'string') return policy
    void navigate(location.pathname, { replace: true, state: null })
    const process = processTarget(request.routingProcess)
    if (request.routingProfile !== uid || process?.type !== 'PROCESS-NAME') {
      showNotice.warning('rules.appRouting.stale')
      return policy
    }
    if (policy.apps.some((app) => processOverlaps(app, process))) {
      showNotice.info('rules.appRouting.duplicate')
      return policy
    }
    showNotice.info('connections.ruleDialog.processNameHint')
    return { ...policy, apps: [process, ...policy.apps] }
  })

  useEffect(() => {
    let active = true
    loadRouting(uid, rules)
      .then((result) => {
        if (!active) return
        if (!result) {
          setError(t('rules.appRouting.stale'))
          return
        }
        setSnapshot((previous) =>
          previous && previous.source !== result.source ? previous : result,
        )
        const policy = acceptProcess(result.policy)
        setDraft((previous) => previous ?? policy)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      active = false
    }
  }, [uid, rules, attempt, t, liveGroups, updated])

  const reload = () => {
    setSnapshot(undefined)
    setDraft(undefined)
    setError('')
    setAttempt((value) => value + 1)
  }

  const save = useLockFn(async () => {
    if (!snapshot || !draft || !canApplyRouting(draft, snapshot.groups)) return
    setSaving(true)
    setError('')
    try {
      const result = await mutate(
        async () => {
          const latest = await loadRouting(uid, rules)
          if (!isEqual(latest, snapshot))
            throw new Error(t('rules.appRouting.stale'))
          return saveProfileFile(rules, writeRouting(snapshot.source, draft), {
            profile: uid,
            source: snapshot.source,
          })
        },
        { id: 'save-profile-file:' + rules, errorNotice: false },
      )
      if (result.ok && result.value) {
        showNotice.success('connections.ruleDialog.saved')
        reload()
      } else {
        setError(t('connections.ruleDialog.applyFailed'))
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('connections.ruleDialog.applyFailed'),
      )
    } finally {
      setConfirming(false)
      setSaving(false)
    }
  })

  if (!snapshot || !draft) {
    return error ? (
      <Alert
        severity="error"
        action={<Button onClick={reload}>{t('shared.actions.retry')}</Button>}
      >
        {error}
      </Alert>
    ) : (
      <BaseLoading />
    )
  }
  const { apps, mode } = draft
  const { groups, conflicts } = snapshot
  const active = mode !== 'off'
  const incompatible = snapshot.lookupOff || verge?.tailscale?.enabled
  const conflict = active && incompatible
  const unavailable = unavailableRoutes(snapshot.policy, groups)
  const dirty = active
    ? !isEqual(draft, snapshot.policy)
    : snapshot.policy.mode !== 'off'
  const invalid = !canApplyRouting(draft, groups)
  const setApps = (apps: AppRoute[]) => setDraft({ ...draft, apps })
  const modes = {
    off: t('rules.appRouting.off'),
    only: t('rules.appRouting.only'),
    direct: t('rules.appRouting.direct'),
  }
  const description =
    mode === 'off'
      ? t('rules.appRouting.offHint')
      : mode === 'only'
        ? t('rules.appRouting.onlyHint')
        : t('rules.appRouting.directHint')

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ alignItems: 'center' }} spacing={1}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle1" noWrap title={name}>
            {name}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('rules.appRouting.groups', { count: groups.length })}
          </Typography>
        </Box>
        <Button disabled={saving} onClick={reload}>
          {t(dirty ? 'rules.appRouting.discard' : 'shared.actions.refresh')}
        </Button>
      </Stack>
      <TextField
        size="small"
        select
        label={t('rules.appRouting.mode')}
        value={mode}
        disabled={saving}
        helperText={description}
        onChange={(event) =>
          setDraft({ ...draft, mode: event.target.value as AppRouting['mode'] })
        }
      >
        {Object.entries(modes).map(([value, label]) => (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        ))}
      </TextField>
      {clashConfig?.mode !== 'rule' && (
        <Alert severity="warning">
          {t('connections.ruleDialog.ruleModeHint')}
        </Alert>
      )}
      {incompatible && (active || snapshot.policy.mode !== 'off') && (
        <Alert severity="error">{t('rules.appRouting.conflict')}</Alert>
      )}
      {!incompatible && unavailable.length > 0 && (
        <Alert severity="error" sx={{ overflowWrap: 'anywhere' }}>
          {t('rules.appRouting.unavailable')}
          {unavailable.map((app) => (
            <Typography key={app.value} variant="body2">
              {app.value} → {app.group}
            </Typography>
          ))}
        </Alert>
      )}
      {active && (
        <>
          <ProcessPicker
            apps={apps}
            disabled={saving}
            onAdd={(app) => setApps([...apps, app])}
          />
          {apps.map((app, index) => {
            const selected = proxyView?.groups.find(
              (group) => group.name === app.group,
            )?.now
            const missing = app.group !== null && !groups.includes(app.group)
            const invalidException =
              app.group === null && /[()]/u.test(app.value)
            return (
              <Stack
                key={app.value}
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center' }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    {app.value}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {app.type}
                  </Typography>
                </Box>
                {mode === 'direct' ? (
                  <Typography>DIRECT</Typography>
                ) : (
                  <TextField
                    select
                    size="small"
                    sx={{ width: '42%' }}
                    label={t('rules.modals.editor.form.labels.proxyPolicy')}
                    value={
                      app.group === null ? 'inherit' : 'group:' + app.group
                    }
                    error={missing || invalidException}
                    helperText={
                      missing
                        ? t('connections.ruleDialog.policyUnavailable')
                        : invalidException
                          ? t('connections.ruleDialog.unsupportedValue')
                          : selected
                            ? t('rules.appRouting.selected', { name: selected })
                            : undefined
                    }
                    disabled={saving}
                    onChange={(event) => {
                      const value = event.target.value
                      setApps(
                        apps.map((item, i) =>
                          i === index
                            ? {
                                ...item,
                                group:
                                  value === 'inherit' ? null : value.slice(6),
                              }
                            : item,
                        ),
                      )
                    }}
                  >
                    {missing && (
                      <MenuItem value={'group:' + app.group} disabled>
                        {app.group || t('rules.appRouting.choose')}
                      </MenuItem>
                    )}
                    <MenuItem value="inherit">
                      {t('rules.appRouting.inherit')}
                    </MenuItem>
                    {groups.map((group) => (
                      <MenuItem key={group} value={'group:' + group}>
                        {group}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                <IconButton
                  disabled={saving}
                  aria-label={t('shared.actions.delete') + ' ' + app.value}
                  onClick={() => setApps(apps.filter((_, i) => index !== i))}
                >
                  <DeleteOutlined />
                </IconButton>
              </Stack>
            )
          })}
          {apps.length === 0 && (
            <Alert severity="info">{t('rules.appRouting.empty')}</Alert>
          )}
        </>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="contained"
          disabled={saving || !dirty || invalid || Boolean(conflict)}
          onClick={() => setConfirming(true)}
        >
          {t('rules.appRouting.preview')}
        </Button>
      </Box>
      <Dialog
        open={confirming}
        fullWidth
        maxWidth="sm"
        onClose={saving ? undefined : () => setConfirming(false)}
      >
        <DialogTitle>{modes[mode]}</DialogTitle>
        <DialogContent>
          <Stack spacing={1}>
            <Typography variant="subtitle2">{name}</Typography>
            <Typography variant="body2">{description}</Typography>
            {active &&
              apps.map((app) => (
                <Typography
                  key={app.value}
                  variant="body2"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {app.value} →{' '}
                  {mode === 'direct'
                    ? 'DIRECT'
                    : (app.group ?? t('rules.appRouting.inherit'))}
                </Typography>
              ))}
            {active && (
              <Alert severity="warning">
                {t('rules.appRouting.priority')}
                {conflicts.length > 0 && (
                  <details>
                    <summary>
                      {t('rules.appRouting.existing', {
                        count: conflicts.length,
                      })}
                    </summary>
                    {Array.from(new Set(conflicts)).map((rule) => (
                      <Typography
                        variant="caption"
                        component="div"
                        key={rule}
                        sx={{ overflowWrap: 'anywhere' }}
                      >
                        {rule}
                      </Typography>
                    ))}
                  </details>
                )}
              </Alert>
            )}
            <Typography variant="caption">
              {t('connections.ruleDialog.newConnections')}
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={saving} onClick={() => setConfirming(false)}>
            {t('shared.actions.cancel')}
          </Button>
          <Button variant="contained" loading={saving} onClick={save}>
            {t('connections.ruleDialog.saveAndApply')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}

export default function AppRoutingPage() {
  const { t } = useTranslation()
  const { current, isLoading } = useProfiles()
  const uid = current?.uid
  const rules = current?.option?.rules
  return (
    <BasePage
      title={t('layout.components.navigation.tabs.appRouting')}
      contentStyle={{ overflow: 'auto', padding: '16px' }}
    >
      {uid && rules ? (
        <RoutingEditor
          key={uid + ':' + rules}
          uid={uid}
          rules={rules}
          name={current.name || uid}
          updated={current.updated}
        />
      ) : isLoading ? (
        <BaseLoading />
      ) : (
        <Alert severity="info">{t('connections.ruleDialog.noProfile')}</Alert>
      )}
    </BasePage>
  )
}
