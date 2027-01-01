import type { AppServices } from '../interfaces'
import { MockInboxService } from './MockInboxService'
import { MockGoogleSheetsService } from './MockGoogleSheetsService'
import { SheetOrderService } from './SheetOrderService'
import { MockBrowserAgentService } from './MockBrowserAgentService'
import { LocalNotificationService, LocalSettingsService, WebSpeechService } from './localServices'

export interface MockServices extends AppServices {
  inbox: MockInboxService
  sheets: MockGoogleSheetsService
  browserAgent: MockBrowserAgentService
}

export function createMockServices(now?: Date): MockServices {
  const sheets = new MockGoogleSheetsService(now)
  return {
    inbox: new MockInboxService(now),
    sheets,
    orders: new SheetOrderService(sheets),
    browserAgent: new MockBrowserAgentService(),
    notifications: new LocalNotificationService(),
    speech: new WebSpeechService(),
    settings: new LocalSettingsService(),
    isMock: true,
  }
}

export { MockInboxService, MockGoogleSheetsService, SheetOrderService, MockBrowserAgentService }
export { LocalNotificationService, LocalSettingsService, WebSpeechService, STORAGE_KEYS } from './localServices'
