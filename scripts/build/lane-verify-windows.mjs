import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

import AdmZip from 'adm-zip'

const root = 'Clash-Verge-Lane/'
const files = [
  'clash-verge.exe',
  'verge-mihomo.exe',
  'LANE_REVISION',
  'LICENSE',
  'README.txt',
  'resources/ASN.mmdb',
  'resources/Country.mmdb',
  'resources/geoip.dat',
  'resources/geosite.dat',
  'resources/clash-verge-service.exe',
  'resources/clash-verge-service-install.exe',
  'resources/clash-verge-service-uninstall.exe',
  'resources/enableLoopback.exe',
]

function checkExecutable(name, data) {
  assert.equal(data.toString('ascii', 0, 2), 'MZ', name)
  const offset = data.readUInt32LE(60)
  assert.equal(data.readUInt32LE(offset), 0x4550, name)
  const machine = data.readUInt16LE(offset + 4)
  if (name === 'resources/enableLoopback.exe' && machine === 0x14c) return
  assert.equal(machine, 0x8664, 'Expected an x64 executable: ' + name)
}

export function verifyWindowsPackage(
  file,
  version,
  revision,
  run = execFileSync,
) {
  assert.match(version, /^\d+\.\d+\.\d+$/)
  assert.match(revision, /^[a-f0-9]{40}$/)
  const data = readFileSync(file)
  assert.equal(
    readFileSync(file + '.sha256', 'utf8').trim(),
    hash('sha256', data) + '  ' + basename(file),
    'Incorrect Windows ZIP checksum',
  )
  const zip = new AdmZip(data)
  assert.deepEqual(
    zip
      .getEntries()
      .map((entry) => entry.entryName)
      .sort(),
    files.map((name) => root + name).sort(),
  )
  const cwd = mkdtempSync(join(tmpdir(), 'lane verify-'))
  try {
    mkdirSync(join(cwd, 'resources'))
    for (const name of files) {
      const content = zip.readFile(root + name)
      assert.ok(content?.length, 'Empty file: ' + name)
      if (name.endsWith('.exe')) checkExecutable(name, content)
      writeFileSync(join(cwd, name), content)
    }
    const read = (name) => readFileSync(join(cwd, name), 'utf8').trim()
    assert.equal(read('LANE_REVISION'), revision, 'Incorrect Lane revision')
    assert.equal(read('LICENSE'), readFileSync('LICENSE', 'utf8').trim())
    const notes = read('README.txt')
    assert.ok(
      notes.startsWith('Clash Verge Lane ' + version + ' ') &&
        notes.includes(revision),
      'Incorrect Windows build notes',
    )
    const options = { cwd, encoding: 'utf8', timeout: 15000, windowsHide: true }
    const info = run(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '$v=(Get-Item -LiteralPath clash-verge.exe).VersionInfo; $v.ProductName; $v.ProductVersion',
      ],
      options,
    )
    assert.deepEqual(
      info.trim().split(/\r?\n/),
      ['Clash Verge Lane', version],
      'Incorrect Windows product or version',
    )
    const core = run(join(cwd, 'verge-mihomo.exe'), ['-v'], options)
    assert.match(core, /^Mihomo\b.*\bwindows amd64\b/i)
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 3 })
  }
}

if (import.meta.main) {
  const [, , file, version, revision] = process.argv
  verifyWindowsPackage(file, version, revision)
  console.log('Verified Windows x64 package for ' + revision)
}
