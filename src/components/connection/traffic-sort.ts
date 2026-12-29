type TrafficValues = {
  process: string
  exitLabel: string
  upload: number
  download: number
}

type TrafficColumn = keyof TrafficValues | 'total'

export interface TrafficOrder {
  column: TrafficColumn
  direction: 'asc' | 'desc'
}

export function nextTrafficOrder(
  order: TrafficOrder,
  column: TrafficColumn,
): TrafficOrder {
  const ascending =
    order.column === column
      ? order.direction === 'desc'
      : column === 'process' || column === 'exitLabel'
  return { column, direction: ascending ? 'asc' : 'desc' }
}

export function compareTraffic({ column, direction }: TrafficOrder) {
  const sign = direction === 'asc' ? 1 : -1
  return (a: TrafficValues, b: TrafficValues) => {
    if (column === 'process' || column === 'exitLabel') {
      return sign * a[column].localeCompare(b[column])
    }
    const difference =
      column === 'total'
        ? a.upload + a.download - (b.upload + b.download)
        : a[column] - b[column]
    return sign * difference
  }
}
