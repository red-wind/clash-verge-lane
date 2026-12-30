import assert from 'node:assert/strict'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, get } from 'node:http'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { promisify } from 'node:util'

const loopback = '127.0.0.1'
const mihomo = resolve(process.argv[2])
const curl = process.platform === 'win32' ? 'curl.exe' : 'curl'

async function listen(server) {
  server.listen(0, loopback)
  await once(server, 'listening')
  return server.address().port
}

async function waitForCore(core, port) {
  await once(core, 'spawn')
  const deadline = Date.now() + 10000
  while (Date.now() < deadline && core.exitCode === null) {
    const socket = connect(port, loopback)
    try {
      await once(socket, 'connect')
      return
    } catch (error) {
      if (error.code !== 'ECONNREFUSED') throw error
      await wait(100)
    } finally {
      socket.destroy()
    }
  }
  throw new Error('Mihomo did not start')
}

async function checkRoutes(port, origin) {
  const proxy = 'http://' + loopback + ':' + port
  const address = (host) => 'http://' + host + ':' + origin + '/'
  for (const [host, expected] of [
    ['proxy.lane.test', 'proxy'],
    ['site.cn.test', 'direct'],
    [loopback, 'direct'],
  ]) {
    const { stdout } = await promisify(execFile)(
      curl,
      [
        '-q',
        '--silent',
        '--show-error',
        '--max-time',
        '5',
        '--noproxy',
        '',
        '--proxy',
        proxy,
        address(host),
      ],
      { windowsHide: true },
    )
    assert.equal(stdout, expected, 'Selected application requesting ' + host)
  }

  const url = address('proxy.lane.test')
  const request = get(proxy, {
    path: url,
    headers: { host: new URL(url).host },
    agent: false,
    signal: AbortSignal.timeout(5000),
  })
  const [response] = await once(request, 'response')
  let body = ''
  for await (const chunk of response) body += chunk
  assert.equal(body, 'direct', 'Unselected application requesting ' + url)
}

const direct = createServer((_, res) => res.end('direct'))
const proxy = createServer((_, res) => res.end('proxy'))
proxy.on('connect', (_, socket) => {
  socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
  proxy.emit('connection', socket)
})

const dir = mkdtempSync(join(tmpdir(), 'lane-routing-'))
try {
  const origin = await listen(direct)
  const upstream = await listen(proxy)
  const reservation = createServer()
  const port = await listen(reservation)
  try {
    const config = {
      'mixed-port': port,
      'allow-lan': false,
      'find-process-mode': 'always',
      mode: 'rule',
      tun: { enable: false },
      hosts: { 'proxy.lane.test': loopback, 'site.cn.test': loopback },
      proxies: [
        { name: 'Local', type: 'http', server: loopback, port: upstream },
      ],
      'proxy-groups': [
        { name: 'NewGroup', type: 'select', proxies: ['Local'] },
      ],
      rules: [
        'DOMAIN-SUFFIX,cn.test,DIRECT',
        'DOMAIN-SUFFIX,test,NewGroup',
        'IP-CIDR,127.0.0.0/8,DIRECT,no-resolve',
        'MATCH,NewGroup',
      ],
    }
    const rendered = execFileSync(
      'cargo',
      [
        'run',
        '--quiet',
        '--locked',
        '-p',
        'clash-verge-config-render',
        '--example',
        'lane-routing',
      ],
      { input: JSON.stringify(config) },
    )
    writeFileSync(join(dir, 'config.yaml'), rendered)
    execFileSync(mihomo, ['-d', dir, '-t'], {
      stdio: 'inherit',
      timeout: 10000,
    })
  } finally {
    reservation.close()
  }
  const core = spawn(mihomo, ['-d', dir], {
    stdio: 'inherit',
    windowsHide: true,
  })
  try {
    await waitForCore(core, port)
    await checkRoutes(port, origin)
    console.log('Verified app routing after a profile switch')
  } finally {
    if (core.kill()) await once(core, 'close')
  }
} finally {
  direct.close()
  proxy.close()
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
}
