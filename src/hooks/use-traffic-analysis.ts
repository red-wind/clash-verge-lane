import {
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ConnectionFrame } from 'tauri-plugin-mihomo-api'

import { useProxiesData } from '@/providers/app-data-context'
import { showNotice } from '@/services/notice-service'
import { getProfileSwitch } from '@/services/profiles'
import {
  clearTrafficHistory,
  pruneTrafficHistory,
  readTrafficHistory,
  saveTrafficMinute,
} from '@/services/traffic-history'
import {
  FRAME_TIMEOUT,
  indexExits,
  MINUTE,
  ProxyTrafficAlert,
  summarizeTraffic,
  type TrafficMinute,
  TrafficWindow,
} from '@/store/traffic-analysis'

import { subscribeConnectionFrames } from './use-connection-data'
import { useLocalStorage } from './use-local-storage'
import { useProfiles } from './use-profiles'

const traffic = new TrafficWindow()
const listeners = new Set<() => void>()
let lastFrame = 0
let revision = 0
let historyError = false
let snapshot = { lastFrame, minutes: traffic.minutes, revision, historyError }
let alert = new ProxyTrafficAlert()
let archiveSince = 0
let pending: TrafficMinute | undefined
let savedAt = 0

const notify = () => {
  snapshot = { lastFrame, minutes: traffic.minutes, revision, historyError }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSnapshot = () => snapshot

const reportError = () => {
  if (!historyError) showNotice.error('connections.traffic.historyError')
  historyError = true
  notify()
}

const flush = () => {
  if (!pending) return
  savedAt = pending.last
  void saveTrafficMinute(pending).catch(reportError)
  pending = undefined
}

let recording = true
const getRecording = () => recording
const setRecording = (value: boolean) => {
  recording = value
  notify()
}
const useRecording = () => useSyncExternalStore(subscribe, getRecording)
const useRetention = () => useLocalStorage<number>('traffic-retention-days', 0)
const useThreshold = () => useLocalStorage<number>('traffic-warning-mib', 0)

export const useTrafficRecorder = () => {
  const recording = useRecording()
  const { current } = useProfiles()
  const [days] = useRetention()
  const [threshold] = useThreshold()
  const { proxyView, isProxyViewError } = useProxiesData(recording)
  const exits = useMemo(
    () =>
      indexExits(
        recording && proxyView && !isProxyViewError
          ? Object.values(proxyView.records)
          : [],
      ),
    [recording, proxyView, isProxyViewError],
  )
  const receive = useEffectEvent((frame: ConnectionFrame | null) => {
    if (frame) {
      lastFrame = Date.now()
      const { bucket, proxyBytes } = traffic.observe(
        frame,
        exits,
        lastFrame,
        getProfileSwitch() ? null : (current?.uid ?? undefined),
      )
      if (days && bucket.first >= archiveSince) {
        if (pending && pending !== bucket) flush()
        pending = bucket
        if (lastFrame - savedAt >= 5000) flush()
      }
      if (threshold && alert.observe(lastFrame, proxyBytes, threshold)) {
        showNotice.warning('connections.traffic.warning', { threshold })
      }
    } else {
      lastFrame = 0
      traffic.disconnect()
    }
    notify()
  })

  useEffect(() => {
    if (!days) return
    const prune = () => void pruneTrafficHistory(days).catch(reportError)
    prune()
    const timer = window.setInterval(prune, 60 * MINUTE)
    window.addEventListener('pagehide', flush)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pagehide', flush)
    }
  }, [days])

  useEffect(() => {
    if (!recording) return
    const unsubscribe = subscribeConnectionFrames((frame) => receive(frame))
    return () => {
      unsubscribe()
      flush()
      alert = new ProxyTrafficAlert()
      traffic.disconnect()
      lastFrame = 0
      notify()
    }
  }, [recording])
}

const useArchive = (since: number, before: number, generation: number) => {
  const range = since < before ? [since, before, generation].join(':') : ''
  const [result, setResult] = useState<{
    range: string
    archive?: TrafficMinute
  }>()
  useEffect(() => {
    if (!range) return
    let active = true
    void readTrafficHistory(since, before)
      .then((archive) => {
        if (active) setResult({ range, archive })
      })
      .catch(() => {
        if (active) {
          reportError()
          setResult({ range })
        }
      })
    return () => {
      active = false
    }
  }, [since, before, range])
  return {
    archive: result?.range === range ? result.archive : undefined,
    loading: !!range && result?.range !== range,
  }
}

export type TrafficDuration = number | 'session'

export const useTrafficAnalysis = (
  duration: TrafficDuration,
  showRates: boolean,
) => {
  const recording = useRecording()
  const [days, setDays] = useRetention()
  const [threshold, setThreshold] = useThreshold()
  const data = useSyncExternalStore(subscribe, getSnapshot)
  const [clock, setClock] = useState(Date.now)
  useEffect(() => {
    const tick = window.setInterval(() => setClock(Date.now()), FRAME_TIMEOUT)
    return () => window.clearInterval(tick)
  }, [])
  const now = Math.max(clock, data.lastFrame)
  const session = duration === 'session'
  const since = session
    ? 0
    : duration === 0
      ? new Date(now).setHours(0, 0, 0, 0)
      : (Math.floor(now / MINUTE) - duration + 1) * MINUTE
  const before =
    days && !session
      ? (data.minutes.values().next().value?.first ?? Number.MAX_SAFE_INTEGER)
      : 0
  const { archive, loading } = useArchive(since, before, data.revision)
  const stats = useMemo(() => {
    if (session) return summarizeTraffic(traffic.sessionMinutes(), 0)
    return summarizeTraffic(
      archive ? [archive, ...data.minutes.values()] : data.minutes.values(),
      since,
    )
  }, [session, since, data, archive])
  const interrupted =
    recording && (!data.lastFrame || clock - data.lastFrame > FRAME_TIMEOUT)
  const clearTraffic = () => {
    pending = undefined
    if (days || historyError) void clearTrafficHistory().catch(reportError)
    traffic.clear()
    alert = new ProxyTrafficAlert()
    revision++
    historyError = false
    lastFrame = 0
    notify()
  }
  const changeRetention = (value: number) => {
    if (!days && value) archiveSince = Date.now()
    if (!value) {
      pending = undefined
      archiveSince = Infinity
      void clearTrafficHistory().catch(reportError)
    }
    setDays(value)
    revision++
    historyError = false
    notify()
  }
  const changeThreshold = (value: number) => {
    alert = new ProxyTrafficAlert()
    setThreshold(value)
  }
  return {
    stats,
    rates: showRates && recording && !interrupted ? traffic.rates.read() : [],
    recording,
    setRecording,
    interrupted,
    canClear: data.minutes.size > 0 || !!days || data.historyError,
    clearTraffic,
    days,
    changeRetention,
    threshold,
    changeThreshold,
    loading,
    historyError: data.historyError,
  }
}
