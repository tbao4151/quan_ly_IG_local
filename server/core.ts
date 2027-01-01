import { createHash } from 'node:crypto'
import { z } from 'zod'
import { isAppsScriptUrl, sheetId } from '@/domain/settingsRules'
import { NOTIFICATION_TYPES } from '@/domain/notificationRules'

export class SafeError extends Error {
  constructor(
    message: string,
    readonly status = 409,
  ) {
    super(message)
  }
}
export function ensure(value: unknown, message = 'Dữ liệu thay đổi. Hãy đồng bộ lại.'): asserts value {
  if (!value) throw new SafeError(message)
}
export const safeMessage = (error: unknown) =>
  error instanceof SafeError ? error.message : 'Thao tác thất bại. Kiểm tra kết nối và thử đồng bộ lại.'
export const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
export const iso = () => new Date().toISOString()
export const empty = z.strictObject({})
export const folder = z.enum(['primary', 'general', 'requests'])
export const threadId = z.string().regex(/^\d{1,40}$/)
export const orderId = z.string().regex(/^code:.{1,140}$/u)
export const sheetsSchema = z
  .strictObject({
    sheetUrl: z
      .string()
      .trim()
      .max(512)
      .refine((v) => !v || !!sheetId(v)),
    tabName: z
      .string()
      .trim()
      .max(100)
      .regex(/^[\p{L}\p{M}\d _.'()-]*$/u),
    appsScriptUrl: z
      .string()
      .trim()
      .max(320)
      .refine((v) => !v || isAppsScriptUrl(v)),
  })
  .refine((v) => !v.sheetUrl || !!v.tabName)
export const settingsSchema = z.strictObject({
  version: z.literal(1),
  instagramAccount: z
    .string()
    .regex(/^[\w.]{0,30}$/)
    .optional(),
  sheets: sheetsSchema,
  theme: z.enum(['light', 'dark', 'system']),
  speech: z.strictObject({
    enabled: z.boolean(),
    voiceURI: z.string().max(512),
    volume: z.number().min(0).max(1),
    rate: z.number().min(0.5).max(2),
    readMessageContent: z.boolean(),
  }),
  reminders: z.strictObject({
    unansweredMinutes: z.int().min(1).max(240),
    deliveryReminderMinutes: z.array(z.int().min(1).max(1440)).min(1).max(32),
  }),
  notificationTypes: z.record(
    z.enum(NOTIFICATION_TYPES),
    z.strictObject({ notify: z.boolean(), speak: z.boolean() }),
  ),
})
export const changeSchema = z.strictObject({
  id: orderId,
  version: z.string().length(64),
  field: z.enum(['packed', 'status']),
  value: z.union([z.boolean(), z.string().min(1).max(150)]),
})
export const commandSchema = z
  .strictObject({
    key: z.uuid(),
    id: threadId,
    source: folder,
    name: z.string().min(1).max(180),
    action: z.enum(['open', 'focus', 'send', 'unread', 'accept', 'general', 'primary', 'deposit']),
    text: z.string().trim().min(1).max(2000).optional(),
    image: z.string().max(4200000).optional(),
    order: z.strictObject({ id: orderId, version: z.string().length(64) }).optional(),
  })
  .refine(
    (c) =>
      (c.action === 'deposit') === !!c.order &&
      (c.action === 'send' ? !!c.text !== !!c.image : !c.text && !c.image),
  )
export type Command = z.infer<typeof commandSchema>
export type Change = z.infer<typeof changeSchema>
export type Topic =
  | 'settings.updated'
  | 'orders.synced'
  | 'browser.status.changed'
  | 'conversation.updated'
  | 'notification.updated'
  | 'message.send.started'
export type Publish = (topic: Topic, payload?: unknown) => void
