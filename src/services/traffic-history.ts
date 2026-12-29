import {
  mergeMinute,
  MINUTE,
  type TrafficMinute,
} from '@/store/traffic-analysis'

const storeName = 'minutes'
let database: Promise<IDBDatabase> | undefined

const openDatabase = () => {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('traffic-history', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName, { keyPath: 'first' })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        database = undefined
      }
      resolve(db)
    }
  }).catch((error) => {
    database = undefined
    throw error
  })
  return database
}

const transaction = async (
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => void,
) => {
  const db = await openDatabase()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, mode)
    tx.onabort = () => reject(tx.error)
    tx.oncomplete = () => resolve()
    run(tx.objectStore(storeName))
  })
}

export const archiveMinute = ({
  first,
  last,
  coreBytes,
  gaps,
  rejected,
  rows,
}: TrafficMinute): TrafficMinute => ({
  first,
  last,
  coreBytes,
  gaps,
  rejected,
  rows: new Map(
    [...rows].map(([key, { app, category, exit, upload, download }]) => [
      key,
      { app, category, exit, upload, download, routes: new Set<string>() },
    ]),
  ),
})

export const clearTrafficHistory = () =>
  transaction('readwrite', (store) => store.clear())

export const pruneTrafficHistory = (days: number) =>
  transaction('readwrite', (store) => {
    store.delete(IDBKeyRange.upperBound(Date.now() - days * 1440 * MINUTE))
  })

export const saveTrafficMinute = (minute: TrafficMinute) => {
  const copy = archiveMinute(minute)
  return transaction('readwrite', (store) => store.put(copy))
}

export const readTrafficHistory = async (since: number, before: number) => {
  let result: TrafficMinute | undefined
  await transaction('readonly', (store) => {
    const request = store.openCursor(
      IDBKeyRange.bound(since, before, false, true),
    )
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      const minute: TrafficMinute = cursor.value
      if (result) mergeMinute(result, minute)
      else result = minute
      cursor.continue()
    }
  })
  return result
}
