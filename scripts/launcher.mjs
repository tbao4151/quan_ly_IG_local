import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { createHash } from 'node:crypto'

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
// Only address the dedicated CRM app window. Never terminate Chrome by executable name.
function appWindow(operation) {
  const script = String.raw`
   $target='--user-data-dir='+ (Join-Path $env:LOCALAPPDATA 'FlowerCRM\ui-profile')
   $owned=Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object {
     $_.CommandLine -and $_.CommandLine.Contains($target) -and $_.CommandLine.Contains('--app=http://127.0.0.1:5173') -and !$_.CommandLine.Contains('--type=')
   }
   foreach($item in $owned){
     $window=Get-Process -Id $item.ProcessId -ErrorAction SilentlyContinue
     if($window.MainWindowHandle -ne 0){
       if($env:FLOWER_WINDOW_OP -eq 'close'){[void]$window.CloseMainWindow()}
       else{[void](New-Object -ComObject WScript.Shell).AppActivate($item.ProcessId)}
       exit 0
     }
   }
   exit 1`
  return (
    spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      windowsHide: true,
      stdio: 'ignore',
      timeout: 6000,
      env: { ...process.env, FLOWER_WINDOW_OP: operation },
    }).status === 0
  )
}
function launch(exe, args, windowsHide) {
  const child = spawn(exe, args, { detached: true, stdio: 'ignore', windowsHide })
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
    appWindow('close')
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
  if (mode === '--check') {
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
  if (mode !== '--start') fail('Tham so khong hop le.')
  const current = await running()
  if (!current) {
    launch(process.execPath, ['dist-ssr/main.js'], true)
    for (let i = 0; i < 100; i++) {
      await wait(250)
      if (await running()) break
    }
    if (!(await running())) fail('Backend khong san sang. Xem %LOCALAPPDATA%\\FlowerCRM\\logs.')
  }
  if (!current || !appWindow('focus')) {
    launch(
      chrome,
      [
        '--user-data-dir=' + join(directory, 'ui-profile'),
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-mode',
        '--app=' + url,
        '--start-maximized',
      ],
      false,
    )
  }
  info(current ? 'Da dung lai backend hien co.' : 'Backend san sang.')
}
run().catch(() => fail('Khong the xac minh moi truong. Kiem tra cong 5173 va quyen thu muc FlowerCRM.'))
