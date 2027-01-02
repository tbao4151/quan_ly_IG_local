import type { Conversation, InboxFolder } from '@/types'
import type { Storage } from './storage'
import { previewVersion } from './navigation'
import { hash } from './core'

type Entry = { row: Conversation; hint?: string; offset: number; at: number }
const lifetime = 24 * 3600000
const limit = 500

// A hint can retire an old preview. It is never a navigation credential.
// Only freshly verified numeric thread IDs survive a restart.
export class InboxIndex {
  private entries = new Map<string, Entry>()
  private accountKey = ''
  private signature = ''
  constructor(private storage: Storage) {}

  private restore(account: string) {
    const key = 'threads:' + hash(account.toLowerCase())
    if (this.accountKey === key) return
    this.entries.clear()
    this.accountKey = key
    for (const entry of this.storage.read<Entry[]>(key, [])) {
      if (Date.now() - entry.at < lifetime && /^\d{1,40}$/.test(entry.row.id))
        this.entries.set(entry.row.id, { ...entry, row: { ...entry.row, previewVersion: previewVersion(entry.row) } })
    }
  }

  merge(account: string, folder: InboxFolder, rows: Conversation[], hints: Record<string, string>, offset: number) {
    this.restore(account)
    const now = Date.now()
    const used = new Set(rows.map(row => row.id))
    const keys = new Map<string, number>()
    for (const row of rows) {
      const hint = hints[row.id]
      if (hint) keys.set(hint, (keys.get(hint) ?? 0) + 1)
    }
    for (const [id, entry] of this.entries) {
      if (now - entry.at > lifetime) this.entries.delete(id)
      else if (entry.row.folder === folder) entry.row = { ...entry.row, cached: true }
    }
    for (const row of rows) {
      const hint = hints[row.id]
      if (hint && keys.get(hint) === 1) {
        const older = [...this.entries.values()].filter(e => e.hint === hint && !used.has(e.row.id))
        if (older.length === 1 && older[0].row.readOnly) this.entries.delete(older[0].row.id)
      }
      this.entries.delete(row.id)
      this.entries.set(row.id, { row, hint, offset, at: now })
    }
    while (this.entries.size > limit) this.entries.delete(this.entries.keys().next().value!)
    // Do not persist previews, avatars, signed URLs or ephemeral button keys.
    const durable = [...this.entries.values()].filter(e => /^\d{1,40}$/.test(e.row.id))
      .map(({ row, at, offset }) => ({
        row: { id: row.id, displayName: row.displayName, folder: row.folder, cached: true,
          lastMessageAt: row.lastMessageAt, lastMessageDirection: 'unknown', lastMessagePreview: '',
          unread: row.unread, instagramUrl: '' }, offset, at: Math.floor(at / 3600000) * 3600000,
      }))
    const signature = hash(durable)
    if (this.signature !== signature) this.storage.write(this.accountKey, durable)
    this.signature = signature
  }

  offset(id: string) { return this.entries.get(id)?.offset }

  rows(folder: InboxFolder) {
    const rows = Array.from(this.entries.values()).filter(e => e.row.folder === folder).map(e => e.row)
    return [...rows.filter(r => !r.cached), ...rows.filter(r => r.cached)]
  }
}
