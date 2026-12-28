import { createHash } from 'node:crypto'
import { Keypair, StrKey } from '@stellar/stellar-sdk'
import { getPrompt, hasAccess } from '@/lib/chain'
import { revealMessage } from '@/lib/messages'
import { open, sha256 } from '@/lib/seal'
import { commitment, hex32 } from '@/lib/zk'

/**
 * Opens a sealed prompt for its creator or a buyer.
 * The caller proves they control `address` by signing a short message (SEP-53),
 * then the contract is asked whether that address has access.
 */
const MAX_AGE_MS = 10 * 60 * 1000

function verify(address: string, message: string, signature: string): boolean {
  const kp = Keypair.fromPublicKey(address)
  const sig = Buffer.from(signature, 'base64')
  if (sig.length !== 64) return false
  const sep53 = createHash('sha256').update(Buffer.concat([Buffer.from('Stellar Signed Message:\n'), Buffer.from(message)])).digest()
  return kp.verify(sep53, sig) || kp.verify(Buffer.from(message), sig)
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const id = Number(b.id)
  const address = String(b.address ?? '')
  const at = String(b.at ?? '')
  const signature = String(b.signature ?? '')
  if (!Number.isInteger(id) || id < 1 || !StrKey.isValidEd25519PublicKey(address)) {
    return Response.json({ error: 'Bad request' }, { status: 400 })
  }
  const age = Date.now() - Date.parse(at)
  if (!(age >= -60_000 && age < MAX_AGE_MS)) return Response.json({ error: 'That signature has expired. Try again.' }, { status: 401 })
  if (!verify(address, revealMessage(id, address, at), signature)) {
    return Response.json({ error: "That signature doesn't match this wallet." }, { status: 401 })
  }
  try {
    if (!(await hasAccess(address, id))) return Response.json({ error: 'Buy this prompt to see it.' }, { status: 403 })
    const p = await getPrompt(id)
    const { p: prompt, z } = open(Buffer.from(p.sealed, 'base64'))
    // The salt is given to the buyer too, so they can recompute the Poseidon commitment themselves.
    const zk = z && p.commitment ? hex32(await commitment(prompt, BigInt(z))) === p.commitment : undefined
    return Response.json({ prompt, matches: sha256(prompt).toString('hex') === p.hash, zk, salt: z })
  } catch {
    return Response.json({ error: 'Could not open this prompt.' }, { status: 500 })
  }
}
