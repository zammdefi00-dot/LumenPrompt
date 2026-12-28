import 'server-only'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import * as snarkjs from 'snarkjs'
import { buildPoseidon } from 'circomlibjs'
import type { ZkProof } from './chain'

/**
 * Zero-knowledge proofs for prompts (circuit: zk/prompt_stats.circom).
 *
 * The proof says: "I know a prompt and a salt whose Poseidon commitment is C, and that prompt is
 * L bytes and W words long", without showing the prompt. The contract checks it with Stellar's
 * BN254 pairing host function before it will mint. This file mirrors zk/prompt.mjs exactly.
 */
export const CHUNKS = 32
export const MAX_BYTES = CHUNKS * 31
const R = BigInt('21888242871839275222246405745257275088548364400416034343698204186575808495617')
const DIR = path.join(process.cwd(), 'zk')

function promptBytes(prompt: string): number[] {
  const b = Buffer.from(prompt, 'utf8')
  if (b.length === 0 || b.length > MAX_BYTES) throw new Error(`A prompt can be at most ${MAX_BYTES} bytes.`)
  if (b.includes(0)) throw new Error('The prompt contains a zero byte.')
  const out = new Array<number>(MAX_BYTES).fill(0)
  b.forEach((v, i) => (out[i] = v))
  return out
}

/** A fresh random salt below the field size, so the commitment gives nothing away about the prompt. */
export const newSalt = () => BigInt('0x' + randomBytes(31).toString('hex')) % R

let poseidon: Awaited<ReturnType<typeof buildPoseidon>> | undefined
export async function commitment(prompt: string, salt: bigint): Promise<bigint> {
  poseidon ??= await buildPoseidon()
  const bytes = promptBytes(prompt)
  const chunks: bigint[] = []
  for (let k = 0; k < CHUNKS; k++) {
    let acc = BigInt(0)
    for (let j = 30; j >= 0; j--) acc = acc * BigInt(256) + BigInt(bytes[k * 31 + j])
    chunks.push(acc)
  }
  const h0 = poseidon(chunks.slice(0, 16))
  const h1 = poseidon([h0, ...chunks.slice(16, 31)])
  return poseidon.F.toObject(poseidon([h1, chunks[31], salt]))
}

export const hex32 = (n: string | bigint) => BigInt(n).toString(16).padStart(64, '0')
const g1 = (p: string[]) => hex32(p[0]) + hex32(p[1])
// Ethereum's G2 encoding, which Soroban uses: x.c1, x.c0, y.c1, y.c0.
const g2 = (p: string[][]) => hex32(p[0][1]) + hex32(p[0][0]) + hex32(p[1][1]) + hex32(p[1][0])

/** Builds the Groth16 proof (about a second on a laptop). */
export async function prove(prompt: string, salt: bigint): Promise<ZkProof> {
  const input = { bytes: promptBytes(prompt).map(String), salt: salt.toString() }
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(
    input,
    path.join(DIR, 'prompt_stats.wasm'),
    path.join(DIR, 'prompt_stats.zkey'),
  )
  return {
    commitment: hex32(publicSignals[0]),
    length: Number(publicSignals[1]),
    words: Number(publicSignals[2]),
    a: g1(proof.pi_a),
    b: g2(proof.pi_b),
    c: g1(proof.pi_c),
  }
}
