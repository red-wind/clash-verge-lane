import { describe, expect, it } from 'vitest'

import { processOptions } from './process-options'

const desktop = 'C:\\WindowsApps\\OpenAI.Codex_1\\app\\ChatGPT.exe'
const helper = 'C:\\WindowsApps\\OpenAI.Codex_1\\app\\resources\\codex.exe'

describe('process picker', () => {
  it('finds the application and its helper by package folder, merging repeated instances', () => {
    const matches = processOptions(
      [desktop, desktop.toUpperCase(), helper, 'D:\\Other\\ChatGPT.exe'],
      [helper],
      ' Codex ',
      false,
    )
    expect(matches.map((row) => row.target.value)).toEqual([helper, desktop])
    expect(matches[0]).toMatchObject({ recent: true, running: true })
    expect(matches[1]).toMatchObject({ name: 'ChatGPT.exe', recent: false })
  })

  it('preserves distinct paths unless matching every process with the same name', () => {
    const second = 'D:\\Other\\chatgpt.exe'
    expect(processOptions([desktop, second], [], '', false)).toHaveLength(2)
    const rows = processOptions(
      [desktop, second],
      ['ChatGPT.exe'],
      'Codex',
      true,
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].target).toEqual({
      type: 'PROCESS-NAME',
      value: 'ChatGPT.exe',
      group: null,
    })
    expect(rows[0].recent).toBe(true)
  })

  it('keeps the match type explicit and excludes malformed executable paths', () => {
    const recent = ['git.exe', 'relative/app', '/usr/local/bin/git', 'bad,name']
    expect(
      processOptions([], recent, '', false).map((row) => row.target.value),
    ).toEqual(['/usr/local/bin/git'])
    expect(processOptions([], recent, 'git.exe', true)[0].target.type).toBe(
      'PROCESS-NAME',
    )
    expect(processOptions([], [], '', true)).toEqual([])
  })
})
