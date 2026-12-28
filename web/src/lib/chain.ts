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
  /** Proven in zero knowledge when the prompt was minted, and checked by the contract. */
  length: number
  words: number
  commitment: string
}
export type Stats = { created: number; sold: number; remixed: number; earned: Record<Currency, number> }

/**
 * Prices can be in XLM or in one of two Circle stablecoins on Stellar testnet: USDC (dollars) and
 * EURC (euros), each through its Stellar Asset Contract.
 */
export type Currency = 'XLM' | 'USDC' | 'EURC'
export type Stable = Exclude<Currency, 'XLM'>
export const CURRENCIES: Currency[] = ['XLM', 'USDC', 'EURC']
export const STABLES: Record<Stable, { asset: Asset; sac: string; sign: string; name: string }> = {
  USDC: { asset: new Asset('USDC', net.usdc_issuer), sac: net.usdc, sign: '$', name: 'US dollar' },
  EURC: { asset: new Asset('EURC', net.eurc_issuer), sac: net.eurc, sign: '€', name: 'euro' },
}
export const USDC = STABLES.USDC.asset
export const isStable = (c: Currency): c is Stable => c !== 'XLM'
const tokenOf = (c: Currency) => (isStable(c) ? STABLES[c].sac : net.xlm)
const currencyOf = (token: unknown): Currency =>
  String(token) === net.usdc ? 'USDC' : String(token) === net.eurc ? 'EURC' : 'XLM'
export const money = (amount: number, c: Currency) =>
  isStable(c) ? `${STABLES[c].sign}${amount.toFixed(2)} ${c}` : `${+amount.toFixed(2)} XLM`

const ERRORS: Record<number, string> = {
  1: 'That prompt does not exist.',
  2: 'Only the creator can do that.',
  3: 'That prompt is not for sale right now.',
  4: "You can't buy your own prompt.",
  5: 'You already own this prompt.',
  6: 'The price must be more than 0.',
  7: 'Buy the prompt first to remix it.',
  8: 'Check the title and prompt.',
  9: 'Prices can only be in XLM, USDC or EURC.',
  10: "The zero-knowledge proof didn't check out.",
  11: 'Write a longer prompt: at least 8 characters and 2 words.',
}

export class ChainError extends Error {}

export function explain(raw: unknown): string {
  const text = raw instanceof Error ? raw.message : String(raw)
  const m = text.match(/Error\(Contract, #(\d+)\)/)
  if (m) return ERRORS[Number(m[1])] ?? `The contract refused (#${m[1]}).`
  if (/trustline/i.test(text)) return 'Someone in this sale has no trustline for this stablecoin yet, so it cannot reach them.'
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
    length: Number(raw.length ?? 0),
    words: Number(raw.words ?? 0),
    commitment: raw.commitment ? Buffer.from(raw.commitment as Uint8Array).toString('hex') : '',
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
  const s = (await read('stats', addr(who))) as Record<string, unknown>
  const e = (s.earned ?? {}) as Record<string, bigint>
  const earned = { XLM: 0, USDC: 0, EURC: 0 }
  for (const [token, v] of Object.entries(e)) earned[currencyOf(token)] += Number(v) / STROOPS
  return { created: Number(s.created), sold: Number(s.sold), remixed: Number(s.remixed), earned }
}

/** Everything a wallet must do for us. */
export type Signer = { address: string; signTx: (xdrText: string) => Promise<string> }

/** Build, simulate, sign, send and wait. Returns the call's result and the transaction hash. */
const write = (signer: Signer, method: string, args: xdr.ScVal[]) => sendOp(signer, contract.call(method, ...args))

/** The same for any contract call, ours or another contract's (CCTP's forwarder, for one). */
export async function sendOp(signer: Signer, op: xdr.Operation) {
  const account = await server.getAccount(signer.address)
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: net.passphrase }).addOperation(op).setTimeout(60).build()
  const prepared = await server.prepareTransaction(tx).catch((e) => {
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

/** The proof /api/generate makes: the statement and the Groth16 points, all hex. */
export type ZkProof = { commitment: string; length: number; words: number; a: string; b: string; c: string }

/** A contract struct is a map with its fields' names as symbols, in sorted order. */
function zkVal(z: ZkProof) {
  const bytes = (h: string) => xdr.ScVal.scvBytes(Buffer.from(h, 'hex'))
  const field = (k: string, v: xdr.ScVal) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(k), val: v })
  return xdr.ScVal.scvMap([
    field('a', bytes(z.a)),
    field('b', bytes(z.b)),
    field('c', bytes(z.c)),
    field('commitment', bytes(z.commitment)),
    field('length', u32(z.length)),
    field('words', u32(z.words)),
  ])
}

export async function mint(
  signer: Signer,
  m: { title: string; image: string; hash: string; sealed: string; parent: number | null; zk: ZkProof },
) {
  const r = await write(signer, 'mint', [
    addr(signer.address),
    nativeToScVal(m.title, { type: 'string' }),
    nativeToScVal(m.image, { type: 'string' }),
    xdr.ScVal.scvBytes(Buffer.from(m.hash, 'hex')),
    xdr.ScVal.scvBytes(Buffer.from(m.sealed, 'base64')),
    m.parent === null ? xdr.ScVal.scvVoid() : u64(m.parent),
    zkVal(m.zk),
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

// ---- Stablecoins on the classic side of Stellar: trustlines and a swap on the testnet exchange ----

export const horizon = new Horizon.Server(net.horizon)

export type Balances = { xlm: number; usdc: number | null; eurc: number | null }

/** XLM and stablecoin balances. A stablecoin is null when the wallet has no trustline for it. */
export async function balances(address: string): Promise<Balances | null> {
  const r = await fetch(`${net.horizon}/accounts/${address}`)
  if (r.status === 404) return { xlm: 0, usdc: null, eurc: null }
  if (!r.ok) return null
  const a = (await r.json()) as { balances: { asset_type: string; asset_code?: string; asset_issuer?: string; balance: string }[] }
  const of = (c: Stable) => {
    const b = a.balances.find((x) => x.asset_code === c && x.asset_issuer === STABLES[c].asset.getIssuer())
    return b ? Number(b.balance) : null
  }
  return { xlm: Number(a.balances.find((b) => b.asset_type === 'native')?.balance ?? 0), usdc: of('USDC'), eurc: of('EURC') }
}

export async function hasTrust(address: string, c: Stable) {
  const b = await balances(address)
  return (c === 'USDC' ? b?.usdc : b?.eurc) != null
}
export const hasUsdcTrust = (address: string) => hasTrust(address, 'USDC')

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

/** Lets this wallet hold a stablecoin. Needed to be paid in it. */
export const trust = (signer: Signer, c: Stable) => submitClassic(signer, [Operation.changeTrust({ asset: STABLES[c].asset })])
export const trustUsdc = (signer: Signer) => trust(signer, 'USDC')

/** Buys exactly `amount` of a stablecoin with XLM on the Stellar testnet exchange, adding the trustline if needed. */
export async function getStable(signer: Signer, c: Stable, amount: number) {
  const dest = amount.toFixed(7)
  const asset = STABLES[c].asset
  const r = await fetch(
    `${net.horizon}/paths/strict-receive?source_assets=native&destination_asset_type=credit_alphanum4&destination_asset_code=${c}&destination_asset_issuer=${asset.getIssuer()}&destination_amount=${dest}`,
  )
  const best = ((await r.json()) as { _embedded?: { records?: { source_amount: string }[] } })._embedded?.records?.[0]
  if (!best) throw new ChainError(`The testnet exchange has no ${c} for sale right now. Try again later.`)
  const ops: xdr.Operation[] = []
  if (!(await hasTrust(signer.address, c))) ops.push(Operation.changeTrust({ asset }))
  ops.push(
    Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: (Number(best.source_amount) * 1.05).toFixed(7),
      destination: signer.address,
      destAsset: asset,
      destAmount: dest,
      path: [],
    }),
  )
  return submitClassic(signer, ops)
}
export const getUsdc = (signer: Signer, amount: number) => getStable(signer, 'USDC', amount)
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
 * List in XLM, USDC or EURC. For a stablecoin the seller needs a trustline (added here), and for a
 * remix the original creator needs one too, or their 10% could not reach them and every sale would fail.
 */
export async function listPrompt(signer: Signer, id: number, amount: number, currency: Currency, parentCreator?: string | null) {
  if (isStable(currency)) {
    if (parentCreator && !(await hasTrust(parentCreator, currency))) {
      throw new ChainError(`The original creator can't receive ${currency} yet, so price this remix in XLM for now.`)
    }
    if (!(await hasTrust(signer.address, currency))) await trust(signer, currency)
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
