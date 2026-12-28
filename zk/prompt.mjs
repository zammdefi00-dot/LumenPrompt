// The circuit's input and commitment, computed in JavaScript. Shared by zk/build.mjs and the web
// server (web/src/lib/zk.ts keeps an identical copy) so the prover and the checker agree.
import { buildPoseidon } from 'circomlibjs'

export const CHUNKS = 32
export const MAX_BYTES = CHUNKS * 31

export function promptBytes(prompt) {
  const b = Buffer.from(prompt, 'utf8')
  if (b.length === 0 || b.length > MAX_BYTES) throw new Error(`prompt must be 1–${MAX_BYTES} bytes`)
  if (b.includes(0)) throw new Error('prompt contains a zero byte')
  const out = new Array(MAX_BYTES).fill(0)
  b.forEach((v, i) => (out[i] = v))
  return out
}

export const witnessInput = (prompt, salt) => ({ bytes: promptBytes(prompt).map(String), salt: salt.toString() })

let poseidon
export async function commitment(prompt, salt) {
  poseidon ??= await buildPoseidon()
  const bytes = promptBytes(prompt)
  const chunks = []
  for (let k = 0; k < CHUNKS; k++) {
    let acc = 0n
    for (let j = 30; j >= 0; j--) acc = acc * 256n + BigInt(bytes[k * 31 + j])
    chunks.push(acc)
  }
  const h0 = poseidon(chunks.slice(0, 16))
  const h1 = poseidon([h0, ...chunks.slice(16, 31)])
  const h2 = poseidon([h1, chunks[31], salt])
  return poseidon.F.toObject(h2)
}
