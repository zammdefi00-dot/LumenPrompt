import { explain, getPrompt, hasAccess, NET, submitSigned } from '@/lib/chain'
import { open, sha256 } from '@/lib/seal'
import { commitment, hex32 } from '@/lib/zk'
import { checkPurchase, decodePayment, NETWORK, requirements } from '@/lib/x402'

export const maxDuration = 60

/**
 * A prompt, sold to agents over HTTP 402.
 * Without X-PAYMENT: 402 and the payment requirements. With it: the purchase is checked,
 * settled on Stellar, and the prompt is returned with an X-PAYMENT-RESPONSE receipt.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id)
  if (!Number.isInteger(id) || id < 1) return Response.json({ error: 'Bad id' }, { status: 400 })
  const url = new URL(req.url)
  const p = await getPrompt(id).catch(() => null)
  if (!p) return Response.json({ error: `Prompt #${id} does not exist.` }, { status: 404 })
  if (!p.listed) return Response.json({ error: `Prompt #${id} is not for sale.` }, { status: 409 })

  const header = req.headers.get('x-payment')
  if (!header) return Response.json(requirements(p, url.href), { status: 402 })

  let buyer: string
  let hash: string
  try {
    const payment = decodePayment(header)
    buyer = checkPurchase(payment.payload.transaction, id)
    hash = await submitSigned(payment.payload.transaction)
  } catch (e) {
    return Response.json({ ...requirements(p, url.href), error: explain(e) }, { status: 402 })
  }
  if (!(await hasAccess(buyer, id))) {
    return Response.json({ error: 'Paid, but the contract does not show access yet. Try again shortly.' }, { status: 502 })
  }
  const secret = open(Buffer.from(p.sealed, 'base64'))
  const zkMatches = secret.z && p.commitment ? hex32(await commitment(secret.p, BigInt(secret.z))) === p.commitment : undefined
  const receipt = { success: true, transaction: hash, network: NETWORK, payer: buyer }
  return Response.json(
    {
      id,
      title: p.title,
      prompt: secret.p,
      matchesOnChainFingerprint: sha256(secret.p).toString('hex') === p.hash,
      zk: { length: p.length, words: p.words, commitment: p.commitment, salt: secret.z, matchesCommitment: zkMatches },
      image: `${url.origin}/api/img/${id}`,
      paid: { amount: p.price, currency: p.currency, toCreator: +(p.price * (p.parent !== null ? 0.85 : 0.95)).toFixed(7) },
      transaction: `https://stellar.expert/explorer/testnet/tx/${hash}`,
      contract: NET.contract,
    },
    {
      headers: {
        'x-payment-response': Buffer.from(JSON.stringify(receipt)).toString('base64'),
        'access-control-expose-headers': 'x-payment-response',
      },
    },
  )
}
