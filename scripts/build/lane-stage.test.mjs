import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

test('stage a manual-update Windows build without touching the source tree', (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'lane-stage-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const dest = join(temp, 'windows')
  const read = (file) => readFileSync(join(dest, file), 'utf8')
  const base = 'src-tauri/tauri.conf.json'
  const original = readFileSync(base, 'utf8')
  execFileSync(process.execPath, [
    join(import.meta.dirname, 'lane-stage.mjs'),
    dest,
  ])
  const config = JSON.parse(read(base))
  assert.equal(config.plugins.updater, undefined)
  assert.equal(config.bundle.createUpdaterArtifacts, false)
  assert.equal(config.bundle.active, false)
  assert.notEqual(config.identifier, JSON.parse(original).identifier)
  assert.equal(
    JSON.parse(read('src-tauri/tauri.windows.conf.json')).identifier,
    config.identifier,
  )
  assert.doesNotMatch(read('src-tauri/src/lib.rs'), /tauri_plugin_updater/)
  assert.doesNotMatch(
    read('src-tauri/src/utils/resolve/mod.rs'),
    /init_silent_updater/,
  )
  assert.doesNotMatch(read('src-tauri/src/cmd/app.rs'), /\.install_update\(/)
  assert.doesNotMatch(read('src-tauri/capabilities/desktop.json'), /updater:/)
  const startup = read('src-tauri/src/utils/schtasks.rs')
  assert.doesNotMatch(
    read('src-tauri/src/utils/dirs.rs'),
    /verge-mihomo-sidecar-/,
  )
  assert.doesNotMatch(
    startup,
    /"Clash[ -]Verge(?: Auto Launch| \(Admin\)|\.lnk)?"/,
  )
  assert.match(startup, /"Clash Verge Lane Auto Launch"/)
  const scheme = config.plugins['deep-link'].desktop.schemes[0]
  assert.equal(scheme, 'clash-verge-lane')
  assert.doesNotMatch(read('src-tauri/src/utils/init.rs'), /Classes\\\\Clash"/)
  assert.ok(read('src-tauri/src/utils/init.rs').includes(scheme))
  assert.ok(read('src-tauri/src/utils/server.rs').includes(scheme + ':'))
  assert.ok(
    read('crates/clash-verge-subscription/src/deep_link.rs').includes(scheme),
  )
  assert.doesNotMatch(read('src/services/update.ts'), /return check\(/)
  assert.doesNotMatch(
    read('src/components/setting/setting-verge-basic.tsx'),
    /UpdateViewer/,
  )
  assert.doesNotMatch(
    read('src/components/home/system-info-card.tsx'),
    /onCheckUpdate/,
  )
  assert.doesNotMatch(
    read('src/components/setting/setting-verge-advanced.tsx'),
    /onCheckUpdate/,
  )
  assert.equal(readFileSync(base, 'utf8'), original)
  assert.equal(
    read('src-tauri/src/feat/core_upgrade.rs'),
    readFileSync('src-tauri/src/feat/core_upgrade.rs', 'utf8'),
  )
})
