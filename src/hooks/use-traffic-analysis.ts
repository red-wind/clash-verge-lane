import {
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ConnectionFrame } from 'tauri-plugin-mihomo-api'

import { useProxiesData } from '@/providers/app-data-context'
import {
  FRAME_TIMEOUT,
  indexExits,
  MINUTE,
  summarizeTraffic,
  TrafficWindow,
} from '@/store/traffic-analysis'

import { subscribeConnectionFrames } from './use-connection-data'
import { useLocalStorage } from './use-local-storage'

const traffic = new TrafficWindow()
const listeners = new Set<() => void>()
let lastFrame = 0
let snapshot = { lastFrame, minutes: traffic.minutes }

const notify = () => {
  snapshot = { lastFrame, minutes: traffic.minutes }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSnapshot = () => snapshot

const clearTraffic = () => {
  traffic.clear()
  lastFrame = 0
  notify()
}

const useRecording = () => useLocalStorage('traffic-recording', false)

export const useTrafficRecorder = () => {
  const [recording] = useRecording()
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
      traffic.observe(frame, exits, lastFrame)
    } else {
      lastFrame = 0
      traffic.disconnect()
    }
    notify()
  })

  useEffect(() => {
    if (!recording) return
    const unsubscribe = subscribeConnectionFrames((frame) => receive(frame))
    return () => {
      unsubscribe()
      traffic.disconnect()
      lastFrame = 0
      notify()
    }
  }, [recording])
}

export const useTrafficAnalysis = (duration: number) => {
  const [recording, setRecording] = useRecording()
  const data = useSyncExternalStore(subscribe, getSnapshot)
  const [clock, setClock] = useState(Date.now)
  useEffect(() => {
    const tick = window.setInterval(() => setClock(Date.now()), FRAME_TIMEOUT)
    return () => window.clearInterval(tick)
  }, [])
  const since =
    (Math.floor(Math.max(clock, data.lastFrame) / MINUTE) - duration + 1) *
    MINUTE
  const stats = useMemo(
    () => summarizeTraffic(data.minutes.values(), since),
    [since, data],
  )
  const interrupted =
    recording && (!data.lastFrame || clock - data.lastFrame > FRAME_TIMEOUT)
  return { stats, recording, setRecording, interrupted, clearTraffic }
}
