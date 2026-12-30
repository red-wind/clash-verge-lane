import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const script = join(import.meta.dirname, 'lane-stage.mjs')
const base = 'src-tauri/tauri.conf.json'

function stage(t, ...args) {
  const temp = mkdtempSync(join(tmpdir(), 'lane-stage-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const dest = join(temp, 'build')
  execFileSync(process.execPath, [script, dest, ...args])
  return (file) => readFileSync(join(dest, file), 'utf8')
}

test('stage a manual-update Windows build without touching the source tree', (t) => {
  const original = readFileSync(base, 'utf8')
  const read = stage(t)
  const config = JSON.parse(read(base))
  assert.equal(config.version, JSON.parse(original).version)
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

const windows = 'x86_64-pc-windows-msvc'
for (const target of [windows, 'aarch64-apple-darwin', 'x86_64-apple-darwin']) {
  test('stage a versioned Lane build for ' + target, (t) => {
    const read = stage(t, target, '0.2.0')
    const config = JSON.parse(read(base))
    const platform = target === windows ? 'windows' : 'macos'
    const override = JSON.parse(
      read('src-tauri/tauri.' + platform + '.conf.json'),
    )
    for (const layer of [config, override]) {
      assert.equal(layer.productName, 'Clash Verge Lane')
      assert.equal(layer.identifier, 'io.clashverge.lane')
      assert.equal(layer.bundle.active, platform === 'macos')
      assert.equal(layer.bundle.createUpdaterArtifacts, false)
      assert.equal(layer.plugins?.updater, undefined)
    }
    assert.equal(config.version, '0.2.0')
    assert.equal(JSON.parse(read('package.json')).version, config.version)
    for (const file of ['src-tauri/Cargo.toml', 'Cargo.lock']) {
      assert.match(read(file), /name = "clash-verge"\nversion = "0\.2\.0"/)
    }
    assert.deepEqual(config.plugins['deep-link'].desktop.schemes, [
      'clash-verge-lane',
    ])
    assert.doesNotMatch(read('src-tauri/src/lib.rs'), /tauri_plugin_updater/)
    assert.match(read('src-tauri/src/utils/dirs.rs'), /"io\.clashverge\.lane"/)
    assert.match(read('src/index.html'), /<title>Clash Verge Lane<\/title>/)
    assert.match(
      read('src-tauri/src/lib.rs'),
      /set_title\("Clash Verge Lane"\)/,
    )
    assert.match(
      read('src-tauri/src/utils/resolve/window.rs'),
      /\.title\("Clash Verge Lane"\)/,
    )
    assert.match(
      read('src-tauri/src/core/tray/mod.rs'),
      /"Clash Verge Lane \{\}/,
    )
    if (platform !== 'macos') return

    const { macOS, targets } = override.bundle
    assert.deepEqual(targets, ['app', 'dmg'])
    assert.equal(macOS.signingIdentity, '-')
    assert.equal(macOS.entitlements, undefined)
    assert.equal(macOS.infoPlist, undefined)
    assert.deepEqual(config.bundle.externalBin, ['sidecar/verge-mihomo'])
    const paths = read('src-tauri/src/utils/dirs.rs')
    assert.match(paths, /let filename = "lane-mihomo\.sock";/)
    assert.match(paths, /let filename = "lane-mihomo-dev\.sock";/)
    assert.match(paths, /path_len >= 104/)
    assert.match(paths, /clash_verge_service_ipc::mihomo_ipc_path/)
    assert.match(
      read('src-tauri/src/lib.rs'),
      /\.app_name\(&app.config\(\).identifier\)/,
    )
    assert.match(
      read('src-tauri/src/utils/macos_launch_guard.rs'),
      /destination_root\.join\("Clash Verge Lane\.app"\)/,
    )
    assert.match(read('src-tauri/src/utils/server.rs'), /Quit Clash Verge Rev/)
  })
}

test('reject unsupported targets and invalid versions before creating a stage', (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'lane-input-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const dest = join(temp, 'build')
  for (const args of [['unknown'], [windows, '0.2'], [windows, 'v0.2.0']]) {
    assert.throws(() =>
      execFileSync(process.execPath, [script, dest, ...args], {
        stdio: 'pipe',
      }),
    )
    assert.equal(existsSync(dest), false)
  }
})
