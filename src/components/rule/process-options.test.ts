import { describe, expect, it } from 'vitest'

import { macAppBundle, processOptions } from './process-options'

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

  it('picks only observed executables inside the selected macOS bundle', () => {
    const bundle = '/Applications/Google Chrome.app'
    const main = bundle + '/Contents/MacOS/Google Chrome'
    const network =
      bundle +
      '/Contents/Frameworks/Google Chrome Framework.framework/Versions/131/Helpers/Google Chrome Helper.app/Contents/MacOS/Google Chrome Helper'
    const rows = processOptions(
      [
        main,
        network,
        network,
        bundle,
        bundle + '.old/Contents/MacOS/Google Chrome',
        bundle + '/Contents/../../Other.app/Contents/MacOS/Other',
        '/Users/me' + network,
      ],
      [network, 'Google Chrome Helper'],
      '',
      false,
      { bundle },
    )
    expect(rows.map((row) => row.target.value)).toEqual([network, main])
    expect(rows[0]).toMatchObject({
      name: 'Google Chrome.app · Google Chrome Helper',
      target: { type: 'PROCESS-PATH', group: null },
      running: true,
      recent: true,
    })
    expect(processOptions([], [], '', false, { bundle })).toEqual([])
  })

  it('keeps the real executable names of renamed apps and their resource helpers', () => {
    const bundle = '/Applications/Codex Beta.app'
    const main = bundle + '/Contents/MacOS/ChatGPT'
    const cli = bundle + '/Contents/Resources/codex'
    expect(macAppBundle(bundle + '/')).toBe(bundle)
    expect(macAppBundle(main)).toBeUndefined()
    expect(macAppBundle('Codex Beta.app')).toBeUndefined()
    const rows = processOptions([main], [cli], 'beta', false, {})
    expect(rows.map((row) => row.name)).toEqual([
      'Codex Beta.app · codex',
      'Codex Beta.app · ChatGPT',
    ])
    expect(processOptions([main], [cli], 'codex', true, {})[0].target).toEqual({
      type: 'PROCESS-NAME',
      value: 'codex',
      group: null,
    })
    expect(processOptions([main], [], '', false)[0].name).toBe('ChatGPT')
  })
})
