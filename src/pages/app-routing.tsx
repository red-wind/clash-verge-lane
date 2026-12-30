import AltRouteOutlined from '@mui/icons-material/AltRouteOutlined'
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import LanguageOutlined from '@mui/icons-material/LanguageOutlined'
import RuleOutlined from '@mui/icons-material/RuleOutlined'
import {
  Alert,
  Box,
  Button,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import { isEqual } from 'lodash-es'
import {
  useEffect,
  useEffectEvent,
  useState,
  useSyncExternalStore,
} from 'react'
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
import { NetworkCoverage } from '@/components/rule/network-coverage'
import { ProcessPicker } from '@/components/rule/process-picker'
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
import { getProfileSwitch, subscribeProfileSwitch } from '@/services/profiles'
import { isRecord, stringEntries, stringValue } from '@/utils/values'
import { nonemptyPolicyNames } from '@/utils/yaml'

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
    nonemptyPolicyNames(runtime['proxy-groups']),
    live.groups.map((group) => group.name),
  )
  const conflicts =
    stringEntries(runtime.rules)?.filter((rule) => rule.includes('PROCESS-')) ??
    []
  const lookupOff =
    stringValue(runtime['find-process-mode'])?.toLowerCase() === 'off'
  return {
    source,
    groups,
    conflicts: {
      count: conflicts.length,
      text: conflicts.join('\n'),
      targets: new Set(
        conflicts.map((rule) => rule.slice(rule.lastIndexOf(',') + 1).trim()),
      ),
    },
    lookupOff,
    updated: owners[0].updated,
    policy: readRouting(source, uid),
  }
}

type Snapshot = NonNullable<Awaited<ReturnType<typeof loadRouting>>>

const pendingEdits = new Map<
  string,
  { rules: string; base: AppRouting; draft: AppRouting }
>()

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
  const [saving, setSaving] = useState(false)
  const liveGroups = JSON.stringify(
    proxyView?.groups.map((group) => group.name),
  )

  const acceptProcess = useEffectEvent((policy: AppRouting) => {
    const request: unknown = location.state
    if (!isRecord(request) || typeof request.routingProcess !== 'string')
      return policy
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
        const pending = pendingEdits.get(uid)
        const restore =
          pending?.rules === rules &&
          (isEqual(pending.base, result.policy) ||
            (pending.base.mode === 'off' && pending.base.apps.length === 0))
        const policy = acceptProcess(restore ? pending.draft : result.policy)
        setDraft((previous) => previous ?? policy)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      active = false
    }
  }, [uid, rules, attempt, t, liveGroups, updated])

  useEffect(() => {
    if (!draft || !snapshot) return
    if (isEqual(draft, snapshot.policy)) pendingEdits.delete(uid)
    else pendingEdits.set(uid, { rules, base: snapshot.policy, draft })
  }, [draft, snapshot, uid, rules])

  const reload = () => {
    if (pendingEdits.get(uid)?.draft === draft) pendingEdits.delete(uid)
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
          if (getProfileSwitch() || !isEqual(latest, snapshot))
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
  const lookupOff =
    snapshot.lookupOff || clashConfig?.findProcessMode.toLowerCase() === 'off'
  const incompatible = lookupOff || verge?.tailscale?.enabled
  const conflict = active && incompatible
  const unavailable = unavailableRoutes(snapshot.policy, groups)
  const dirty = !isEqual(draft, snapshot.policy)
  const invalid = !canApplyRouting(draft, groups)
  const setApps = (apps: AppRoute[]) => setDraft({ ...draft, apps })
  const modes = [
    ['off', t('rules.appRouting.off'), RuleOutlined],
    ['only', t('rules.appRouting.only'), AltRouteOutlined],
    ['direct', t('rules.appRouting.direct'), LanguageOutlined],
  ] as const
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
          <Typography variant="caption" color="text.secondary">
            {t('rules.appRouting.carryOver')}
          </Typography>
        </Box>
        <Button disabled={saving} onClick={reload}>
          {t(dirty ? 'rules.appRouting.discard' : 'shared.actions.refresh')}
        </Button>
      </Stack>
      <Stack spacing={1} role="group" aria-label={t('rules.appRouting.mode')}>
        <Stack direction="row" spacing={1}>
          {modes.map(([value, label, Icon]) => (
            <Button
              key={value}
              fullWidth
              variant={mode === value ? 'contained' : 'outlined'}
              aria-pressed={mode === value}
              disabled={saving}
              startIcon={mode === value ? <CheckCircleOutlined /> : <Icon />}
              sx={{
                minWidth: 0,
                textTransform: 'none',
                overflowWrap: 'anywhere',
              }}
              onClick={() => setDraft({ ...draft, mode: value })}
            >
              {label}
            </Button>
          ))}
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {description}
        </Typography>
        {mode === 'only' && apps.some((app) => app.group) && (
          <Typography variant="body2" color="text.secondary">
            {t('rules.appRouting.priority')}
          </Typography>
        )}
      </Stack>
      {clashConfig?.mode && clashConfig.mode.toLowerCase() !== 'rule' && (
        <Alert severity="warning">{t('rules.appRouting.needRule')}</Alert>
      )}
      {incompatible && (
        <Alert severity="error">
          {t(
            verge?.tailscale?.enabled
              ? 'rules.appRouting.conflict'
              : 'rules.appRouting.noLookup',
          )}
        </Alert>
      )}
      {mode === 'only' && !groups.length && (
        <Alert severity="warning">{t('rules.appRouting.noGroups')}</Alert>
      )}
      {mode === 'only' && !incompatible && unavailable.length > 0 && (
        <Alert severity="error" sx={{ overflowWrap: 'anywhere' }}>
          {t('rules.appRouting.unavailable')}
          {unavailable.map((app) => (
            <Typography key={app.value} variant="body2">
              {app.value} → {app.group}
            </Typography>
          ))}
        </Alert>
      )}
      {(active || apps.length > 0) && (
        <>
          <ProcessPicker
            apps={apps}
            disabled={saving}
            onAdd={(added) => setApps([...apps, ...added])}
          />
          {apps.map((app, index) => {
            const selected = proxyView?.groups.find(
              (group) => group.name === app.group,
            )?.now
            const missing =
              app.group !== null &&
              app.group !== '' &&
              !groups.includes(app.group)
            const followsRules =
              mode === 'only' &&
              !dirty &&
              !conflict &&
              app.group &&
              !conflicts.targets.has(app.group)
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
                    error={active && missing}
                    helperText={
                      missing
                        ? t('connections.ruleDialog.policyUnavailable')
                        : followsRules
                          ? t('rules.appRouting.noOverride')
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
                    {(missing || app.group === '') && (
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
          {active && apps.length === 0 && (
            <Alert severity="info">{t('rules.appRouting.empty')}</Alert>
          )}
        </>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {active && conflicts.count > 0 && (
        <Box
          component="details"
          sx={{ typography: 'body2', overflowWrap: 'anywhere' }}
        >
          <summary>
            {t('rules.appRouting.existing', { count: conflicts.count })}
          </summary>
          <Typography
            component="div"
            variant="caption"
            sx={{ whiteSpace: 'pre-wrap', maxHeight: 240, overflow: 'auto' }}
          >
            {conflicts.text}
          </Typography>
        </Box>
      )}
      <Stack
        direction="row"
        spacing={2}
        sx={{ alignItems: 'center', justifyContent: 'flex-end' }}
      >
        <Typography variant="caption" color="text.secondary">
          {t('connections.ruleDialog.newConnections')}
        </Typography>
        <Button
          variant="contained"
          loading={saving}
          disabled={!dirty || invalid || Boolean(conflict)}
          onClick={save}
        >
          {t('connections.ruleDialog.saveAndApply')}
        </Button>
      </Stack>
    </Stack>
  )
}

export default function AppRoutingPage() {
  const { t } = useTranslation()
  const { current, isLoading, profiles } = useProfiles()
  const switching = useSyncExternalStore(
    subscribeProfileSwitch,
    getProfileSwitch,
  )
  useEffect(() => {
    if (!profiles?.items) return
    for (const key of pendingEdits.keys()) {
      if (!profiles.items.some((profile) => profile.uid === key))
        pendingEdits.delete(key)
    }
  }, [profiles])
  const uid = current?.uid
  const rules = current?.option?.rules
  return (
    <BasePage
      title={t('layout.components.navigation.tabs.appRouting')}
      contentStyle={{ overflow: 'auto', padding: '16px' }}
    >
      <Stack spacing={2}>
        <NetworkCoverage />
        {switching ? (
          <BaseLoading />
        ) : uid && rules ? (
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
      </Stack>
    </BasePage>
  )
}
