import { randomInt } from 'node:crypto'
import { seal, sha256 } from '@/lib/seal'
import { MAX_BYTES, newSalt, prove } from '@/lib/zk'

export const maxDuration = 60

/**
 * Seals a prompt with a fresh seed and proves its length and word count in zero knowledge. Returns:
 * - `preview`: a URL that renders the image (it carries the sealed prompt, never the text)
 * - `sealed` and `hash`: what the browser records on Stellar when it mints
 * - `zk`: the Groth16 proof the contract checks at mint
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { prompt?: unknown }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim().replace(/\s+/g, ' ') : ''
  const bytes = Buffer.byteLength(prompt, 'utf8')
  if (prompt.length < 8 || bytes > MAX_BYTES || prompt.split(' ').length < 2) {
    return Response.json({ error: `Write a prompt of at least 2 words, between 8 and ${MAX_BYTES} characters.` }, { status: 400 })
  }
  const salt = newSalt()
  const zk = await prove(prompt, salt)
  const sealed = seal({ p: prompt, s: randomInt(1, 2_000_000_000), z: salt.toString() })
  return Response.json({
    preview: `/api/preview?t=${sealed.toString('base64url')}`,
    sealed: sealed.toString('base64'),
    hash: sha256(prompt).toString('hex'),
    zk,
  })
}
