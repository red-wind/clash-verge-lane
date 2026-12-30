import { createHash } from 'node:crypto'
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'

import AdmZip from 'adm-zip'

const [, , step, target] = process.argv
const suffix = new Map([
  ['x86_64-pc-windows-msvc', 'windows-x64.zip'],
  ['aarch64-apple-darwin', 'macos-arm64.dmg'],
  ['x86_64-apple-darwin', 'macos-x64.dmg'],
]).get(target)
if (!suffix || !['prepare', 'package'].includes(step)) {
  throw new Error(
    'Usage: node scripts/build/lane-package.mjs <prepare|package> <target-triple>',
  )
}

const { version, identifier } = JSON.parse(
  readFileSync('src-tauri/tauri.conf.json', 'utf8'),
)
const revision = readFileSync('LANE_REVISION', 'utf8').trim()
if (
  identifier !== 'io.clashverge.lane' ||
  !/^\d+\.\d+\.\d+$/.test(version) ||
  !/^[a-f0-9]{40}$/.test(revision)
) {
  throw new Error(
    'Expected a staged Lane build with a release version and commit hash',
  )
}

const windows = suffix.endsWith('.zip')
const resources = 'src-tauri/resources'
const release = join('target', target, 'release')

function prepare() {
  const instructions = windows
    ? 'Extract the entire ZIP and run clash-verge.exe. This build is unsigned.'
    : `Copy Clash Verge Lane.app to /Applications before opening it.
This macOS test build uses an ad hoc signature. It has no Apple Developer ID
signature or notarization. macOS may prevent it from opening.`
  const readme = `Clash Verge Lane ${version} (${target})

Quit Clash Verge Rev first. The two apps keep separate settings but share
the system service, proxy ports and TUN. Run only one client at a time.
${instructions}
Import a subscription or local profile on first use. Update Lane manually.

Source and build instructions (GPL-3.0-only, see LICENSE)
https://github.com/red-wind/clash-verge-lane/tree/${revision}

Based on https://github.com/clash-verge-rev/clash-verge-rev
Core https://github.com/MetaCubeX/mihomo
Service https://github.com/clash-verge-rev/clash-verge-service-ipc
Routing data https://github.com/MetaCubeX/meta-rules-dat
This product includes GeoLite2 data created by MaxMind, available from https://www.maxmind.com/.
${windows ? 'Loopback tool https://github.com/Kuingsmile/uwp-tool\n' : ''}`
  for (const file of ['LICENSE', 'LANE_REVISION']) {
    copyFileSync(file, join(resources, file))
  }
  writeFileSync(join(resources, 'README.txt'), readme)
}

function packageWindows(output) {
  const zip = new AdmZip()
  const root = 'Clash-Verge-Lane'
  for (const file of ['clash-verge.exe', 'verge-mihomo.exe']) {
    zip.addLocalFile(join(release, file), root)
  }
  for (const file of ['LICENSE', 'LANE_REVISION', 'README.txt']) {
    zip.addLocalFile(join(resources, file), root)
  }
  for (const file of [
    'ASN.mmdb',
    'Country.mmdb',
    'geoip.dat',
    'geosite.dat',
    'clash-verge-service.exe',
    'clash-verge-service-install.exe',
    'clash-verge-service-uninstall.exe',
    'enableLoopback.exe',
  ]) {
    zip.addLocalFile(join(resources, file), root + '/resources')
  }
  zip.writeZip(output)
}

function packageMac(output) {
  const dir = join(release, 'bundle', 'dmg')
  const images = readdirSync(dir).filter((file) => file.endsWith('.dmg'))
  if (images.length !== 1) throw new Error('Expected exactly one DMG in ' + dir)
  copyFileSync(join(dir, images[0]), output)
}

if (step === 'prepare') {
  prepare()
} else {
  mkdirSync('lane-dist', { recursive: true })
  const name = 'Clash-Verge-Lane-' + version + '-' + suffix
  const output = join('lane-dist', name)
  if (windows) packageWindows(output)
  else packageMac(output)
  const digest = createHash('sha256').update(readFileSync(output)).digest('hex')
  writeFileSync(output + '.sha256', digest + '  ' + name + '\n')
}
