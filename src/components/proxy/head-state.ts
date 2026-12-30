import { isRecord } from '@/utils/values'

import type { ProxySortType } from './use-filter-sort'

export interface HeadState {
  open?: boolean
  showType: boolean
  sortType: ProxySortType | 3
  filterText: string
  filterMatchCase?: boolean
  filterMatchWholeWord?: boolean
  filterUseRegularExpression?: boolean
  textState: 'url' | 'filter' | null
  testUrl: string
}

export function nextSortType(
  current: HeadState['sortType'],
  hasTarget: boolean,
): HeadState['sortType'] {
  if (current === 0) return 1
  if (current === 1) return 2
  return current === 2 && hasTarget ? 3 : 0
}

export const DEFAULT_STATE: HeadState = {
  open: false,
  showType: true,
  sortType: 0,
  filterText: '',
  filterMatchCase: false,
  filterMatchWholeWord: false,
  filterUseRegularExpression: false,
  textState: null,
  testUrl: '',
}

function isCompleteHeadState(
  value: Record<string, unknown>,
): value is Record<string, unknown> & HeadState {
  return (
    typeof value.showType === 'boolean' &&
    typeof value.testUrl === 'string' &&
    typeof value.filterText === 'string' &&
    (value.sortType === 0 ||
      value.sortType === 1 ||
      value.sortType === 2 ||
      value.sortType === 3) &&
    (value.textState === null ||
      value.textState === 'url' ||
      value.textState === 'filter') &&
    [
      'open',
      'filterMatchCase',
      'filterMatchWholeWord',
      'filterUseRegularExpression',
    ].every(
      (key) => value[key] === undefined || typeof value[key] === 'boolean',
    )
  )
}
export function parseHeadState(value: unknown): HeadState | undefined {
  if (!isRecord(value)) return undefined
  const sortType = value.sortType
  const textState = value.textState
  if (isCompleteHeadState(value)) return value
  return {
    ...value,
    open: typeof value.open === 'boolean' ? value.open : DEFAULT_STATE.open,
    showType:
      typeof value.showType === 'boolean'
        ? value.showType
        : DEFAULT_STATE.showType,
    sortType: sortType === 1 || sortType === 2 || sortType === 3 ? sortType : 0,
    filterText: typeof value.filterText === 'string' ? value.filterText : '',
    filterMatchCase: value.filterMatchCase === true,
    filterMatchWholeWord: value.filterMatchWholeWord === true,
    filterUseRegularExpression: value.filterUseRegularExpression === true,
    textState: textState === 'url' || textState === 'filter' ? textState : null,
    testUrl: typeof value.testUrl === 'string' ? value.testUrl : '',
  }
}
