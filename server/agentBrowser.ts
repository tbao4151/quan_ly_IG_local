import { chromium } from 'playwright'

export function launchAgentBrowser(profile: string) {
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
      'about:blank',
    ],
    headless: false,
    viewport: null,
    acceptDownloads: false,
    timeout: 20000,
  })
}
