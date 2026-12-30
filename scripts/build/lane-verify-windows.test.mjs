import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { test } from 'node:test'

import AdmZip from 'adm-zip'

import { verifyWindowsPackage } from './lane-verify-windows.mjs'

const revision = 'a'.repeat(40)
const version = '1.2.3'
const root = 'Clash-Verge-Lane/'

function executable(machine = 0x8664) {
  const data = Buffer.alloc(128)
  data.write('MZ')
  data.writeUInt32LE(64, 60)
  data.write('PE\0\0', 64)
  data.writeUInt16LE(machine, 68)
  return data
}

function fixture(t, modify) {
  const dir = mkdtempSync(join(tmpdir(), 'lane zip-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'lane.zip')
  const zip = new AdmZip()
  const add = (name, data) => zip.addFile(root + name, Buffer.from(data))
  add('LANE_REVISION', revision + '\n')
  add('LICENSE', readFileSync('LICENSE'))
  add('README.txt', 'Clash Verge Lane ' + version + ' x64\n' + revision)
  add('clash-verge.exe', executable())
  add('verge-mihomo.exe', executable())
  for (const suffix of ['', '-install', '-uninstall'])
    add('resources/clash-verge-service' + suffix + '.exe', executable())
  add('resources/enableLoopback.exe', executable(0x14c))
  for (const name of ['ASN.mmdb', 'Country.mmdb', 'geoip.dat', 'geosite.dat'])
    add('resources/' + name, name)
  modify?.(zip, add)
  const data = zip.toBuffer()
  writeFileSync(file, data)
  writeFileSync(
    file + '.sha256',
    hash('sha256', data) + '  ' + basename(file) + '\n',
  )
  return file
}

test('Windows validation checks the extracted app and runs the packaged core', (t) => {
  const file = fixture(t)
  const commands = []
  verifyWindowsPackage(file, version, revision, (command, args, { cwd }) => {
    commands.push(basename(command))
    assert.ok(existsSync(join(cwd, 'clash-verge.exe')))
    if (command === 'powershell.exe') return 'Clash Verge Lane\r\n1.2.3\r\n'
    assert.equal(command, join(cwd, 'verge-mihomo.exe'))
    assert.deepEqual(args, ['-v'])
    return 'Mihomo Meta v1.2.3 windows amd64 with go'
  })
  assert.deepEqual(commands, ['powershell.exe', 'verge-mihomo.exe'])
  assert.throws(
    () =>
      verifyWindowsPackage(
        file,
        version,
        revision,
        () => 'Clash Verge Lane\n1.2.2',
      ),
    /version/i,
  )
  assert.throws(
    () =>
      verifyWindowsPackage(file, version, revision, () => {
        throw new Error('failed probe')
      }),
    /failed probe/,
  )
})

test('invalid Windows archives fail before any binary runs', (t) => {
  const reject = (file, reason) =>
    assert.throws(
      () =>
        verifyWindowsPackage(file, version, revision, () =>
          assert.fail('unexpected launch'),
        ),
      reason,
    )
  const damaged = fixture(t)
  writeFileSync(damaged, 'truncated')
  reject(damaged, /checksum/i)
  reject(
    fixture(t, (zip) => zip.deleteFile(root + 'resources/geoip.dat')),
    /geoip\.dat/,
  )
  reject(
    fixture(t, (_, add) => add('profiles.yaml', 'private')),
    /profiles\.yaml/,
  )
  reject(
    fixture(t, (_, add) => add('LANE_REVISION', 'b'.repeat(40))),
    /revision/i,
  )
  reject(
    fixture(t, (_, add) => add('verge-mihomo.exe', executable(0xaa64))),
    /verge-mihomo/,
  )
})
