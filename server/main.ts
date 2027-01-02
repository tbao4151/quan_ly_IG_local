import { createServer } from 'node:net'
import { mkdirSync, writeFileSync, appendFileSync, existsSync, statSync, renameSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'
import type { NavigationReport } from './navigationTrace'
import { application } from './application'

process.env.TZ = 'Asia/Ho_Chi_Minh'
const directory = join(process.env.LOCALAPPDATA!, 'FlowerCRM')
const logs = join(directory, 'logs')
mkdirSync(logs, { recursive: true })
const lock = createServer((socket) => socket.destroy())
const instance = join(directory, 'instance.json')
const log = (code: string, navigation?: NavigationReport) => {
  try {
    const file = join(logs, 'service.log')
    if (existsSync(file) && statSync(file).size > 512 * 1024) renameSync(file, file + '.1')
    for (const name of [file, file + '.1']) {
      if (existsSync(name) && Date.now() - statSync(name).mtimeMs > 14 * 86400000) rmSync(name)
    }
    appendFileSync(file, JSON.stringify({ at: new Date().toISOString(), component: 'runtime', code, navigation }) + '\n')
  } catch {
    /* Logging failure must not expose response bodies or prevent shutdown. */
  }
}
const startupFailure = () => {
  log('startup_error')
  process.exitCode = 1
  lock.close()
}
lock.once('error', () => {
  process.exitCode = 1
})
lock.listen(String.raw`\\.\pipe\flower-crm-5173`, async () => {
  const control = randomBytes(32).toString('hex')
  try {
    const service = application({
      directory,
      root: resolve('dist'),
      port: 5173,
      control,
      log(code, navigation) {
        log(code, navigation)
        if (code === 'stopped') {
          try {
            rmSync(instance, { force: true })
          } finally {
            lock.close()
          }
        }
      },
    })
    for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void service.stop())
    try {
      await service.app.listen({ host: '127.0.0.1', port: 5173 })
      writeFileSync(instance, JSON.stringify({ pid: process.pid, control }), { mode: 0o600 })
      log('ready')
      await service.start()
    } catch {
      log('listen_error')
      await service.stop()
    }
  } catch {
    startupFailure()
  }
})
