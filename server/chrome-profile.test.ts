// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { resolveChromeProfile } from '../scripts/chrome-profile'

let root: string
let config: string
let chrome: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'flower-profile-'))
  config = join(root, 'FlowerCRM', 'config', 'chrome.json')
  chrome = join(root, 'Google', 'Chrome', 'User Data')
  mkdirSync(join(root, 'FlowerCRM', 'config'), { recursive: true })
  mkdirSync(join(chrome, 'Profile 12'), { recursive: true })
  writeFileSync(join(chrome, 'Local State'), JSON.stringify({
    profile: { info_cache: { 'Profile 12': { user_name: 'shop@example.test' } } },
  }))
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

function configure(profileDirectory: string, accountEmail = 'SHOP@example.test') {
  writeFileSync(config, '\uFEFF' + JSON.stringify({ profileDirectory, accountEmail }))
}

it('keeps the dedicated UI profile on machines without local settings', () => {
  expect(resolveChromeProfile(root)).toBe('isolated')
})

it('requires both the Chrome account match and an existing profile', () => {
  configure('Profile 12')
  expect(() => resolveChromeProfile(root)).toThrow()
  writeFileSync(join(chrome, 'Profile 12', 'Preferences'), '{}')
  expect(resolveChromeProfile(root)).toBe('Profile 12')
  configure('Profile 12', 'other@example.test')
  expect(() => resolveChromeProfile(root)).toThrow()
})

it.each(['../browser-profile', 'Default --incognito', 'Profile 12"', '', 'Guest Profile'])(
  'rejects an invalid directory %s before launching Chrome',
  (profile) => {
    configure(profile)
    expect(() => resolveChromeProfile(root)).toThrow('Invalid Chrome profile settings')
  },
)
