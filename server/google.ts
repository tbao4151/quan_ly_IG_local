import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { setTimeout as wait } from 'node:timers/promises'
import { JWT } from 'google-auth-library'
import { z } from 'zod'
import { SafeError, ensure } from './core'
import { sheetId } from '@/domain/settingsRules'
import type { SheetsSettings } from '@/types'

const run = promisify(execFile)
const scope = 'https://www.googleapis.com/auth/spreadsheets'
export function windowsCredential() {
  let client: JWT | undefined
  return async (refresh = false) => {
    if (refresh) client = undefined
    if (!client) {
      try {
        if (!existsSync(join(process.env.LOCALAPPDATA ?? '', 'FlowerCRM', 'config', 'google.dpapi')))
          throw new Error()
        const { stdout } = await run(
          'powershell.exe',
          [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            String.raw`
          $ErrorActionPreference='Stop'
          Add-Type -AssemblyName System.Security
          $bytes=[IO.File]::ReadAllBytes((Join-Path $env:LOCALAPPDATA 'FlowerCRM\config\google.dpapi'))
          [Console]::Write([Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect($bytes,$null,'CurrentUser')))
        `,
          ],
          { windowsHide: true, timeout: 6000 },
        )
        const { client_email, private_key } = z
          .object({
            type: z.literal('service_account'),
            client_email: z.email(),
            private_key: z.string().min(100),
          })
          .parse(JSON.parse(stdout))
        client = new JWT({ email: client_email, key: private_key, scopes: [scope] })
      } catch {
        throw new SafeError('Thiếu khóa Google hoặc Windows không mở được khóa. Xem GOOGLE_SHEETS_SETUP.md.')
      }
    }
    try {
      const token = (await client.getAccessToken()).token
      ensure(token)
      return token
    } catch {
      throw new SafeError('Không xác thực được Google. Kiểm tra khóa, đồng hồ và mạng.')
    }
  }
}

export class GoogleGrid {
  constructor(
    private token = windowsCredential(),
    private http = fetch,
    private delay = 500,
  ) {}
  private async request(config: SheetsSettings, suffix: string, body?: object) {
    const id = sheetId(config.sheetUrl)
    ensure(id && config.tabName, 'Chưa cấu hình Google Sheets.')
    const url = 'https://sheets.googleapis.com/v4/spreadsheets/' + id + suffix
    let renew = false
    for (let attempt = 0; attempt < 3; attempt++) {
      const token = await this.token(renew)
      renew = false
      const response = await this.http(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(9000),
        method: body ? 'PUT' : 'GET',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      }).catch(() => null)
      if (response?.ok) return response.json() as Promise<unknown>
      const code = response?.status ?? 0
      await response?.body?.cancel()
      if (!body && code === 401 && attempt === 0) {
        renew = true
        continue
      }
      if (!body && (!code || code === 429 || code >= 500) && attempt < 2) {
        await wait(this.delay * 2 ** attempt)
        continue
      }
      throw new SafeError(
        code === 400
          ? 'Kiểm tra lại tên tab Google Sheets.'
          : [401, 403, 404].includes(code)
            ? 'Kiểm tra quyền Google Sheets và đường dẫn.'
            : code === 429
              ? 'Đã đạt giới hạn Google Sheets. Chờ đồng bộ lại.'
              : 'Không có phản hồi từ Sheets. Kiểm tra lại trước khi thao tác.',
      )
    }
    throw new SafeError('Lỗi đọc Google Sheets.')
  }
  read(config: SheetsSettings) {
    const params = new URLSearchParams({
      ranges: "'" + config.tabName.replaceAll("'", "''") + "'!A2:W",
      fields:
        'sheets(properties(title),merges,data(startRow,rowData(values(formattedValue,effectiveValue,userEnteredValue(formulaValue),dataValidation(condition)))))',
    })
    return this.request(config, '?' + params)
  }
  async write(config: SheetsSettings, cell: string, value: string | boolean) {
    const prefix = "'" + config.tabName.replaceAll("'", "''") + "'!"
    const address = cell.slice(prefix.length)
    ensure(cell.startsWith(prefix) && /^[BD][1-9]\d*$/.test(address) && Number(address.slice(1)) >= 3)
    ensure(address[0] === 'B' ? typeof value === 'boolean' : typeof value === 'string')
    await this.request(config, '/values/' + encodeURIComponent(cell) + '?valueInputOption=RAW', {
      values: [[value]],
    })
  }
}
