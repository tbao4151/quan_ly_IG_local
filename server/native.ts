import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { createInterface } from 'node:readline'
import { once } from 'node:events'
import { z } from 'zod'

const pixel = z.int().min(0).max(32768)
export const placement = z.union([
  z.strictObject({ mode: z.enum(['hide', 'detach']) }),
  z.strictObject({
    mode: z.literal('place'), x: pixel, y: pixel, width: pixel, height: pixel,
    viewportWidth: pixel, viewportHeight: pixel,
  }).refine(r => r.x + r.width <= r.viewportWidth + 1 && r.y + r.height <= r.viewportHeight + 1 &&
    r.x >= 120 && r.y >= 15 && r.width > 0 && r.height > 0),
])
export type Placement = z.infer<typeof placement>
export type DockState = 'opening' | 'hidden' | 'small' | 'docked' | 'separate' | 'failed'

export class NativeWindow {
  private child?: ChildProcessWithoutNullStreams
  private state: DockState = 'opening'
  private failures = 0
  private nextStart = 0
  private closing?: Promise<void>
  constructor(private separate = false) {}

  private start() {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', 'scripts/native/dock.ps1'],
      { windowsHide: true, stdio: 'pipe' })
    this.child = child
    this.state = 'opening'
    child.stdin.on('error', () => child.stdin.destroy())
    child.stderr.resume()
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (this.child === child && (line === 'docked' || line === 'hidden' || line === 'small' || line === 'failed')) {
        this.state = line
        this.failures = 0
      }
    })
    child.once('error', () => { this.state = 'failed' })
    child.once('close', () => {
      if (this.child !== child) return
      this.child = undefined
      this.nextStart = Date.now() + 1500
      this.state = ++this.failures >= 3 ? 'failed' : 'opening'
    })
  }

  prepare() {
    if (!this.child && !this.closing && !this.separate) this.start()
  }

  async update(layout: Placement, ready: boolean): Promise<DockState> {
    if (layout.mode === 'detach' || this.separate) {
      await this.stop()
      return 'separate'
    }
    if (!ready || this.closing) {
      if (this.child?.stdin.writable) this.child.stdin.write('0 0 0 0 0 0\n')
      return 'opening'
    }
    if (!this.child && layout.mode === 'place' && Date.now() >= this.nextStart && this.failures < 3) this.start()
    const input = this.child?.stdin
    if (input?.writable && !input.writableNeedDrain) {
      const pixels = layout.mode === 'place'
        ? [layout.x, layout.y, layout.width, layout.height, layout.viewportWidth, layout.viewportHeight]
        : [0, 0, 0, 0, 0, 0]
      input.write(pixels.join(' ') + '\n')
    }
    return this.state
  }

  async stop() {
    if (this.closing) return this.closing
    const child = this.child
    this.child = undefined
    this.failures = 0
    this.state = 'opening'
    if (!child) return
    this.closing = once(child, 'close').then(() => {}, () => {})
    child.stdin.end()
    await this.closing
    this.closing = undefined
  }
}
