import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useClashConfigData } from '@/providers/app-data-context'
import {
  getProfiles,
  getProxyView,
  readProfileFile,
  saveProfileFile,
} from '@/services/cmds'
import { mutate } from '@/services/mutate'
import { showNotice } from '@/services/notice-service'

import { parseRuleExtension } from './connection-rule'
import {
  collectProcesses,
  planProcessRules,
  validRuleField,
  type ProcessTarget,
} from './process-rules'

type Snapshot = {
  profile: string
  name: string
  rules: string
  source: string
  groups: string[]
}

async function readSnapshot() {
  const profiles = await getProfiles()
  const current = profiles.items?.find((item) => item.uid === profiles.current)
  if (!current?.uid || !current.option?.rules) return
  const rules = current.option.rules
  if (
    profiles.items?.filter((item) => item.option?.rules === rules).length !== 1
  )
    return
  const [source, view] = await Promise.all([
    readProfileFile(rules),
    getProxyView(),
  ])
  parseRuleExtension(source)
  const latest = await getProfiles()
  if (
    latest.current !== current.uid ||
    latest.items?.find((item) => item.uid === latest.current)?.option?.rules !==
      rules
  )
    return
  const groups = view.groups
    .map((group) => group.name)
    .filter(
      (name) =>
        validRuleField(name) &&
        !['DIRECT', 'REJECT', 'REJECT-DROP', 'GLOBAL', 'PASS'].includes(name),
    )
  return {
    profile: current.uid,
    name: current.name || current.uid,
    rules,
    source,
    groups,
  }
}

export function ProcessRuleDialog({
  items,
  onClose,
}: {
  items: IConnectionsItem[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { clashConfig } = useClashConfigData()
  const [{ targets, unavailable }] = useState(() =>
    collectProcesses(items.map((item) => item.metadata)),
  )
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [selected, setSelected] = useState<ProcessTarget[]>([])
  const [policy, setPolicy] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    readSnapshot()
      .then((data) => {
        if (cancelled) return
        if (data) setSnapshot(data)
        else setError(t('connections.ruleDialog.noProfile'))
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(String(err))
      })
    return () => {
      cancelled = true
    }
  }, [t])

  const plan = useMemo(
    () =>
      snapshot && selected.length && policy
        ? planProcessRules(snapshot.source, selected, policy)
        : undefined,
    [snapshot, selected, policy],
  )

  const save = useLockFn(async () => {
    if (!snapshot || !plan?.changes.length || plan.ambiguous || !policy) return
    setSaving(true)
    setError('')
    try {
      const result = await mutate(
        async () => {
          const latest = await readSnapshot()
          if (
            !latest ||
            latest.profile !== snapshot.profile ||
            latest.rules !== snapshot.rules
          ) {
            throw new Error(t('connections.ruleDialog.profileChanged'))
          }
          if (latest.source !== snapshot.source)
            throw new Error(t('connections.batch.changed'))
          if (policy !== 'DIRECT' && !latest.groups.includes(policy)) {
            throw new Error(t('connections.ruleDialog.policyUnavailable'))
          }
          return saveProfileFile(snapshot.rules, plan.content, {
            profile: snapshot.profile,
            source: snapshot.source,
          })
        },
        { id: 'save-profile-file:' + snapshot.rules, errorNotice: false },
      )
      if (!result.ok || !result.value) {
        setError(t('connections.ruleDialog.applyFailed'))
        return
      }
      showNotice.success('connections.ruleDialog.saved')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  })
  const replacements = plan?.changes.filter((change) => change.previous) ?? []
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={saving ? undefined : onClose}>
      <DialogTitle>{t('connections.batch.title')}</DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 1, display: 'grid', gap: 2 }}>
          {snapshot && (
            <Typography variant="body2">
              {t('connections.batch.profile', { name: snapshot.name })}
            </Typography>
          )}
          {unavailable > 0 && (
            <Alert severity="info">
              {t('connections.batch.unavailable', { total: unavailable })}
            </Alert>
          )}
          <Autocomplete
            multiple
            disableCloseOnSelect
            disabled={saving || !snapshot}
            options={targets}
            value={selected}
            onChange={(_, value) => setSelected(value)}
            getOptionLabel={(option) => option.value}
            getOptionKey={(option) => option.type + ',' + option.value}
            renderInput={(params) => (
              <TextField {...params} label={t('connections.batch.processes')} />
            )}
          />
          {selected.some((target) => target.type === 'PROCESS-NAME') && (
            <Alert severity="warning">
              {t('connections.ruleDialog.processNameHint')}
            </Alert>
          )}
          <Autocomplete
            disabled={saving || !snapshot}
            options={['DIRECT', ...(snapshot?.groups ?? [])]}
            value={policy}
            onChange={(_, value) => setPolicy(value)}
            renderInput={(params) => (
              <TextField
                {...params}
                label={t('rules.modals.editor.form.labels.proxyPolicy')}
              />
            )}
          />
          {clashConfig && clashConfig.mode !== 'rule' && (
            <Alert severity="info">
              {t('connections.ruleDialog.ruleModeHint')}
            </Alert>
          )}
          {plan &&
            (plan.ambiguous ? (
              <Alert severity="warning">
                {t('connections.batch.ambiguous')}
              </Alert>
            ) : (
              <>
                <Typography variant="body2">
                  {t('connections.batch.summary', {
                    added: plan.changes.length - replacements.length,
                    replaced: replacements.length,
                    skipped: selected.length - plan.changes.length,
                  })}
                </Typography>
                {plan.changes.length > 0 && (
                  <>
                    <Box
                      sx={{
                        maxHeight: 160,
                        overflow: 'auto',
                        overflowWrap: 'anywhere',
                        userSelect: 'text',
                      }}
                    >
                      {plan.changes.map(({ condition, previous }) => (
                        <Typography key={condition} variant="body2">
                          {condition} · {previous ? previous + ' → ' : '+ '}
                          {policy}
                        </Typography>
                      ))}
                    </Box>
                    <Alert severity="warning">
                      {t('connections.batch.review')}
                    </Alert>
                    <details>
                      <summary>{t('connections.batch.preview')}</summary>
                      <Box
                        component="pre"
                        sx={{
                          maxHeight: 200,
                          overflow: 'auto',
                          userSelect: 'text',
                        }}
                      >
                        {plan.content}
                      </Box>
                    </details>
                  </>
                )}
              </>
            ))}
          {error && <Alert severity="error">{error}</Alert>}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={onClose}>
          {t('shared.actions.cancel')}
        </Button>
        <Button
          variant="contained"
          disabled={saving || !plan?.changes.length || plan.ambiguous}
          onClick={save}
        >
          {t('connections.ruleDialog.saveAndApply')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
