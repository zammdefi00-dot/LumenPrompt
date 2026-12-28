// Bring USDC from Base Sepolia to Stellar testnet with Circle CCTP V2. No bridge of ours, no relayer:
// 1. burn USDC on Base Sepolia (depositForBurnWithHook), naming Circle's CctpForwarder on Stellar,
// 2. Circle attests the burn (standard transfer, about 15–20 minutes),
// 3. anyone calls mint_and_forward(message, attestation) on the forwarder, which mints the USDC and
//    passes it to the Stellar address written in the hook data, in one transaction.
// Contract addresses: developers.circle.com/cctp/references/stellar-contracts and the CCTP EVM docs.
import { Contract, StrKey, xdr } from '@stellar/stellar-sdk'
import { concatHex, encodeFunctionData, pad, parseAbi, stringToHex, toHex, type Hex } from 'viem'
import { Buffer } from 'buffer'
import { NET } from './chain'

export const BASE_SEPOLIA = {
  chainId: 84532,
  hexChainId: '0x14a34',
  name: 'Base Sepolia',
  rpc: 'https://sepolia.base.org',
  explorer: 'https://sepolia.basescan.org',
  domain: 6,
  usdc: '0x036CbD53842c5426634e7929541eC2318f3dCF7e' as Hex,
  tokenMessenger: '0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA' as Hex,
}
export const STELLAR_DOMAIN = 27
export const FORWARDER = 'CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ'
export const IRIS = 'https://iris-api-sandbox.circle.com'
/** Standard transfer. Fast transfer (1000) is not offered for Stellar. */
const FINALITY = 2000
/** Upper bound on Circle's fee, in USDC's 6-decimal units on EVM (Circle charges 0 for standard today). */
const MAX_FEE = BigInt(500)

const abi = parseAbi([
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function balanceOf(address owner) view returns (uint256)',
  'function depositForBurnWithHook(uint256 amount, uint32 destinationDomain, bytes32 mintRecipient, address burnToken, bytes32 destinationCaller, uint256 maxFee, uint32 minFinalityThreshold, bytes hookData)',
])

/** A Stellar contract id as the raw 32 bytes CCTP calls an address. */
export const contractBytes32 = (c: string) => toHex(StrKey.decodeContract(c)) as Hex

/**
 * Tells the forwarder where to send the USDC: 24 reserved zero bytes, version 0 (uint32), the
 * recipient's length (uint32), then the recipient's G... address as text (not decoded bytes).
 */
export function hookData(stellarAddress: string): Hex {
  if (!StrKey.isValidEd25519PublicKey(stellarAddress)) throw new Error('That is not a Stellar G... address.')
  const recipient = stringToHex(stellarAddress)
  return concatHex([pad('0x', { size: 24 }), pad(toHex(0), { size: 4 }), pad(toHex((recipient.length - 2) / 2), { size: 4 }), recipient])
}

/** USDC has 6 decimals on EVM chains (7 on Stellar; the mint scales it). */
export const toUnits = (usdc: number) => BigInt(Math.round(usdc * 1e6))

export const approveData = (amount: bigint) =>
  encodeFunctionData({ abi, functionName: 'approve', args: [BASE_SEPOLIA.tokenMessenger, amount] })
export const allowanceData = (owner: Hex) =>
  encodeFunctionData({ abi, functionName: 'allowance', args: [owner, BASE_SEPOLIA.tokenMessenger] })
export const balanceData = (owner: Hex) => encodeFunctionData({ abi, functionName: 'balanceOf', args: [owner] })

/** The burn. mintRecipient and destinationCaller must both be the forwarder, or the USDC is stuck. */
export function burnData(amount: bigint, stellarAddress: string) {
  const fwd = contractBytes32(FORWARDER)
  return encodeFunctionData({
    abi,
    functionName: 'depositForBurnWithHook',
    args: [amount, STELLAR_DOMAIN, fwd, BASE_SEPOLIA.usdc, fwd, MAX_FEE, FINALITY, hookData(stellarAddress)],
  })
}

export type Attested = { status: 'complete'; message: Hex; attestation: Hex } | { status: 'pending'; detail: string }

/** Asks Circle's attestation service (sandbox) about a burn on Base Sepolia. */
export async function attestation(burnTx: string): Promise<Attested> {
  const r = await fetch(`${IRIS}/v2/messages/${BASE_SEPOLIA.domain}?transactionHash=${burnTx}`)
  if (r.status === 404) return { status: 'pending', detail: 'Circle has not seen the burn yet.' }
  if (!r.ok) return { status: 'pending', detail: `Circle answered ${r.status}.` }
  const m = ((await r.json()) as { messages?: { status: string; message: Hex; attestation: string }[] }).messages?.[0]
  if (!m) return { status: 'pending', detail: 'Circle has not seen the burn yet.' }
  if (m.status !== 'complete' || !m.attestation.startsWith('0x')) {
    return { status: 'pending', detail: 'Waiting for Base Sepolia to finalise the burn (about 15–20 minutes).' }
  }
  return { status: 'complete', message: m.message, attestation: m.attestation as Hex }
}

/** The Stellar call that finishes the transfer. Anyone can send it; it pays a normal network fee. */
export function mintOp(message: Hex, att: Hex) {
  const bytes = (h: Hex) => xdr.ScVal.scvBytes(Buffer.from(h.slice(2), 'hex'))
  return new Contract(FORWARDER).call('mint_and_forward', bytes(message), bytes(att))
}

export const evmTxUrl = (hash: string) => `${BASE_SEPOLIA.explorer}/tx/${hash}`
export const usdcSac = () => NET.usdc
