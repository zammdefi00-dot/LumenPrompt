// An AI agent that buys a prompt from LumenPrompt by itself, over HTTP 402.
//
//   cd web && node scripts/agent.mjs                 # buys the cheapest USDC prompt on the live site
//   LP_URL=http://localhost:3000 node scripts/agent.mjs 4
//   AGENT_SECRET=S... node scripts/agent.mjs         # reuse a funded testnet key
//
// Steps: make (or load) a testnet wallet → read the catalog → ask for a prompt and get 402 →
// get USDC on the Stellar exchange if needed → sign the buy() transaction → send it in X-PAYMENT
// → receive the prompt and the X-PAYMENT-RESPONSE receipt.
import { Address, Asset, BASE_FEE, Contract, Horizon, Keypair, Operation, TransactionBuilder, nativeToScVal, rpc } from '@stellar/stellar-sdk'

const URL_BASE = process.env.LP_URL ?? 'https://lumenprompt.vercel.app'
const PASSPHRASE = 'Test SDF Network ; September 2015'
const RPC = new rpc.Server('https://soroban-testnet.stellar.org')
const HORIZON = new Horizon.Server('https://horizon-testnet.stellar.org')
const say = (...a) => console.log('›', ...a)

// 1. A wallet
const kp = process.env.AGENT_SECRET ? Keypair.fromSecret(process.env.AGENT_SECRET) : Keypair.random()
if (!process.env.AGENT_SECRET) {
  await fetch(`https://friendbot.stellar.org/?addr=${kp.publicKey()}`)
  say('new agent wallet', kp.publicKey(), '(funded with test XLM)')
} else say('agent wallet', kp.publicKey())

// 2. The catalog
const catalog = await (await fetch(`${URL_BASE}/api/agent/prompts`)).json()
const wanted = process.argv[2] ? Number(process.argv[2]) : null
const pick =
  catalog.prompts.find((p) => p.id === wanted) ??
  [...catalog.prompts].filter((p) => p.currency === 'USDC').sort((a, b) => a.price - b.price)[0] ??
  catalog.prompts[0]
say(`catalog has ${catalog.prompts.length} prompts; choosing #${pick.id} “${pick.title}” for ${pick.price} ${pick.currency}`)

// 3. Ask, and get 402
const first = await fetch(pick.url)
const need = await first.json()
const req = need.accepts?.[0]
say(`${first.status} ${first.statusText}:`, `${Number(req.maxAmountRequired) / 1e7} ${req.assetSymbol} via ${req.extra.method}() on ${req.payTo.slice(0, 8)}…`)
if (first.status !== 402) throw new Error('expected 402')

// 4. USDC, if the price is in USDC
if (req.assetSymbol === 'USDC') {
  const issuer = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'
  const USDC = new Asset('USDC', issuer)
  const amount = (Number(req.maxAmountRequired) / 1e7).toFixed(7)
  const path = await (
    await fetch(`https://horizon-testnet.stellar.org/paths/strict-receive?source_assets=native&destination_asset_type=credit_alphanum4&destination_asset_code=USDC&destination_asset_issuer=${issuer}&destination_amount=${amount}`)
  ).json()
  const xlm = Number(path._embedded.records[0].source_amount)
  const acct = await HORIZON.loadAccount(kp.publicKey())
  const hasTrust = acct.balances.some((b) => b.asset_code === 'USDC' && b.asset_issuer === issuer)
  const tb = new TransactionBuilder(acct, { fee: '1000', networkPassphrase: PASSPHRASE })
  if (!hasTrust) tb.addOperation(Operation.changeTrust({ asset: USDC }))
  tb.addOperation(Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: (xlm * 1.05).toFixed(7), destination: kp.publicKey(), destAsset: USDC, destAmount: amount, path: [] }))
  const swap = tb.setTimeout(60).build()
  swap.sign(kp)
  const r = await HORIZON.submitTransaction(swap)
  say(`swapped ${xlm.toFixed(2)} XLM for ${amount} USDC on the Stellar exchange`, r.hash)
}

// 5. Sign buy() and pay
const account = await RPC.getAccount(kp.publicKey())
const call = new Contract(req.extra.contract).call('buy', new Address(kp.publicKey()).toScVal(), nativeToScVal(pick.id, { type: 'u64' }))
const prepared = await RPC.prepareTransaction(new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: PASSPHRASE }).addOperation(call).setTimeout(60).build())
prepared.sign(kp)
const payment = Buffer.from(JSON.stringify({ x402Version: 1, scheme: 'exact', network: 'stellar-testnet', payload: { transaction: prepared.toXDR() } })).toString('base64')
say('retrying with X-PAYMENT (signed buy transaction)')
const paid = await fetch(pick.url, { headers: { 'x-payment': payment } })
const body = await paid.json()
if (!paid.ok) throw new Error(`${paid.status}: ${body.error}`)
const receipt = JSON.parse(Buffer.from(paid.headers.get('x-payment-response'), 'base64').toString())

// 6. The prompt
say(`${paid.status} OK — paid ${body.paid.amount} ${body.paid.currency}, ${body.paid.toCreator} to the creator`)
say('receipt', receipt)
say('fingerprint matches on-chain hash:', body.matchesOnChainFingerprint)
say('zero-knowledge proof (checked by the contract at mint):', body.zk?.words, 'words,', body.zk?.length, 'characters; commitment matches:', body.zk?.matchesCommitment)
console.log(`\nPROMPT #${body.id} “${body.title}”:\n${body.prompt}\n\n${body.transaction}`)
