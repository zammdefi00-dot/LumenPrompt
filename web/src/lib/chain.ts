// Reading from and writing to the LumenPrompt contract. Works in the browser and on the server.
import {
  Account,
  Address,
  Asset,
  BASE_FEE,
  Horizon,
  Operation,
  Contract,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk'
import { Buffer } from 'buffer'
import net from './network.json'

export const NET = net
export const STROOPS = 10_000_000
export const server = new rpc.Server(net.rpc)
const contract = new Contract(net.contract)

export type Prompt = {
  id: number
  creator: string
  title: string
  image: string
  hash: string
  sealed: string
  parent: number | null
  price: number
  currency: Currency
  listed: boolean
  sales: number
  remixes: number
  created: number
}
export type Stats = { created: number; sold: number; remixed: number; earned: number; earnedUsdc: number }

/** Prices can be in XLM or in USDC (Circle's testnet USDC, through its Stellar Asset Contract). */
export type Currency = 'XLM' | 'USDC'
export const CURRENCIES: Currency[] = ['XLM', 'USDC']
export const USDC = new Asset('USDC', net.usdc_issuer)
const tokenOf = (c: Currency) => (c === 'USDC' ? net.usdc : net.xlm)
const currencyOf = (token: unknown): Currency => (String(token) === net.usdc ? 'USDC' : 'XLM')
export const money = (amount: number, c: Currency) =>
  c === 'USDC' ? `$${amount.toFixed(2)} USDC` : `${+amount.toFixed(2)} XLM`

const ERRORS: Record<number, string> = {
  1: 'That prompt does not exist.',
  2: 'Only the creator can do that.',
  3: 'That prompt is not for sale right now.',
  4: "You can't buy your own prompt.",
  5: 'You already own this prompt.',
  6: 'The price must be more than 0.',
  7: 'Buy the prompt first to remix it.',
  8: 'Check the title and prompt.',
  9: 'Prices can only be in XLM or USDC.',
}

export class ChainError extends Error {}

export function explain(raw: unknown): string {
  const text = raw instanceof Error ? raw.message : String(raw)
  const m = text.match(/Error\(Contract, #(\d+)\)/)
  if (m) return ERRORS[Number(m[1])] ?? `The contract refused (#${m[1]}).`
  if (/trustline/i.test(text)) return 'Someone in this sale has no USDC trustline yet, so USDC cannot reach them.'
  if (/balance|underfunded|insufficient/i.test(text)) return "There isn't enough money in this wallet for that."
  if (/reject|declin|denied|cancel/i.test(text)) return 'You cancelled the signature.'
  return text.length > 160 ? text.slice(0, 160) + '…' : text
}

const u64 = (n: number) => nativeToScVal(BigInt(n), { type: 'u64' })
const u32 = (n: number) => nativeToScVal(n, { type: 'u32' })
const i128 = (n: bigint) => nativeToScVal(n, { type: 'i128' })
const addr = (a: string) => new Address(a).toScVal()

function toPrompt(raw: Record<string, unknown>): Prompt {
  return {
    id: Number(raw.id),
    creator: String(raw.creator),
    title: String(raw.title),
    image: String(raw.image),
    hash: Buffer.from(raw.hash as Uint8Array).toString('hex'),
    sealed: Buffer.from(raw.sealed as Uint8Array).toString('base64'),
    parent: raw.parent === undefined || raw.parent === null ? null : Number(raw.parent),
    price: Number(raw.price) / STROOPS,
    currency: currencyOf(raw.token),
    listed: Boolean(raw.listed),
    sales: Number(raw.sales),
    remixes: Number(raw.remixes),
    created: Number(raw.created),
  }
}

function build(source: Account, method: string, args: xdr.ScVal[]) {
  return new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: net.passphrase })
    .addOperation(contract.call(method, ...args))
    .setTimeout(60)
    .build()
}

/** Read-only call: simulated, never submitted. */
async function read(method: string, ...args: xdr.ScVal[]): Promise<unknown> {
  const sim = await server.simulateTransaction(build(new Account(net.platform, '0'), method, args))
  if (rpc.Api.isSimulationError(sim)) throw new ChainError(explain(sim.error))
  return sim.result ? scValToNative(sim.result.retval) : undefined
}

export const getPrompt = async (id: number) => toPrompt((await read('get', u64(id))) as Record<string, unknown>)
export const count = async () => Number(await read('count'))
export const page = async (before = 0, limit = 30) =>
  ((await read('page', u64(before), u32(limit))) as Record<string, unknown>[]).map(toPrompt)
export const hasAccess = async (who: string, id: number) => Boolean(await read('has_access', addr(who), u64(id)))
export async function getStats(who: string): Promise<Stats> {
  const s = (await read('stats', addr(who))) as Record<string, bigint | number>
  return {
    created: Number(s.created),
    sold: Number(s.sold),
    remixed: Number(s.remixed),
    earned: Number(s.earned) / STROOPS,
    earnedUsdc: Number(s.earned_usdc ?? 0) / STROOPS,
  }
}

/** Everything a wallet must do for us. */
export type Signer = { address: string; signTx: (xdrText: string) => Promise<string> }

/** Build, simulate, sign, send and wait. Returns the call's result and the transaction hash. */
async function write(signer: Signer, method: string, args: xdr.ScVal[]) {
  const account = await server.getAccount(signer.address)
  const prepared = await server.prepareTransaction(build(account, method, args)).catch((e) => {
    throw new ChainError(explain(e))
  })
  const signed = TransactionBuilder.fromXDR(await signer.signTx(prepared.toXDR()), net.passphrase)
  const sent = await server.sendTransaction(signed)
  if (sent.status === 'ERROR') throw new ChainError('The network rejected the transaction.')
  for (let i = 0; i < 40; i++) {
    const r = await server.getTransaction(sent.hash)
    if (r.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return { hash: sent.hash, value: r.returnValue ? scValToNative(r.returnValue) : undefined }
    }
    if (r.status === rpc.Api.GetTransactionStatus.FAILED) throw new ChainError('The transaction failed on-chain.')
    await new Promise((res) => setTimeout(res, 1000))
  }
  throw new ChainError('The network is slow. Check again in a minute.')
}

export async function mint(
  signer: Signer,
  m: { title: string; image: string; hash: string; sealed: string; parent: number | null },
) {
  const r = await write(signer, 'mint', [
    addr(signer.address),
    nativeToScVal(m.title, { type: 'string' }),
    nativeToScVal(m.image, { type: 'string' }),
    xdr.ScVal.scvBytes(Buffer.from(m.hash, 'hex')),
    xdr.ScVal.scvBytes(Buffer.from(m.sealed, 'base64')),
    m.parent === null ? xdr.ScVal.scvVoid() : u64(m.parent),
  ])
  return { hash: r.hash, id: Number(r.value) }
}

export const list = (signer: Signer, id: number, amount: number, currency: Currency = 'XLM') =>
  write(signer, 'list', [
    addr(signer.address),
    u64(id),
    i128(BigInt(Math.round(amount * STROOPS))),
    new Address(tokenOf(currency)).toScVal(),
  ])

// ---- USDC on the classic side of Stellar: trustlines and a swap on the testnet exchange ----

export const horizon = new Horizon.Server(net.horizon)

export async function balances(address: string): Promise<{ xlm: number; usdc: number; trust: boolean } | null> {
  const r = await fetch(`${net.horizon}/accounts/${address}`)
  if (r.status === 404) return { xlm: 0, usdc: 0, trust: false }
  if (!r.ok) return null
  const a = (await r.json()) as { balances: { asset_type: string; asset_code?: string; asset_issuer?: string; balance: string }[] }
  const u = a.balances.find((b) => b.asset_code === 'USDC' && b.asset_issuer === net.usdc_issuer)
  return {
    xlm: Number(a.balances.find((b) => b.asset_type === 'native')?.balance ?? 0),
    usdc: Number(u?.balance ?? 0),
    trust: Boolean(u),
  }
}

export const hasUsdcTrust = async (address: string) => Boolean((await balances(address))?.trust)

async function submitClassic(signer: Signer, ops: xdr.Operation[]) {
  const account = await horizon.loadAccount(signer.address)
  const tx = new TransactionBuilder(account, { fee: String(Number(BASE_FEE) * 10), networkPassphrase: net.passphrase })
  ops.forEach((o) => tx.addOperation(o))
  const signed = TransactionBuilder.fromXDR(await signer.signTx(tx.setTimeout(60).build().toXDR()), net.passphrase)
  try {
    const r = await horizon.submitTransaction(signed)
    return { hash: r.hash }
  } catch (e) {
    const codes = (e as { response?: { data?: { extras?: { result_codes?: unknown } } } }).response?.data?.extras?.result_codes
    throw new ChainError(codes ? `The network refused: ${JSON.stringify(codes)}` : explain(e))
  }
}

/** Lets this wallet hold USDC. Needed to be paid in USDC. */
export const trustUsdc = (signer: Signer) => submitClassic(signer, [Operation.changeTrust({ asset: USDC })])

/** Buys exactly `amount` USDC with XLM on the Stellar testnet exchange, adding the trustline if needed. */
export async function getUsdc(signer: Signer, amount: number) {
  const dest = amount.toFixed(7)
  const r = await fetch(
    `${net.horizon}/paths/strict-receive?source_assets=native&destination_asset_type=credit_alphanum4&destination_asset_code=USDC&destination_asset_issuer=${net.usdc_issuer}&destination_amount=${dest}`,
  )
  const best = ((await r.json()) as { _embedded?: { records?: { source_amount: string }[] } })._embedded?.records?.[0]
  if (!best) throw new ChainError('The testnet exchange has no USDC for sale right now. Try again later.')
  const ops: xdr.Operation[] = []
  if (!(await hasUsdcTrust(signer.address))) ops.push(Operation.changeTrust({ asset: USDC }))
  ops.push(
    Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: (Number(best.source_amount) * 1.05).toFixed(7),
      destination: signer.address,
      destAsset: USDC,
      destAmount: dest,
      path: [],
    }),
  )
  return submitClassic(signer, ops)
}
export const unlist = (signer: Signer, id: number) => write(signer, 'unlist', [addr(signer.address), u64(id)])
export const buy = (signer: Signer, id: number) => write(signer, 'buy', [addr(signer.address), u64(id)])

export type Activity = {
  kind: 'minted' | 'listed' | 'bought'
  id: number
  who?: string
  price?: number
  currency: Currency
  ledger: number
  tx: string
}

/** Recent contract events. The public RPC keeps about a day of them. */
export async function activity(limit = 20): Promise<Activity[]> {
  // The RPC scans a limited ledger range per request and returns a cursor,
  // so a wide window can come back empty on the first page. Follow the cursor.
  const latest = await server.getLatestLedger()
  const filters: rpc.Api.EventFilter[] = [{ type: 'contract', contractIds: [net.contract] }]
  const events: rpc.Api.EventResponse[] = []
  let res = await server.getEvents({ startLedger: Math.max(latest.sequence - 17_000, 1), filters, limit: 200 })
  for (let pages = 1; ; pages++) {
    events.push(...res.events)
    const reached = res.cursor ? Number(BigInt(res.cursor.split("-")[0]) / BigInt(4294967296)) : latest.sequence
    if (!res.cursor || reached >= latest.sequence || pages >= 8) break
    res = await server.getEvents({ cursor: res.cursor, filters, limit: 200 })
  }
  const out: Activity[] = []
  for (const e of events) {
    const kind = scValToNative(e.topic[0]) as string
    if (kind !== 'minted' && kind !== 'listed' && kind !== 'bought') continue
    const id = Number(scValToNative(e.topic[1]))
    const v = scValToNative(e.value) as Record<string, unknown>
    out.push({
      kind,
      id,
      who: kind === 'minted' ? String(v.creator) : kind === 'bought' ? String(v.buyer) : undefined,
      price: v.price === undefined ? undefined : Number(v.price) / STROOPS,
      currency: currencyOf(v.token),
      ledger: e.ledger,
      tx: e.txHash,
    })
  }
  return out.reverse().slice(0, limit)
}

export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`
export const txUrl = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`
export const contractUrl = () => `https://stellar.expert/explorer/testnet/contract/${net.contract}`

/**
 * List in XLM or USDC. For USDC the seller needs a trustline (added here), and for a remix the
 * original creator needs one too, or their 10% could not reach them and every sale would fail.
 */
export async function listPrompt(signer: Signer, id: number, amount: number, currency: Currency, parentCreator?: string | null) {
  if (currency === 'USDC') {
    if (parentCreator && !(await hasUsdcTrust(parentCreator))) {
      throw new ChainError("The original creator can't receive USDC yet, so price this remix in XLM for now.")
    }
    if (!(await hasUsdcTrust(signer.address))) await trustUsdc(signer)
  }
  return list(signer, id, amount, currency)
}

/**
 * For agents: build, simulate and sign `buy(id)` without sending it. The signed transaction is
 * the payment payload of the x402-style flow; the LumenPrompt endpoint submits it.
 */
export async function signBuy(signer: Signer, id: number): Promise<string> {
  const account = await server.getAccount(signer.address)
  const prepared = await server
    .prepareTransaction(build(account, 'buy', [addr(signer.address), u64(id)]))
    .catch((e) => {
      throw new ChainError(explain(e))
    })
  return signer.signTx(prepared.toXDR())
}

export const tokenAddress = tokenOf

/** Sends a transaction someone else signed and waits for it. */
export async function submitSigned(signedXdr: string) {
  const tx = TransactionBuilder.fromXDR(signedXdr, net.passphrase)
  const sent = await server.sendTransaction(tx)
  if (sent.status === 'ERROR') throw new ChainError('The network rejected the payment transaction.')
  for (let i = 0; i < 40; i++) {
    const r = await server.getTransaction(sent.hash)
    if (r.status === rpc.Api.GetTransactionStatus.SUCCESS) return sent.hash
    if (r.status === rpc.Api.GetTransactionStatus.FAILED) throw new ChainError('The payment failed on-chain.')
    await new Promise((res) => setTimeout(res, 1000))
  }
  throw new ChainError('The network is slow. Check again in a minute.')
}
