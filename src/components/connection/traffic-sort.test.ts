import { expect, it } from 'vitest'

import {
  compareTraffic,
  nextTrafficOrder,
  type TrafficOrder,
} from './traffic-sort'

const initial: TrafficOrder = { column: 'total', direction: 'desc' }
const rows = [
  { process: 'C', exitLabel: 'Direct', upload: 20, download: 1000 },
  { process: 'B', exitLabel: 'Proxy', upload: 1000, download: 60 },
  { process: 'A', exitLabel: 'Direct', upload: 20, download: 1100 },
]

const names = (order: TrafficOrder) =>
  [...rows].sort(compareTraffic(order)).map((row) => row.process)

it('orders byte counts numerically and preserves the order of equal rows', () => {
  expect(names(initial)).toEqual(['A', 'B', 'C'])
  expect(names(nextTrafficOrder(initial, 'total'))).toEqual(['C', 'B', 'A'])
  expect(names(nextTrafficOrder(initial, 'upload'))).toEqual(['B', 'C', 'A'])
  expect(names(nextTrafficOrder(initial, 'download'))).toEqual(['A', 'C', 'B'])
})

it('sorts the displayed process and exit labels in ascending order first', () => {
  const order = nextTrafficOrder(initial, 'process')
  expect(names(order)).toEqual(['A', 'B', 'C'])
  expect(names(nextTrafficOrder(order, 'process'))).toEqual(['C', 'B', 'A'])
  expect(names(nextTrafficOrder(order, 'exitLabel'))).toEqual(['C', 'A', 'B'])
})
