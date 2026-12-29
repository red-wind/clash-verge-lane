import { dump, load } from 'js-yaml'
import { describe, expect, it } from 'vitest'

import {
  type AppRouting,
  availableGroups,
  canApplyRouting,
  processTarget,
  readRouting,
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
  it('restores the original rule extension and preserves manually added rules', () => {
    const saved = writeRouting(source, policy)
    expect(readRouting(saved, 'A')).toEqual(policy)
    expect(writeRouting(saved, { ...policy, mode: 'off' })).toBe(source)
    const extension = load(saved) as Record<string, unknown>
    const prepend = [
      'PROCESS-NAME,git.exe,DIRECT',
      'PROCESS-NAME,zoom.exe,DIRECT',
    ]
    const edited = dump({ ...extension, prepend }, { forceQuotes: true })
    expect(load(writeRouting(edited, { ...policy, mode: 'off' }))).toEqual({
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
    expect(processTarget('codex.exe,DIRECT')).toBeUndefined()
    expect(processTarget('codex\n.exe')).toBeUndefined()
    expect(processTarget('C:\\Apps\\Codex.exe')?.type).toBe('PROCESS-PATH')
    expect(processTarget('codex.exe')?.type).toBe('PROCESS-NAME')
    expect(canApplyRouting({ ...policy, mode: 'direct' }, [])).toBe(true)
  })
})
