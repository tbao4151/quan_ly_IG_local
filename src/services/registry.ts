/**
 * Composition root for services. UI code must obtain services only through `getServices()`.
 *
 * To plug in the real backend, Codex implements the interfaces in ../interfaces and
 * returns them from `createServices()` (keep the mock implementation for tests/dev).
 */
import type { AppServices } from './interfaces'
import { createMockServices } from './mock'

let current: AppServices | null = null

function createServices(): AppServices {
  return createMockServices()
}

export function getServices(): AppServices {
  if (!current) current = createServices()
  return current
}

/** Replaces the active services (used by tests and, later, by the real backend bootstrap). */
export function setServices(services: AppServices): void {
  current = services
}
