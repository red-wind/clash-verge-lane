import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

const windows = 'x86_64-pc-windows-msvc'
const [destination, target = windows, version] = process.argv.slice(2)
if (!destination) throw new Error('Specify a new staging directory')
const mac = ['aarch64-apple-darwin', 'x86_64-apple-darwin'].includes(target)
if (!mac && target !== windows) throw new Error('Unsupported target: ' + target)
if (
  version !== undefined &&
  !/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(version)
) {
  throw new Error('Specify a numeric major.minor.patch version')
}
const root = resolve(destination)
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
git('diff', '--quiet', 'HEAD', '--')
mkdirSync(root)
git('checkout-index', '--all', '--prefix=' + (root + sep).replaceAll('\\', '/'))

const read = (file) =>
  readFileSync(join(root, file), 'utf8').replaceAll('\r\n', '\n')
const write = (file, text) => writeFileSync(join(root, file), text)
const edit = (file, ...edits) => {
  let source = read(file)
  for (const [pattern, replacement = ''] of edits) {
    if (source.match(new RegExp(pattern, 'g'))?.length !== 1) {
      throw new Error('Review the Lane overlay for ' + file + ' at ' + pattern)
    }
    source = source.replace(pattern, replacement)
  }
  write(file, source)
}

const id = 'io.clashverge.lane'
const scheme = 'clash-verge-lane'
const product = 'Clash Verge Lane'
if (version) {
  const manifest = JSON.parse(read('package.json'))
  manifest.version = version
  write('package.json', JSON.stringify(manifest, null, 2) + '\n')
  for (const file of ['src-tauri/Cargo.toml', 'Cargo.lock']) {
    edit(file, [
      /name = "clash-verge"\nversion = "[^"]+"/,
      'name = "clash-verge"\nversion = "' + version + '"',
    ])
  }
}
for (const file of [
  'src-tauri/tauri.conf.json',
  mac ? 'src-tauri/tauri.macos.conf.json' : 'src-tauri/tauri.windows.conf.json',
]) {
  const config = JSON.parse(read(file))
  config.identifier = id
  config.productName = product
  if (version) config.version = version
  config.bundle.active = mac
  config.bundle.createUpdaterArtifacts = false
  config.bundle.publisher = product
  config.bundle.shortDescription = product
  config.bundle.longDescription = product
  if (config.bundle.macOS) {
    config.bundle.targets = ['app', 'dmg']
    config.bundle.macOS.signingIdentity = '-'
    delete config.bundle.macOS.entitlements
    delete config.bundle.macOS.infoPlist
  }
  if (config.plugins) {
    delete config.plugins.updater
    config.plugins['deep-link'].desktop.schemes = [scheme]
  }
  write(file, JSON.stringify(config, null, 2) + '\n')
}

if (mac) {
  edit(
    'src-tauri/src/utils/dirs.rs',
    [
      /let filename = "verge-mihomo\.sock"/,
      'let filename = "lane-mihomo.sock"',
    ],
    [
      /let filename = "verge-mihomo-dev\.sock"/,
      'let filename = "lane-mihomo-dev.sock"',
    ],
    [/OsStr::new\("verge-mihomo\.sock"\)/, 'OsStr::new("lane-mihomo.sock")'],
    [
      /OsStr::new\("verge-mihomo-dev\.sock"\)/,
      'OsStr::new("lane-mihomo-dev.sock")',
    ],
  )
  edit(
    'src-tauri/src/utils/macos_launch_guard.rs',
    [
      / {4}let Some\(bundle_name\) = bundle\.file_name\(\) else \{[\s\S]*? {4}let destination = destination_root\.join\(bundle_name\);/,
      '    let destination = destination_root.join("Clash Verge Lane.app");',
    ],
    [/\.unwrap_or\("Clash Verge\.app"\)/, '.unwrap_or("Clash Verge Lane.app")'],
  )
  edit('src-tauri/src/utils/server.rs', [
    /pub async fn check_singleton\(\) -> Result<SingletonDisposition> \{/,
    `$&
    use std::os::unix::fs::OpenOptionsExt as _;
    let upstream = ::dirs::data_dir()
        .context("failed to resolve the application support directory")?
        .join("io.github.clash-verge-rev.clash-verge-rev")
        .join(INSTANCE_LOCK_FILE);
    match std::fs::OpenOptions::new()
        .read(true)
        .custom_flags(libc::O_NOFOLLOW | libc::O_NONBLOCK)
        .open(upstream)
    {
        Ok(file) => {
            if !file.metadata()?.is_file() || !try_lock_instance(&file)? {
                bail!("Quit Clash Verge Rev before starting Clash Verge Lane. Both apps use the same system service.");
            }
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => return Err(error).context("failed to check the Clash Verge Rev instance lock"),
    }
`,
  ])
}

const acl = 'src-tauri/capabilities/desktop.json'
const capability = JSON.parse(read(acl))
capability.permissions = capability.permissions.filter(
  (permission) => !(permission.identifier ?? permission).startsWith('updater:'),
)
write(acl, JSON.stringify(capability, null, 2) + '\n')

edit(
  'src-tauri/src/utils/schtasks.rs',
  [/"Clash Verge Auto Launch"/, '"Clash Verge Lane Auto Launch"'],
  [/"Clash Verge"/, '"Clash Verge Lane"'],
  [/"Clash Verge \(Admin\)"/, '"Clash Verge Lane (Admin)"'],
  [/"Clash-Verge\.lnk"/, '"Clash-Verge-Lane.lnk"'],
  [/"Clash Verge\.lnk"/, '"Clash Verge Lane.lnk"'],
)
edit(
  'src-tauri/src/utils/init.rs',
  [/Classes\\\\Clash"/, 'Classes\\\\' + scheme + '"'],
  [
    /Classes\\\\Clash\\\\DefaultIcon/,
    'Classes\\\\' + scheme + '\\\\DefaultIcon',
  ],
  [/Classes\\\\Clash\\\\Shell/, 'Classes\\\\' + scheme + '\\\\Shell'],
)
edit('src-tauri/src/utils/server.rs', [
  /arg\.starts_with\("clash:"\)/,
  'arg.starts_with("' + scheme + ':")',
])
edit('crates/clash-verge-subscription/src/deep_link.rs', [
  /"clash" \| "clash-verge"/,
  '"clash" | "clash-verge" | "' + scheme + '"',
])

edit(
  'src-tauri/src/utils/dirs.rs',
  [
    /pub static APP_ID: &str = "io.github.clash-verge-rev.clash-verge-rev";/,
    'pub static APP_ID: &str = "' + id + '";',
  ],
  [
    /pub static APP_ID: &str = "io.github.clash-verge-rev.clash-verge-rev.dev";/,
    'pub static APP_ID: &str = "' + id + '.dev";',
  ],
  [
    /pub static BACKUP_DIR: &str = "clash-verge-rev-backup";/,
    'pub static BACKUP_DIR: &str = "clash-verge-lane-backup";',
  ],
  [
    /pub static BACKUP_DIR: &str = "clash-verge-rev-backup-dev";/,
    'pub static BACKUP_DIR: &str = "clash-verge-lane-backup-dev";',
  ],
  [/verge-mihomo-sidecar-\{flavor\}/, 'verge-mihomo-lane-{flavor}'],
  [/verge-mihomo-sidecar-\{\}-\{\}/, 'verge-mihomo-lane-{}-{}'],
  [/verge-mihomo-sidecar-release-/, 'verge-mihomo-lane-release-'],
  [/verge-mihomo-sidecar-dev-/, 'verge-mihomo-lane-dev-'],
)
edit('src/index.html', [
  /<title>Clash Verge<\/title>/,
  '<title>' + product + '</title>',
])
edit('src-tauri/src/utils/resolve/window.rs', [
  /\.title\("Clash Verge"\)/,
  '.title("' + product + '")',
])
edit('src-tauri/src/core/tray/mod.rs', [
  /"Clash Verge \{\}/,
  '"' + product + ' {}',
])
edit(
  'src-tauri/src/lib.rs',
  [/\.set_title\("Clash Verge"\)/, '.set_title("' + product + '")'],
  [
    / *\.plugin\(\n +tauri_plugin_updater::Builder::new\(\)[\s\S]*?\.build\(\),\n +\)\n/,
  ],
)
edit(
  'src-tauri/src/utils/resolve/mod.rs',
  [/ {4}init_silent_updater\(\);\n/],
  [/fn init_silent_updater\(\) \{[\s\S]*?\n\}\n/],
)
edit('src-tauri/src/cmd/app.rs', [
  / {4}SilentUpdater::global\(\)\n +\.install_update\([\s\S]*?\n +\.stringify_err\(\)/,
  '    let _ = (app_handle, version, on_event);\n    Err("Application updates are disabled in this build.".into())',
])
edit('src-tauri/src/config/verge.rs', [
  /auto_check_update: Some\(true\)/,
  'auto_check_update: Some(false)',
])

write(
  'src/services/update.ts',
  "import type { Update } from '@tauri-apps/plugin-updater'\n\nexport const checkForUpdate = async (): Promise<Update | null> => null\n",
)
edit(
  'src/components/layout/layout-sidebar.tsx',
  [/import \{ UpdateButton \} from [^\n]+\n/],
  [/ +<UpdateButton [^\n]+\n/],
)
edit(
  'src/components/setting/setting-verge-basic.tsx',
  [/import \{ UpdateViewer \} from [^\n]+\n/],
  [/ {2}const updateRef = [^\n]+\n/],
  [/ +<UpdateViewer ref=\{updateRef\} \/>\n/],
)
edit(
  'src/components/setting/setting-verge-advanced.tsx',
  [/import \{ updateLastCheckTime \} from [^\n]+\n/],
  [/import \{ checkForUpdate as checkUpdate \} from [^\n]+\n/],
  [/import \{ UpdateViewer, type UpdateViewerRef \} from [^\n]+\n/],
  [/ {2}const updateRef = [^\n]+\n/],
  [/ {2}const onCheckUpdate = async [\s\S]*?\n {2}\}\n/],
  [/ +<UpdateViewer ref=\{updateRef\} \/>\n/],
  [
    / +<SettingItem\n +data-setting-target="settings.components.verge.advanced.fields.checkUpdates"[\s\S]*?\/>\n/,
  ],
)
edit(
  'src/components/setting/mods/misc-viewer.tsx',
  [
    / +<ListItem\n +data-setting-target="settings.modals.misc.fields.autoCheckUpdate"[\s\S]*?<\/ListItem>\n/,
  ],
  [/auto_check_update: values.autoCheckUpdate/, 'auto_check_update: false'],
)
edit(
  'src/components/setting/settings-catalog.ts',
  [/ +['"]settings.modals.misc.fields.autoCheckUpdate['"]:[^\n]+\n/],
  [/ +['"]settings.components.verge.advanced.fields.checkUpdates['"]:[^\n]+\n/],
)
edit(
  'src/components/home/system-info-card.tsx',
  [/import \{ useLockFn \} from 'ahooks'\n/],
  [/useCallback, useEffect, useMemo/, 'useCallback, useMemo'],
  [/import \{\n {2}useUpdate,[\s\S]*?from '@\/hooks\/use-update'\n/],
  [/ {2}const \{ checkUpdate: triggerCheckUpdate[^\n]+\n/],
  [/ {2}const lastCheckUpdateText = useMemo\([\s\S]*?triggerCheckUpdate\]\)\n/],
  [/ {2}const onCheckUpdate = useLockFn\([\s\S]*?\n {2}\}\)\n/],
  [
    / +<Stack direction="row"[^\n]*\n +<Typography [^\n]+\n +\{t\('home.components.systemInfo.fields.lastCheckUpdate'\)\}[\s\S]*?<\/Stack>\n +<Divider \/>\n/,
  ],
)
write('LANE_REVISION', git('rev-parse', 'HEAD') + '\n')
console.log('Staged ' + target + ' with manual app updates in ' + root)
