import { load } from 'js-yaml'
import { expect, it } from 'vitest'

import { collectProcesses, planProcessRules } from './process-rules'

it('deduplicates a process path without merging different installations', () => {
  const first = { processPath: 'C:\\One\\app.exe', process: 'app.exe' }
  const second = { ...first, processPath: 'D:\\Two\\app.exe' }
  expect(
    collectProcesses([
      first,
      first,
      second,
      { process: 'app.exe' },
      {},
      { process: 'a,b' },
    ]),
  ).toEqual({
    targets: [
      { type: 'PROCESS-PATH', value: first.processPath },
      { type: 'PROCESS-PATH', value: second.processPath },
      { type: 'PROCESS-NAME', value: 'app.exe' },
    ],
    unavailable: 2,
  })
})

const targets = collectProcesses([
  { process: 'a.exe' },
  { process: 'b.exe' },
]).targets

it.each(['', 'prepend: []', 'delete: null'])(
  'fills all extension lists for %j',
  (source) => {
    const { content } = planProcessRules(source, targets, 'DIRECT')
    expect(load(content)).toEqual({
      prepend: ['PROCESS-NAME,a.exe,DIRECT', 'PROCESS-NAME,b.exe,DIRECT'],
      append: [],
      delete: [],
    })
  },
)

it('previews additions and replacements together, keeping unrelated rules and metadata', () => {
  const before =
    '# Keep this header\nprepend:\n  - DOMAIN,example.org,DIRECT\nappend:\n  - PROCESS-NAME,a.exe,old\ndelete: []\nextra: 42\n'
  const plan = planProcessRules(before, targets, '🤖 AI')
  expect(plan.changes.map((change) => change.previous)).toEqual([
    'old',
    undefined,
  ])
  expect(plan.content.startsWith('# Keep this header\n')).toBe(true)
  expect(load(plan.content)).toEqual({
    prepend: ['PROCESS-NAME,b.exe,🤖 AI', 'DOMAIN,example.org,DIRECT'],
    append: ['PROCESS-NAME,a.exe,🤖 AI'],
    delete: [],
    extra: 42,
  })
  expect(planProcessRules(plan.content, targets, '🤖 AI').content).toBe(
    plan.content,
  )
})

it('rejects ambiguous duplicates and invalid targets before any write', () => {
  const duplicates =
    'prepend:\n  - PROCESS-NAME,a.exe,X\n  - PROCESS-NAME,a.exe,Y\n'
  expect(planProcessRules(duplicates, targets, 'Z').ambiguous).toBe(true)
  expect(planProcessRules(duplicates, targets, 'Z').content).toBe(duplicates)
  expect(() => planProcessRules('', targets, 'group\nMATCH,DIRECT')).toThrow()
})
