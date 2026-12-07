import type { IncomingMessage } from 'node:http'

/** The whole request body, or null when it is longer than `limit` (the rest is still read and dropped) or the connection fails. */
export const readBody = (req: IncomingMessage, limit: number) => new Promise<Buffer | null>((done) => {
  const chunks: Buffer[] = []
  let size = 0
  req.on('data', (chunk: Buffer) => {
    size += chunk.length
    if (size <= limit) chunks.push(chunk)
  })
  req.on('end', () => done(size > limit ? null : Buffer.concat(chunks)))
  req.on('error', () => done(null))
})
