import Fastify from 'fastify'
import { randomBytes, createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join, extname } from 'node:path'
import type { ServerResponse } from 'node:http'
import { ZodError, type ZodType } from 'zod'
import { empty, SafeError, safeMessage, iso, type Publish } from './core'

const types: Record<string, string> = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
}
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}
export function localHttp(port: number, root: string, control: string, stop: () => void) {
  const app = Fastify({
    logger: false,
    bodyLimit: 65536,
    requestTimeout: 15000,
    connectionTimeout: 30000,
    forceCloseConnections: true,
  })
  const host = '127.0.0.1:' + port
  const capability = randomBytes(32).toString('base64url')
  let start = Date.now(),
    count = 0,
    sequence = 0
  const clients = new Set<ServerResponse>()
  const publish: Publish = (type, payload = null) => {
    const id = ++sequence
    const packet = `id: ${id}\ndata: ${JSON.stringify({ id, type, at: iso(), payload })}\n\n`
    for (const client of clients) if (!client.write(packet)) client.destroy()
  }
  const beat = setInterval(() => {
    for (const c of clients) if (!c.write(': heartbeat\n\n')) c.destroy()
  }, 12000)
  beat.unref()
  app.addHook('preClose', async () => {
    clearInterval(beat)
    for (const c of clients) c.end()
  })
  app.setErrorHandler((err, _, reply) => {
    const status =
      err instanceof SafeError
        ? err.status
        : err instanceof ZodError
          ? 400
          : (err as { statusCode?: number }).statusCode === 413
            ? 413
            : 400
    reply.code(status).send({ error: err instanceof ZodError ? 'Dữ liệu không hợp lệ.' : safeMessage(err) })
  })
  app.setNotFoundHandler((_, r) => r.code(404).send({ error: 'Không tìm thấy.' }))
  app.addHook('onRequest', async (req, r) => {
    r.headers(headers)
    const h = req.headers
    if (
      h.host !== host ||
      (h.origin !== undefined && h.origin !== 'http://' + host) ||
      (h['sec-fetch-site'] && !['same-origin', 'none'].includes(h['sec-fetch-site']))
    )
      return r.code(403).send({ error: 'Từ chối truy cập.' })
    if (Date.now() - start >= 60000) {
      count = 0
      start = Date.now()
    }
    if (++count > 400) return r.code(429).send({ error: 'Quá nhiều yêu cầu.' })
    if (req.method === 'GET' || req.method === 'HEAD') return
    if (h['content-type'] !== 'application/json') return r.code(415).send({ error: 'Cần JSON.' })
    if (req.url === '/stop' && h['x-flower-control'] === control) return
    if (
      h.origin !== 'http://' + host ||
      h['sec-fetch-site'] !== 'same-origin' ||
      (req.url === '/session' ? h['x-flower'] !== 'bootstrap' : h['x-flower'] !== capability)
    )
      return r.code(403).send({ error: 'Mất phiên. Tải lại CRM.' })
  })
  app.get('/health', async () => ({
    app: 'FlowerCRM',
    pid: process.pid,
    proof: createHash('sha256').update(control).digest('hex'),
  }))
  app.get('/*', async (req, r) => {
    const file = req.url === '/' ? 'index.html' : req.url.slice(1)
    if (file !== 'index.html' && file !== 'favicon.svg' && !/^assets\/[\w.-]+\.(js|css|woff2)$/.test(file))
      return r.code(404).send()
    return r.type(types[extname(file)]).send(await readFile(join(root, file)))
  })
  app.post('/stop', async (req, r) => {
    if (req.headers['x-flower-control'] !== control) return r.code(403).send()
    r.raw.once('finish', stop)
    return { stopping: true }
  })
  function route<T>(path: string, schema: ZodType<T>, fn: (data: T) => unknown, bodyLimit = 65536) {
    app.post(path, { bodyLimit }, async (req) => fn(schema.parse(req.body)))
  }
  route('/session', empty, () => ({ capability }))
  app.post('/events', async (req, r) => {
    empty.parse(req.body)
    if (clients.size >= 5) return r.code(429).send()
    r.hijack()
    const stream = r.raw
    stream.setTimeout(0)
    stream.writeHead(200, { ...headers, 'Content-Type': 'text/event-stream' })
    clients.add(stream)
    stream.once('close', () => clients.delete(stream))
    stream.write(`data: ${JSON.stringify({ id: sequence, type: 'snapshot', at: iso(), payload: null })}\n\n`)
  })
  return { app, route, publish, clients }
}
