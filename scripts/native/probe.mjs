// Windows-only, disposable profiles. No production URLs, browser state or clipboard contents.
import { launchProbeBrowser } from '../../server/agentBrowser.ts'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { once } from 'node:events'

const run = randomUUID()
const contexts = []
async function open(name) {
  const context = await launchProbeBrowser(resolve('.tmp', 'window-' + run, name))
  contexts.push(context)
  const page = context.pages()[0] ?? await context.newPage()
  page.setDefaultTimeout(2500)
  await page.setContent('<title>CRM local test</title><textarea></textarea><input type=file><div style="height:2400px"></div>')
  return page
}
async function input(p) {
  const editor = p.locator('textarea')
  await editor.fill('')
  await editor.click()
  await p.keyboard.insertText('Hoa hồng Đà Lạt')
  await p.keyboard.press('Shift+Enter')
  await p.keyboard.press('Enter')
  const text = (await editor.inputValue()).endsWith('Hoa hồng Đà Lạt\n\n')
  await p.keyboard.press('Control+a')
  const selected = await editor.evaluate(el => el.selectionEnd === el.value.length && !el.selectionStart)
  await p.evaluate(() => {
    window.events = []
    for (const e of ['copy','paste']) document.addEventListener(e, ev => { ev.preventDefault(); window.events.push(e) }, {once:true})
  })
  await p.keyboard.press('Control+c')
  await p.keyboard.press('Control+v')
  const clipboard = await p.evaluate(() => window.events.join(','))
  const chooser = p.waitForEvent('filechooser')
  await p.locator('input').click()
  await (await chooser).setFiles({name:'local.txt',mimeType:'text/plain',buffer:Buffer.from('local')})
  await p.mouse.move(220,150)
  await p.mouse.wheel(0,240)
  await wait(250)
  const scrolled = await p.evaluate(() => window.scrollY > 0)
  await p.evaluate(() => window.scrollTo(0,0))
  return {text,selected,clipboard,scrolled,file:await p.locator('input').evaluate(el=>el.files.length===1)}
}
let child
try {
  const host = await open('host'), guest = await open('guest')
  child = spawn('powershell.exe',['-NoProfile','-NonInteractive','-File','scripts/native/probe.ps1','-Run',run],
    {windowsHide:true,stdio:['pipe','pipe','inherit']})
  const lines = createInterface({input:child.stdout})[Symbol.asyncIterator]()
  if ((await lines.next()).value !== 'ready') throw Error('probe unavailable')
  const command = async op => {
    child.stdin.write(op+'\n')
    const line = await lines.next()
    if (line.done) throw Error('probe stopped')
    const r = JSON.parse(line.value)
    console.log(op,JSON.stringify(r))
    return r
  }
  for (const mode of ['dock','embed']) {
    try {
      await host.bringToFront()
      await command('max')
      await command(mode)
      await command('place 310 200 560 470')
      await command('place 420 180 800 700')
      if (mode === 'dock') {
        for (const [width, height] of [[720, 530], [890, 640], [800, 700]]) {
          const geometry = await command('clip ' + width + ' ' + height)
          if (!geometry.clipped || !geometry.visible || geometry.toolbarHit) process.exitCode = 1
        }
      }
      const checks = await input(guest)
      console.log(mode, checks)
      if (!checks.text || !checks.selected || !checks.scrolled || !checks.file || checks.clipboard !== 'copy,paste') process.exitCode=1
      await host.bringToFront()
      await host.locator('textarea').click()
      await command('host-focus')
      await command('place 420 180 800 700')
      await command('restore')
      await command('move')
      await command('place 250 180 680 470')
      await command('min')
      if (mode==='dock') await command('hide')
      await command('restore')
      await command('place 250 180 680 470')
      await guest.bringToFront()
      await command('guest-focus')
    } catch(e) { console.log(mode,e.name,e.message.slice(0,120)); process.exitCode=1 }
    await command('reset')
  }
} finally {
  if(child && child.exitCode===null) {
    const exit=once(child,'exit')
    child.stdin.end('exit\n')
    await exit
  }
  for (const context of contexts.reverse()) await context.close()
}
