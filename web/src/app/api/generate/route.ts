import { randomInt } from 'node:crypto'
import { seal, sha256 } from '@/lib/seal'

/**
 * Seals a prompt with a fresh seed. Returns:
 * - `preview`: a URL that renders the image (it carries the sealed prompt, never the text)
 * - `sealed` and `hash`: what the browser records on Stellar when it mints
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { prompt?: unknown }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim().replace(/\s+/g, ' ') : ''
  if (prompt.length < 8 || prompt.length > 1000) {
    return Response.json({ error: 'Write a prompt between 8 and 1,000 characters.' }, { status: 400 })
  }
  const sealed = seal({ p: prompt, s: randomInt(1, 2_000_000_000) })
  return Response.json({
    preview: `/api/preview?t=${sealed.toString('base64url')}`,
    sealed: sealed.toString('base64'),
    hash: sha256(prompt).toString('hex'),
  })
}
