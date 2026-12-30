import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

import AdmZip from 'adm-zip'

const revision = '0123456789abcdef'.repeat(2) + '01234567'
const script = join(import.meta.dirname, 'lane-package.mjs')

function fixture(t, target) {
  const cwd = mkdtempSync(join(tmpdir(), 'lane package-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const write = (file, data) => {
    mkdirSync(join(cwd, dirname(file)), { recursive: true })
    writeFileSync(join(cwd, file), data)
  }
  const read = (file) => readFileSync(join(cwd, file), 'utf8')
  const run = (step) =>
    execFileSync(process.execPath, [script, step, target], {
      cwd,
      stdio: 'pipe',
    })
  const artifact = (suffix) => {
    const name = 'Clash-Verge-Lane-0.2.0-' + suffix
    const file = join('lane-dist', name)
    const data = readFileSync(join(cwd, file))
    const digest = createHash('sha256').update(data).digest('hex')
    assert.equal(read(file + '.sha256'), digest + '  ' + name + '\n')
    return data
  }
  write('LANE_REVISION', revision + '\n')
  write('LICENSE', 'License text')
  write(
    'src-tauri/tauri.conf.json',
    JSON.stringify({
      identifier: 'io.clashverge.lane',
      version: '0.2.0',
    }),
  )
  write('src-tauri/resources/extra.txt', 'Unrelated file')
  return {
    write,
    read,
    run,
    artifact,
    release: 'target/' + target + '/release/',
  }
}

test('Windows ships only the required binaries, resources and notices', (t) => {
  const { write, run, artifact, release } = fixture(t, 'x86_64-pc-windows-msvc')
  const resources = [
    'ASN.mmdb',
    'Country.mmdb',
    'geoip.dat',
    'geosite.dat',
    'clash-verge-service.exe',
    'clash-verge-service-install.exe',
    'clash-verge-service-uninstall.exe',
    'enableLoopback.exe',
  ]
  for (const name of resources) write('src-tauri/resources/' + name, name)
  write(release + 'clash-verge.exe', 'application')
  write(release + 'unrelated.exe', 'ignore')
  run('prepare')
  assert.throws(() => run('package'), /verge-mihomo\.exe/)
  write(release + 'verge-mihomo.exe', 'core')
  run('package')
  const zip = new AdmZip(artifact('windows-x64.zip'))
  const root = 'Clash-Verge-Lane/'
  assert.deepEqual(
    zip
      .getEntries()
      .map((entry) => entry.entryName)
      .sort(),
    [
      'clash-verge.exe',
      'verge-mihomo.exe',
      'LANE_REVISION',
      'LICENSE',
      'README.txt',
      ...resources.map((name) => 'resources/' + name),
    ]
      .map((file) => root + file)
      .sort(),
  )
  assert.equal(zip.readAsText(root + 'LICENSE'), 'License text')
  assert.equal(zip.readAsText(root + 'LANE_REVISION'), revision + '\n')
  assert.ok(zip.readAsText(root + 'README.txt').includes('/tree/' + revision))
  assert.equal(zip.readAsText(root + 'verge-mihomo.exe'), 'core')
})

for (const [target, arch] of [
  ['aarch64-apple-darwin', 'arm64'],
  ['x86_64-apple-darwin', 'x64'],
]) {
  test(
    'macOS ' + arch + ' includes notices before bundling and preserves the DMG',
    (t) => {
      const { write, read, run, artifact, release } = fixture(t, target)
      run('prepare')
      assert.equal(read('src-tauri/resources/LICENSE'), 'License text')
      assert.equal(read('src-tauri/resources/LANE_REVISION'), revision + '\n')
      const readme = read('src-tauri/resources/README.txt')
      assert.match(readme, /Developer ID/)
      assert.ok(readme.includes('to /Applications'))
      assert.ok(!readme.includes('~/Applications'))
      const image = Buffer.from([255, 0, 127, 128])
      write(release + 'bundle/dmg/Clash Verge Lane.dmg', image)
      run('package')
      assert.deepEqual(artifact('macos-' + arch + '.dmg'), image)
      write(release + 'bundle/dmg/old.dmg', 'stale')
      assert.throws(() => run('package'), /exactly one/i)
    },
  )
}
