import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { ensure, hash, iso, SafeError, type Command } from './core'
import type { AppNotification } from '@/types'

export class Storage {
  db: DatabaseSync
  constructor(path: string) {
    this.db = new DatabaseSync(path)
    this.db.exec('PRAGMA busy_timeout=2500; PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON')
    const version = this.db.prepare('PRAGMA user_version').get()?.user_version
    ensure(version === 0 || version === 1, 'Phiên bản SQLite chưa được hỗ trợ.')
    if (!version)
      this.db.exec(`BEGIN IMMEDIATE;
      CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, updated INTEGER NOT NULL);
      CREATE TABLE alerts (k TEXT PRIMARY KEY, created INTEGER NOT NULL, id TEXT UNIQUE, item TEXT);
      CREATE INDEX by_date ON alerts(created);
      CREATE TABLE commands (id TEXT UNIQUE, request TEXT PRIMARY KEY, kind TEXT, target TEXT,
        created INTEGER, timeout INTEGER, status TEXT, code TEXT);
      CREATE INDEX by_time ON commands(created);
      PRAGMA user_version=1; COMMIT;`)
    this.db.exec("UPDATE commands SET status='unknown', code='restart' WHERE status IN ('queued','running')")
    this.prune()
  }
  read<T>(key: string, fallback: T): T {
    const row = this.db.prepare('SELECT v FROM kv WHERE k=?').get(key)
    return row ? JSON.parse(String(row.v)) : fallback
  }
  write(key: string, value: unknown) {
    this.db.prepare('INSERT OR REPLACE INTO kv VALUES(?,?,?)').run(key, JSON.stringify(value), Date.now())
  }
  valueBytes(key: string) {
    const record = this.db.prepare('SELECT length(CAST(v AS BLOB)) AS bytes FROM kv WHERE k=?').get(key)
    return Number(record?.bytes ?? 0)
  }
  prune() {
    const day = 86400000,
      now = Date.now()
    this.db.prepare("DELETE FROM kv WHERE k LIKE 'seen:%' AND updated<?").run(now - day * 30)
    this.db
      .prepare(
        'UPDATE alerts SET item=NULL WHERE item IS NOT NULL AND (created<? OR id IN (SELECT id FROM alerts WHERE item IS NOT NULL ORDER BY created DESC LIMIT -1 OFFSET 300))',
      )
      .run(now - day * 14)
    this.db.prepare('DELETE FROM alerts WHERE created<?').run(now - day * 90)
    this.db
      .prepare("DELETE FROM commands WHERE created<? AND status NOT IN ('running','queued')")
      .run(now - day * 90)
  }
  updateSettings(value: unknown, detach: boolean) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      this.write('settings', value)
      if (detach) this.write('links', {})
      this.db.exec('COMMIT')
    } catch (err) {
      this.db.exec('ROLLBACK')
      throw err
    }
  }
  history(): AppNotification[] {
    return this.db
      .prepare('SELECT item FROM alerts WHERE item IS NOT NULL ORDER BY created DESC LIMIT 300')
      .all()
      .map((r) => JSON.parse(String(r.item)))
  }
  updateAlerts(ids: string[], clear: boolean) {
    if (clear) this.db.exec('UPDATE alerts SET item=NULL WHERE item IS NOT NULL')
    else
      this.db
        .prepare(
          "UPDATE alerts SET item=json_set(item,'$.read',json('true')) WHERE id IN (SELECT value FROM json_each(?)) AND item IS NOT NULL",
        )
        .run(JSON.stringify(ids))
  }
  notify(key: string, input: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) {
    const item = { ...input, id: randomUUID(), read: false, createdAt: iso() }
    const inserted = this.db
      .prepare('INSERT OR IGNORE INTO alerts VALUES(?,?,?,?)')
      .run(hash(key), Date.now(), item.id, JSON.stringify(item))
    return inserted.changes ? item : null
  }
  close() {
    this.db.close()
  }
}

// Keep the lock until the actual Playwright operation settles, even after a deadline.
export class CommandQueue {
  private tail = Promise.resolve()
  private depth = 0
  constructor(
    private storage: Storage,
    private timeout = 25000,
  ) {}
  run<T>(command: Command, work: (guard: () => void, commit: () => void) => Promise<T>) {
    ensure(this.depth < 4, 'Chrome đang bận. Kiểm tra lại sau.')
    const db = this.storage.db,
      id = randomUUID(),
      created = Date.now()
    const inserted = db
      .prepare("INSERT OR IGNORE INTO commands VALUES(?,?,?,?,?,?,'queued',NULL)")
      .run(id, command.key, command.action, hash(command.id), created, this.timeout)
    ensure(inserted.changes, 'Lệnh đã nhận. Kiểm tra Instagram trước khi thao tác tiếp.')
    this.depth++
    const status = (state: string, code: string | null = null) =>
      db.prepare('UPDATE commands SET status=?,code=? WHERE id=?').run(state, code, id)
    const result = this.tail.then(async () => {
      let attempted = false
      const guard = () => ensure(Date.now() - created < this.timeout, 'Lệnh hết hạn.')
      try {
        guard()
        status('running')
        const response = await work(guard, () => {
          guard()
          attempted = true
        })
        guard()
        status('verified')
        return response
      } catch (error) {
        status(attempted ? 'unknown' : 'failed', attempted ? 'unverified' : 'blocked')
        if (attempted && command.action === 'open') {
          if (error instanceof SafeError) throw error
          throw new SafeError('[IG_OPEN_UNKNOWN] Không thể kiểm tra kết quả mở hội thoại. Kiểm tra tab Instagram.', 502)
        }
        if (attempted)
          throw new SafeError('Chưa xác định kết quả. Kiểm tra Instagram thủ công, không gửi lại.', 502)
        throw error
      } finally {
        this.depth--
      }
    })
    this.tail = result.then(
      () => {},
      () => {},
    )
    return result
  }
  idle() {
    return this.tail
  }
}
