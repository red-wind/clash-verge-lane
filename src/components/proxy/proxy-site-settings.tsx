import PublicRounded from '@mui/icons-material/PublicRounded'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { normalizeSite } from './site-probe'
import { useProxySite } from './use-proxy-site'

export function ProxySiteSettings() {
  const { t } = useTranslation()
  const { current, available, enabled, host, save } = useProxySite()
  const [draft, setDraft] = useState<{
    uid: string
    enabled: boolean
    host: string
  }>()
  if (draft && (draft.uid !== current?.uid || !available)) setDraft(undefined)
  const close = () => setDraft(undefined)
  const title = t('proxies.site.title')
  const target = draft?.enabled ? normalizeSite(draft.host) : host
  return (
    <>
      <Button
        size="small"
        disabled={!available}
        title={enabled ? host + '\n' + t('proxies.site.warning') : title}
        startIcon={<PublicRounded />}
        onClick={() => {
          if (current?.uid) setDraft({ uid: current.uid, enabled, host })
        }}
        sx={{ textTransform: 'none', minWidth: 0 }}
      >
        <Box
          component="span"
          sx={{
            maxWidth: 136,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {enabled ? host : title}
        </Box>
      </Button>
      {draft && available && draft.uid === current?.uid && (
        <Dialog open onClose={close} fullWidth maxWidth="xs">
          <DialogTitle>{title}</DialogTitle>
          <DialogContent>
            <Stack spacing={2}>
              <FormControlLabel
                label={t('proxies.site.enable')}
                control={
                  <Switch
                    checked={draft.enabled}
                    onChange={(_, checked) =>
                      setDraft({ ...draft, enabled: checked })
                    }
                  />
                }
              />
              {draft.enabled && (
                <>
                  <TextField
                    size="small"
                    label={t('proxies.site.host')}
                    autoComplete="off"
                    placeholder="x.com"
                    value={draft.host}
                    error={!target}
                    helperText={!target && t('proxies.site.invalid')}
                    slotProps={{ htmlInput: { spellCheck: false } }}
                    onChange={(e) =>
                      setDraft({ ...draft, host: e.target.value })
                    }
                  />
                  <Typography variant="body2" color="text.secondary">
                    {t('proxies.site.hint')}
                  </Typography>
                  <Alert severity="warning">{t('proxies.site.warning')}</Alert>
                </>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={close}>{t('shared.actions.cancel')}</Button>
            <Button
              variant="contained"
              disabled={!target}
              onClick={() => {
                if (target) save(target, draft.enabled)
                close()
              }}
            >
              {t('shared.actions.save')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  )
}
