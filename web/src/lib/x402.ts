import 'server-only'
import { Address, TransactionBuilder, scValToNative, type FeeBumpTransaction, type Transaction, xdr } from '@stellar/stellar-sdk'
import { NET, STROOPS, tokenAddress, type Prompt } from './chain'

// LumenPrompt's paid endpoint for AI agents follows the x402 pattern: answer 402 with what to pay,
// accept the payment in an X-PAYMENT header, settle it, and say so in X-PAYMENT-RESPONSE.
// The payment payload here is a signed Soroban `buy(agent, id)` transaction, which this server
// checks and submits itself (it acts as its own facilitator).

export const NETWORK = 'stellar-testnet'

export function requirements(p: Prompt, resource: string) {
  return {
    x402Version: 1,
    error: 'Payment required. Sign the buy transaction described below and send it in the X-PAYMENT header.',
    accepts: [
      {
        scheme: 'exact',
        network: NETWORK,
        maxAmountRequired: String(Math.round(p.price * STROOPS)),
        asset: tokenAddress(p.currency),
        assetSymbol: p.currency,
        payTo: NET.contract,
        resource,
        description: `The prompt behind “${p.title}” (#${p.id}): ${p.words} words, ${p.length} characters, proven in zero knowledge. 95% goes to its creator in the same transaction.`,
        mimeType: 'application/json',
        maxTimeoutSeconds: 60,
        extra: {
          contract: NET.contract,
          method: 'buy',
          args: ['<your Stellar address>', p.id],
          payload: 'base64 JSON {"x402Version":1,"scheme":"exact","network":"stellar-testnet","payload":{"transaction":"<signed transaction XDR>"}}',
        },
      },
    ],
  }
}

export type Payment = { x402Version: number; scheme: string; network: string; payload: { transaction: string } }

export function decodePayment(header: string): Payment {
  let p: Payment
  try {
    p = JSON.parse(Buffer.from(header, 'base64').toString('utf8')) as Payment
  } catch {
    throw new Error('X-PAYMENT is not base64-encoded JSON.')
  }
  if (p?.scheme !== 'exact' || p?.network !== NETWORK || typeof p?.payload?.transaction !== 'string') {
    throw new Error('X-PAYMENT must be base64 JSON with scheme "exact", network "stellar-testnet" and payload.transaction.')
  }
  return p
}

/** Accept only a transaction that does exactly one thing: buy prompt `id` for its own source account. */
export function checkPurchase(signedXdr: string, id: number): string {
  const tx = TransactionBuilder.fromXDR(signedXdr, NET.passphrase) as Transaction | FeeBumpTransaction
  if ('innerTransaction' in tx) throw new Error('Fee-bump transactions are not accepted.')
  if (tx.operations.length !== 1 || tx.operations[0].type !== 'invokeHostFunction') {
    throw new Error('The payment must be a single contract call.')
  }
  const fn = (tx.operations[0] as unknown as { func: { type: string; invokeContract?: xdr.InvokeContractArgs } }).func
  if (fn.type !== 'hostFunctionTypeInvokeContract' || !fn.invokeContract) {
    throw new Error('The payment must call the LumenPrompt contract.')
  }
  const call = fn.invokeContract
  const contract = Address.fromScAddress(call.contractAddress).toString()
  const method = String(call.functionName)
  const args = call.args
  if (contract !== NET.contract || method !== 'buy' || args.length !== 2) {
    throw new Error(`The payment must call buy() on ${NET.contract}.`)
  }
  const buyer = String(scValToNative(args[0]))
  if (buyer !== tx.source) throw new Error('The buyer must be the account that signed the transaction.')
  if (Number(scValToNative(args[1])) !== id) throw new Error(`The payment buys a different prompt, not #${id}.`)
  return buyer
}
