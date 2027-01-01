import { chromium } from 'playwright'

export const instagram = 'https://www.instagram.com'

export const inboxUrl = instagram + '/direct/inbox/'
export const requestsUrl = instagram + '/direct/requests/'

export function launchAgentBrowser(profile: string, dock = false) {
  // Playwright's default switches also disable popup blocking, HTTPS upgrades
  // and self-XSS warnings. Supply only the switches needed for a local pipe.
  return launchChrome(profile, dock, [inboxUrl, inboxUrl, requestsUrl])
}

export function launchProbeBrowser(profile: string) {
  return launchChrome(profile, false, ['data:text/html,local-probe'])
}

function launchChrome(profile: string, dock: boolean, urls: string[]) {
  return chromium.launchPersistentContext(profile, {
    channel: 'chrome',
    chromiumSandbox: true,
    ignoreDefaultArgs: true,
    args: [
      '--user-data-dir=' + profile,
      '--profile-directory=Default',
      '--remote-debugging-pipe',
      '--enable-automation',
      '--no-first-run',
      '--no-default-browser-check',
      ...(dock ? ['--start-minimized'] : []),
      ...urls,
    ],
    headless: false,
    viewport: null,
    acceptDownloads: false,
    timeout: 20000,
  })
}
