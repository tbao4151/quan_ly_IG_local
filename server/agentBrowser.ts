import { chromium } from 'playwright'

import { instagram } from './instagram'

export const inboxUrl = instagram + '/direct/inbox/'
export const requestsUrl = instagram + '/direct/requests/'

export function launchAgentBrowser(profile: string, dock = false) {
  // Playwright's default switches also disable popup blocking, HTTPS upgrades
  // and self-XSS warnings. Supply only the switches needed for a local pipe.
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
      inboxUrl, inboxUrl, requestsUrl,
    ],
    headless: false,
    viewport: null,
    acceptDownloads: false,
    timeout: 20000,
  })
}
