import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
}

// Only accept an existing Chrome directory whose primary account still matches.
// Never pass a path, email address or arbitrary Chrome switches from settings.
export function resolveChromeProfile(localAppData: string): string {
  const settings = join(localAppData, 'FlowerCRM', 'config', 'chrome.json')
  if (!existsSync(settings)) return 'isolated'

  const { profileDirectory, accountEmail } = readJson<{ profileDirectory: unknown; accountEmail: unknown }>(settings)
  if (
    typeof profileDirectory !== 'string' ||
    !/^(Default|Profile [1-9]\d{0,8})$/.test(profileDirectory) ||
    typeof accountEmail !== 'string' ||
    !accountEmail.trim()
  ) {
    throw new Error('Invalid Chrome profile settings')
  }

  const root = join(localAppData, 'Google', 'Chrome', 'User Data')
  type ChromeState = { profile: { info_cache: Record<string, { user_name?: unknown }> } }
  const account = readJson<ChromeState>(join(root, 'Local State')).profile.info_cache[profileDirectory]?.user_name
  if (
    typeof account !== 'string' ||
    account.toLowerCase() !== accountEmail.trim().toLowerCase() ||
    !existsSync(join(root, profileDirectory, 'Preferences'))
  ) {
    throw new Error('Chrome profile unavailable or account changed')
  }
  return profileDirectory
}
