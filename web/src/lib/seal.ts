import 'server-only'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

/**
 * What gets sealed: the prompt text, the seed that reproduces its image, and the salt of its
 * zero-knowledge commitment (decimal), so the commitment can be checked when the prompt is opened.
 */
export type Secret = { p: string; s: number; z?: string }

function key(): Buffer {
  const hex = process.env.LP_SEAL_KEY ?? ''
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('LP_SEAL_KEY must be 32 bytes of hex')
  return Buffer.from(hex, 'hex')
}

/** AES-256-GCM. Layout: 12-byte IV, 16-byte tag, ciphertext. */
export function seal(secret: Secret): Buffer {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([c.update(JSON.stringify(secret), 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), body])
}

export function open(sealed: Buffer): Secret {
  if (sealed.length < 29) throw new Error('Sealed data is too short')
  const d = createDecipheriv('aes-256-gcm', key(), sealed.subarray(0, 12))
  d.setAuthTag(sealed.subarray(12, 28))
  const text = Buffer.concat([d.update(sealed.subarray(28)), d.final()]).toString('utf8')
  const v = JSON.parse(text) as Secret
  if (typeof v.p !== 'string' || typeof v.s !== 'number') throw new Error('Sealed data is not a prompt')
  return v
}

export const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest()
