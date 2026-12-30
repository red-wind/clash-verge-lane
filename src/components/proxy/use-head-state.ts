import { useCallback, useEffect, useMemo, useState } from 'react'

import { useLocalStorage } from '@/hooks/use-local-storage'
import { useProfiles } from '@/hooks/use-profiles'
import { isRecord } from '@/utils/values'

import { DEFAULT_STATE, type HeadState, parseHeadState } from './head-state'

export { DEFAULT_STATE, type HeadState, nextSortType } from './head-state'

type ProfileHeadState = Partial<Record<string, HeadState>>
type HeadStateStorage = Record<string, unknown>

const HEAD_STATE_KEY = 'proxy-head-state'
const EMPTY_STORAGE: HeadStateStorage = {}
const EMPTY_PROFILE: Record<string, unknown> = {}

const parseStorage = (raw: string): HeadStateStorage => {
  const value: unknown = JSON.parse(raw)
  return isRecord(value) ? value : EMPTY_STORAGE
}

export function useHeadStateNew() {
  const { profiles } = useProfiles()
  const current = profiles?.current || ''

  const [storage, setStorage] = useLocalStorage(
    HEAD_STATE_KEY,
    EMPTY_STORAGE,
    parseStorage,
  )
  const stored = storage[current]
  const saved = isRecord(stored) ? stored : EMPTY_PROFILE
  // The active profile owns its live state even if persistence fails.
  const [state, setState] = useState(() => ({
    profile: { id: current, initialGroups: saved },
    groups: saved,
  }))
  const { profile, groups } = state
  if (profile.id !== current) {
    setState({ profile: { id: current, initialGroups: saved }, groups: saved })
  }

  useEffect(() => {
    if (groups === profile.initialGroups) return
    const timer = setTimeout(() => {
      setStorage((previous) => ({ ...previous, [profile.id]: groups }))
    })

    return () => clearTimeout(timer)
  }, [groups, profile, setStorage])

  const setHeadState = useCallback(
    (groupName: string, patch: Partial<HeadState>) => {
      setState((previous) => {
        if (previous.profile !== profile) return previous
        const raw = previous.groups[groupName]
        const group = isRecord(raw) ? raw : DEFAULT_STATE
        return {
          profile,
          groups: { ...previous.groups, [groupName]: { ...group, ...patch } },
        }
      })
    },
    [profile],
  )

  const headStates = useMemo<ProfileHeadState>(() => {
    const states: ProfileHeadState = Object.create(null)
    for (const [name, raw] of Object.entries(groups)) {
      states[name] = parseHeadState(raw)
    }
    return states
  }, [groups])
  return [headStates, setHeadState] as const
}
