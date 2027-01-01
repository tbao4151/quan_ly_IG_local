/**
 * Service contracts between the UI and the (future) backend.
 *
 * The UI only talks to these interfaces through `getServices()` (src/services/registry.ts).
 * Phase 1 ships mock implementations in src/services/mock. Codex replaces them with real
 * implementations (Chrome Browser Agent + Google Sheets) without touching UI components.
 *
 * Transport (HTTP, WebSocket, IPC...) and backend framework are intentionally NOT decided here.
 */
import type {
  AgentSourceState,
  AppNotification,
  AppSettings,
  Conversation,
  InboxEvent,
  InboxFolder,
  Message,
  Order,
  OrderStatus,
  OutgoingMessageInput,
  SheetRow,
  SheetsConnectionState,
  SheetsSettings,
  VoiceOption,
} from '@/types'

export type Unsubscribe = () => void

/**
 * Instagram Direct inbox, operated through the Chrome Browser Agent (real Instagram web UI).
 * MUST NOT use Instagram Graph API, Meta API or private APIs.
 */
export interface InboxService {
  listConversations(): Promise<Conversation[]>
  getMessages(conversationId: string): Promise<Message[]>
  /** Types and sends the message in the Instagram thread (Enter in the Instagram composer). */
  sendMessage(conversationId: string, input: OutgoingMessageInput): Promise<Message>
  /** Opening the thread in Instagram marks it as read. */
  markAsRead(conversationId: string): Promise<Conversation>
  /** Calls Instagram's native "Mark as unread" on the thread (not a CRM-only label). */
  markAsUnread(conversationId: string): Promise<Conversation>
  /** Accept a message request: Requests -> Primary. */
  acceptRequest(conversationId: string): Promise<Conversation>
  /** Move thread Primary -> General. */
  moveToGeneral(conversationId: string, order?: Order): Promise<Conversation>
  /** Move thread General -> Primary. */
  moveToPrimary(conversationId: string): Promise<Conversation>
  /** Real-time events detected by the Browser Agent (new messages, folder changes...). */
  subscribe(listener: (event: InboxEvent) => void): Unsubscribe
}

/** Low-level Google Sheets access. Must never rewrite formulas, formats, dropdowns or merged cells. */
export interface GoogleSheetsService {
  testConnection(config: SheetsSettings): Promise<SheetsConnectionState>
  /** Reads header + data rows of the configured tab (row 2 = header, data from row 3). */
  readRows(): Promise<SheetRow[]>
  /** Writes a single cell value (only B "Gói" and D "Tình trạng" are written by the app). */
  writeCell(rowNumber: number, column: 'B' | 'D', value: string | boolean): Promise<void>
  /** Values of the "Tình trạng" dropdown (data validation) on the sheet. */
  readStatusOptions(): Promise<OrderStatus[]>
  getLastSyncAt(): string | null
}

/** Domain-level order access built on top of GoogleSheetsService + sheet mapping. */
export interface OrderService {
  /** All orders (the sheet is the only order database). */
  listOrders(): Promise<Order[]>
  /** Re-reads Google Sheets. */
  sync(): Promise<{ orders: Order[]; syncedAt: string }>
  getStatusOptions(): Promise<OrderStatus[]>
  updateStatus(orderId: string, status: OrderStatus, order?: Order): Promise<Order>
  setPacked(orderId: string, packed: boolean, order?: Order): Promise<Order>
}

/** State of the Chrome Browser Agent and its 3 Instagram tabs. */
export interface BrowserAgentService {
  getStatuses(): Promise<AgentSourceState[]>
  reconnect(source: InboxFolder): Promise<AgentSourceState>
  subscribe(listener: (state: AgentSourceState) => void): Unsubscribe
  /** Brings the Instagram tab to front and opens the thread URL. */
  openThread(conversation: Conversation): Promise<void>
  /** Opens an external URL (e.g. Google Apps Script create-order Web App) in Chrome. */
  openExternal(url: string): Promise<void>
}

/** Local persistence of notification history and reminder de-duplication keys. */
export interface NotificationService {
  load(): Promise<{ items: AppNotification[]; firedKeys: string[] }>
  save(state: { items: AppNotification[]; firedKeys: string[] }): Promise<void>
}

export interface SpeakOptions {
  voiceURI?: string
  volume?: number
  rate?: number
}

export interface SpeechService {
  isSupported(): boolean
  getVoices(): Promise<VoiceOption[]>
  speak(text: string, options?: SpeakOptions): Promise<void>
  cancel(): void
}

/** Local application settings (stored on this machine only). */
export interface SettingsService {
  load(): AppSettings
  save(settings: AppSettings): Promise<AppSettings>
  /** Local-only UI metadata: manual conversation -> order links chosen by the user. */
  loadManualLinks(): Record<string, string>
  saveManualLinks(links: Record<string, string>): void | Promise<void>
}

export interface AppServices {
  live?: import('../live').Live
  inbox: InboxService
  orders: OrderService
  sheets: GoogleSheetsService
  browserAgent: BrowserAgentService
  notifications: NotificationService
  speech: SpeechService
  settings: SettingsService
  /** True while mock implementations are in use (UI shows "Mô phỏng" and never claims a real connection). */
  isMock: boolean
}
