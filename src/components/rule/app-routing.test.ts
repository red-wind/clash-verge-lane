import { dump, load } from 'js-yaml'
import { assert, describe, expect, it } from 'vitest'

import { isRecord } from '@/utils/values'

import {
  type AppRouting,
  availableGroups,
  canApplyRouting,
  processTarget,
  readRouting,
  unavailableRoutes,
  writeRouting,
} from './app-routing'

const source =
  "# Custom rules\r\nprepend: ['PROCESS-NAME,git.exe,DIRECT']\r\nappend: []\r\ndelete: []\r\n"
const policy: AppRouting = {
  profile: 'A',
  mode: 'only',
  apps: [
    { type: 'PROCESS-PATH', value: 'C:\\Apps\\Codex.exe', group: '🤖 AI' },
    { type: 'PROCESS-NAME', value: 'chrome.exe', group: null },
  ],
}

describe('app routing', () => {
  it('starts new apps on the original rules, including Windows paths with parentheses', () => {
    const path = 'C:\\Program Files (x86)\\Browser\\chrome.exe'
    const process = processTarget(path)!
    expect(process.group).toBeNull()
    expect(processTarget('codex.exe')?.group).toBeNull()
    expect(canApplyRouting({ ...policy, apps: [process] }, [])).toBe(true)
    const other = processTarget('c:/Program Files (x86)/Browser/Chrome.exe')!
    expect(canApplyRouting({ ...policy, apps: [process, other] }, [])).toBe(
      false,
    )
  })

  it('keeps applications and their groups when pausing and switching modes', () => {
    let saved = writeRouting(source, policy)
    for (const mode of ['direct', 'off', 'only'] as const) {
      saved = writeRouting(saved, { ...readRouting(saved, 'A'), mode })
      expect(readRouting(saved, 'A')).toEqual({ ...policy, mode })
    }
  })

  it('records an explicit opt-out while preserving manually added rules', () => {
    const saved = writeRouting(source, policy)
    expect(readRouting(saved, 'A')).toEqual(policy)
    const cleared: AppRouting = { ...policy, mode: 'off', apps: [] }
    const result = writeRouting(saved, cleared)
    expect(result.startsWith(source)).toBe(true)
    expect(load(result)).toMatchObject({ 'app-routing': cleared })
    expect(readRouting(result, 'A')).toEqual(cleared)
    const extension: unknown = load(saved)
    assert(isRecord(extension))
    const prepend = [
      'PROCESS-NAME,git.exe,DIRECT',
      'PROCESS-NAME,zoom.exe,DIRECT',
    ]
    const edited = dump({ ...extension, prepend }, { forceQuotes: true })
    expect(load(writeRouting(edited, { ...policy, mode: 'off' }))).toEqual({
      'app-routing': { ...policy, mode: 'off' },
      prepend,
      append: [],
      delete: [],
    })
  })

  it('checks the subscription and exact effective group instead of list position', () => {
    const saved = writeRouting(source, policy)
    expect(() => readRouting(saved, 'B')).toThrow()
    expect(readRouting(source, 'B').mode).toBe('off')
    const groups = availableGroups(
      ['Other', '🤖 AI', 'Retired'],
      ['🤖 AI', 'Other', 'GLOBAL'],
    )
    expect(groups).toEqual(['Other', '🤖 AI'])
    expect(canApplyRouting(policy, groups)).toBe(true)
    expect(canApplyRouting(policy, ['AI'])).toBe(false)
    expect(unavailableRoutes(policy, ['AI'])).toEqual([policy.apps[0]])
    expect(canApplyRouting({ ...policy, mode: 'off' }, [])).toBe(true)
    expect(availableGroups(['AI', 'AI'], ['AI'])).toEqual([])
  })

  it('rejects empty, duplicate, malformed or ambiguous process selections', () => {
    expect(canApplyRouting({ ...policy, apps: [] }, [])).toBe(false)
    const app = policy.apps[1]
    expect(
      canApplyRouting(
        { ...policy, apps: [app, { ...app, value: 'Chrome.exe' }] },
        [],
      ),
    ).toBe(false)
    expect(processTarget('apps/codex')).toBeUndefined()
    const path: AppRouting['apps'][number] = {
      type: 'PROCESS-PATH',
      value: 'C:\\Apps\\Chrome.exe',
      group: null,
    }
    expect(canApplyRouting({ ...policy, apps: [app, path] }, [])).toBe(false)
    expect(canApplyRouting({ ...policy, apps: [path, app] }, [])).toBe(false)
    expect(
      canApplyRouting(
        {
          ...policy,
          apps: [path, { ...path, value: 'D:\\Other\\Chrome.exe' }],
        },
        [],
      ),
    ).toBe(true)
    expect(processTarget('codex.exe,DIRECT')).toBeUndefined()
    expect(processTarget('codex\n.exe')).toBeUndefined()
    expect(processTarget('C:\\Apps\\Codex.exe')?.type).toBe('PROCESS-PATH')
    expect(processTarget('codex.exe')?.type).toBe('PROCESS-NAME')
    expect(canApplyRouting({ ...policy, mode: 'direct' }, [])).toBe(true)
  })

  it('accepts omitted rule lists but rejects invalid list types', () => {
    const seeded = 'app-routing: ' + JSON.stringify(policy) + '\n'
    const paused = { ...policy, mode: 'off' } as const
    expect(readRouting(writeRouting(seeded, paused), 'A')).toEqual(paused)
    const partial = "prepend: ['MATCH,Default']\n"
    expect(readRouting(writeRouting(partial, policy), 'A')).toEqual(policy)
    expect(() => readRouting('prepend: invalid', 'A')).toThrow()
    expect(() =>
      readRouting('app-routing: {profile: A, mode: only, apps: [null]}', 'A'),
    ).toThrow('Invalid or mismatched app routing policy.')
  })
})
