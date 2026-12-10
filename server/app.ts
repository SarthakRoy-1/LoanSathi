import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { MOVED } from './seo.ts'
/** Answers a request and returns true, or returns false to let the next handler try. */
export type Api = (req: IncomingMessage, res: ServerResponse, headers: Record<string, string>) => boolean

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
}

export const HEADERS = {
  // Ask again every time, so a rebuilt app is never shown from an old copy.
  'Cache-Control': 'no-cache',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'Permissions-Policy': 'microphone=(self), camera=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}

/** How long browsers and the CDN may keep a file. The voice model and its runtime are large and rarely change; sathi.js is checked again soon. */
export function cacheFor(url: string): string {
  const path = url.split('?')[0]
  if (/^\/voice\/(models|ort)\//.test(path)) return 'public, max-age=604800'
  return path === '/sathi.js' ? 'public, max-age=300, must-revalidate' : HEADERS['Cache-Control']
}

/** Maps a request URL to a file inside root, or null if it is malformed or escapes root. */
export function resolveStatic(root: string, url: string): string | null {
  let path: string
  try {
    path = decodeURIComponent(url.split('?')[0])
  } catch {
    return null
  }
  if (path.includes('\0')) return null
  const base = resolve(root)
  const file = resolve(base, '.' + (path.endsWith('/') ? path + 'index.html' : path))
  return file.startsWith(base + sep) ? file : null
}

/** The request listener: the api first, then files from root. The Vercel function uses it directly; createApp puts it in a server. */
export function requestHandler(root: string, api?: Api) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    // The voice model's public files are loaded by the banks' own pages, which are on other addresses.
    const shared: Record<string, string> = req.url?.startsWith('/voice/') ? { 'Access-Control-Allow-Origin': '*' } : {}
    const send = (status: number, type: string, body: string | Buffer) => {
      res.writeHead(status, { ...HEADERS, ...shared, ...(status === 200 ? { 'Cache-Control': cacheFor(req.url ?? '') } : {}), 'Content-Type': type })
      res.end(req.method === 'HEAD' ? undefined : body)
    }
    const fail = (status: number, message: string) => send(status, 'text/plain; charset=utf-8', message)

    if (api?.(req, res, HEADERS)) return
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, 'Method not allowed')
    const [path, ...query] = (req.url ?? '/').split('?')
    if (Object.hasOwn(MOVED, path)) {
      res.writeHead(308, { ...HEADERS, Location: [MOVED[path], ...query].join('?') })
      return res.end()
    }
    const file = resolveStatic(root, path === '/about' ? '/about.html' : (req.url ?? '/'))
    if (!file) return fail(400, 'Bad request')

    try {
      send(200, TYPES[extname(file)] ?? 'application/octet-stream', await readFile(file))
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'ENOENT' || code === 'EISDIR') return fail(404, 'Not found')
      console.error('static file error', code)
      fail(500, 'Something went wrong')
    }
  }
}

export const createApp = (root: string, api?: Api) => createServer(requestHandler(root, api))
