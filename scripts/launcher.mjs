import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { createHash } from 'node:crypto'
import { resolveChromeProfile } from './chrome-profile.ts'

const directory = join(process.env.LOCALAPPDATA, 'FlowerCRM')
const instance = join(directory, 'instance.json')
const chrome = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
  .filter(Boolean)
  .map((p) => join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'))
  .find((p) => existsSync(p))
const url = 'http://127.0.0.1:5173'
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const mode = process.argv[2]
const fail = (message) => {
  process.stderr.write('[LOI] ' + message + '\n')
  process.exit(1)
}
const info = (message) => process.stdout.write('[Flower CRM] ' + message + '\n')
function built() {
  const bundles = ['dist/index.html', 'dist-ssr/main.js']
  if (bundles.some((path) => !existsSync(path))) return false
  const stamp = Math.min(...bundles.map((path) => statSync(path).mtimeMs))
  const files = ['index.html', 'package-lock.json', 'package.json', 'tsconfig.json', 'vite.config.ts']
  for (const dir of ['src', 'server', 'public'])
    for (const f of readdirSync(dir, { recursive: true })) files.push(join(dir, f))
  return (
    files.every((file) => statSync(file).mtimeMs <= stamp) &&
    Array.from(readFileSync('dist/index.html', 'utf8').matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)).every((m) =>
      existsSync(join('dist', m[1])),
    )
  )
}
async function running() {
  let response
  try {
    response = await fetch(url + '/health', { signal: AbortSignal.timeout(1200), redirect: 'error' })
  } catch (err) {
    if (err.cause?.code === 'ECONNREFUSED') return false
    fail('Khong xac minh duoc cong 5173.')
  }
  const health = await response.json().catch(() => null)
  const expected = existsSync(instance) && read(instance)
  if (
    !expected ||
    health?.app !== 'FlowerCRM' ||
    health.pid !== expected.pid ||
    health.proof !== createHash('sha256').update(expected.control).digest('hex')
  )
    fail('Cong 5173 dang duoc su dung. Khong dung tien trinh khac.')
  return expected
}
function appWindow(action, profile) {
  const args = [
    '-NoProfile', '-NonInteractive', '-File', 'scripts/chrome-window.ps1',
    '-Action', action, '-ChromePath', chrome,
  ]
  if (profile) args.push('-ProfileDirectory', profile)
  const result = spawnSync('powershell.exe', args, { windowsHide: true, timeout: 35000 })
  if (result.status !== 0) fail('Khong the dieu khien cua so CRM. Kiem tra Chrome va quyen chay PowerShell.')
}
function launchBackend() {
  const child = spawn(process.execPath, ['dist-ssr/main.js'], {
    detached: true, stdio: 'ignore', windowsHide: true,
    env: { ...process.env, FLOWER_NATIVE: mode === '--separate' ? 'separate' : 'dock' },
  })
  child.on('error', () => fail('Khong the khoi dong tien trinh.'))
  child.unref()
}
async function run() {
  if (mode === '--stop') {
    const current = await running()
    if (current) {
      const response = await fetch(url + '/stop', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(4000),
        headers: { 'X-Flower-Control': current.control, 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (!response.ok) fail('Khong the dung backend.')
      for (let i = 0; i < 150 && existsSync(instance); i++) await wait(300)
      if (existsSync(instance)) fail('Backend van dang dong. Vui long kiem tra lai.')
    }
    if (chrome) appWindow('close')
    info('Da dung.')
    return
  }
  if (!chrome) fail('Can Google Chrome tren Windows.')
  if (mode === '--dependencies') {
    const lock = read('package-lock.json').packages
    for (const name of [...Object.keys(lock[''].dependencies), ...Object.keys(lock[''].devDependencies)]) {
      const p = 'node_modules/' + name
      if (!existsSync(p + '/package.json') || read(p + '/package.json').version !== lock[p].version)
        process.exit(2)
    }
    return
  }
  if (mode === '--build-needed') process.exit(built() ? 0 : 2)
  let profile
  try {
    profile = resolveChromeProfile(process.env.LOCALAPPDATA)
  } catch {
    fail('Khong xac minh duoc ho so Chrome. Kiem tra %LOCALAPPDATA%\\FlowerCRM\\config\\chrome.json.')
  }
  if (mode === '--check') {
    info('Chrome App Mode: ' + profile + '. Instagram Agent: browser-profile.')
    info('Node ' + process.version + ', Chrome, npm va dependencies san sang.')
    info(built() ? 'Build san sang.' : 'Se build khi khoi dong.')
    info(
      existsSync(join(directory, 'config', 'google.dpapi'))
        ? 'Da co file DPAPI, chua kiem tra quyen doc.'
        : 'Chua cap quyen Google Sheets.',
    )
    info((await running()) ? 'Backend dang chay.' : 'Cong 5173 san sang.')
    return
  }
  if (mode !== '--start' && mode !== '--separate') fail('Tham so khong hop le.')
  const current = await running()
  if (current && mode === '--separate') fail('Hay chay run.bat --stop truoc khi doi che do.')
  if (!current) {
    launchBackend()
    for (let i = 0; i < 100; i++) {
      await wait(250)
      if (await running()) break
    }
    if (!(await running())) fail('Backend khong san sang. Xem %LOCALAPPDATA%\\FlowerCRM\\logs.')
  }
  appWindow('show', profile)
  info(current ? 'Da dung lai backend hien co.' : 'Backend san sang.')
}
run().catch(() => fail('Khong the xac minh moi truong. Kiem tra cong 5173 va quyen thu muc FlowerCRM.'))
