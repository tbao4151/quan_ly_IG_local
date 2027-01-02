import { randomUUID } from 'node:crypto'
import type { Conversation, InboxFolder } from '@/types'
import type { Storage } from './storage'
import { previewVersion } from './navigation'
import { hash } from './core'

const sources: InboxFolder[] = ['primary', 'general', 'requests']
type Entry = { row: Conversation; hint?: string; offset: number; thread?: string }
type Batch = { folder: InboxFolder; rows: Conversation[]; hints?: Record<string, string>; offset?: number }
const numeric = /^\d{1,40}$/
const accountKey = (account: string) => 'threads:' + hash(account.toLowerCase())

// Hints retire obsolete previews only. A remounted button always needs fresh DOM verification.
export class InboxIndex {
  private entries = new Map<string, Entry>()
  private key = ''
  private signature = ''
  private bytes = 0
  private lastScan = new Map<InboxFolder, string>()
  constructor(private storage: Storage) {}

  restore(account: string) {
    const key = accountKey(account)
    if (this.key === key) return
    this.key = key
    this.entries.clear()
    this.lastScan.clear()
    const saved = this.storage.read<Entry[]>(key, [])
    this.signature = hash(saved)
    this.bytes = this.storage.valueBytes(key)
    for (const entry of saved) {
      const { row, hint } = entry
      if (!numeric.test(row.id) && !(row.readOnly && hint)) continue
      const id = row.readOnly ? 'view:' + randomUUID() : row.id
      const restored = { ...row, id, cached: true }
      this.entries.set(id, { ...entry, row: { ...restored, previewVersion: previewVersion(restored) } })
    }
  }

  markCached(folder: InboxFolder) {
    this.lastScan.delete(folder)
    for (const entry of this.entries.values()) {
      if (entry.row.folder === folder && !entry.row.cached) entry.row = { ...entry.row, cached: true }
    }
  }

  private retire(id: string) {
    const old = this.entries.get(id)
    if (old) this.lastScan.delete(old.row.folder)
    this.entries.delete(id)
  }

  private upsert({ folder, rows, hints = {}, offset = 0 }: Batch, binding?: { thread: string; row: string }) {
    const used = new Set(rows.map(r => r.id))
    const byThread = new Map<string, string>()
    const byHint = new Map<string, Entry[]>()
    for (const entry of this.entries.values()) {
      if (entry.thread || numeric.test(entry.row.id)) byThread.set(entry.thread ?? entry.row.id, entry.row.id)
      if (entry.row.folder === folder && !entry.row.cached) entry.row = { ...entry.row, cached: true }
      if (entry.hint && !used.has(entry.row.id) && entry.row.readOnly && entry.row.cached) {
        const group = byHint.get(entry.hint) ?? []
        group.push(entry)
        byHint.set(entry.hint, group)
      }
    }
    const keys = new Map<string, number>()
    for (const r of rows) {
      const hint = hints[r.id]
      if (hint) keys.set(hint, (keys.get(hint) ?? 0) + 1)
    }
    for (const row of rows) {
      const hint = hints[row.id]
      const thread = !row.readOnly ? row.id : binding?.row === row.id ? binding.thread : this.entries.get(row.id)?.thread
      const candidates = byHint.get(hint)
      if (hint && candidates?.length && candidates.length === keys.get(hint) &&
          (candidates.length === 1 || candidates.every(c => !c.thread))) {
        for (const candidate of candidates) {
          if (!thread || !candidate.thread || candidate.thread === thread) this.retire(candidate.row.id)
        }
        byHint.delete(hint)
      }
      const prior = thread && byThread.get(thread)
      if (prior) this.retire(prior)
      this.retire(row.id)
      this.entries.set(row.id, { row, hint, offset, thread })
    }
  }

  private persist() {
    // Whitelist metadata. No message text, signed URLs or DOM identifiers on disk.
    const saved = sources.flatMap(folder => this.rows(folder)).map(row => {
      const { hint, offset, thread } = this.entries.get(row.id)!
      return {
        row: {
          id: row.readOnly ? '' : row.id, readOnly: row.readOnly, displayName: row.displayName, folder: row.folder,
          cached: true, lastMessageAt: row.lastMessageAt, lastMessageDirection: 'unknown',
          lastMessagePreview: '', unread: row.unread, unreadCount: row.unreadCount, instagramUrl: '',
        },
        hint, offset, thread,
      }
    })
    const signature = hash(saved)
    if (signature === this.signature) return
    this.storage.write(this.key, saved)
    this.signature = signature
    this.bytes = this.storage.valueBytes(this.key)
  }

  merge(account: string, folder: InboxFolder, rows: Conversation[], hints: Record<string, string>, offset: number,
    binding?: { thread: string; row: string }) {
    this.restore(account)
    const fingerprint = hash([rows, hints, offset, binding && rows.some(row => row.id === binding.row) ? binding : null])
    if (this.lastScan.get(folder) === fingerprint) return
    this.upsert({ folder, rows, hints, offset }, binding)
    this.persist()
    this.lastScan.set(folder, fingerprint)
  }

  // Stage the replacement first. One SQLite statement atomically replaces just this shop's cache.
  replace(account: string, batches: Batch[], binding?: { thread: string; row: string }) {
    const next = new InboxIndex(this.storage)
    next.key = accountKey(account)
    for (const batch of batches) next.upsert(batch, binding)
    next.persist()
    return next
  }

  get summary() {
    const counts = { primary: 0, general: 0, requests: 0 }
    for (const { row } of this.entries.values()) counts[row.folder]++
    return { ...counts, total: this.entries.size, bytes: this.bytes }
  }

  offset(id: string) { return this.entries.get(id)?.offset }

  rows(folder: InboxFolder) {
    const rows = Array.from(this.entries.values()).filter(e => e.row.folder === folder).map(e => e.row)
    return [...rows.filter(r => !r.cached), ...rows.filter(r => r.cached)]
  }
}
