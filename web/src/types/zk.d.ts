// Minimal types for the two ZK libraries, which ship none.
declare module 'snarkjs' {
  type Proof = { pi_a: string[]; pi_b: string[][]; pi_c: string[] }
  export const groth16: {
    fullProve(
      input: Record<string, unknown>,
      wasm: string,
      zkey: string,
      logger?: unknown,
      wtnsCalcOptions?: unknown,
      proverOptions?: { singleThread?: boolean },
    ): Promise<{ proof: Proof; publicSignals: string[] }>
  }
}
declare module 'circomlibjs' {
  type Poseidon = ((inputs: (bigint | Uint8Array)[]) => Uint8Array) & { F: { toObject(x: Uint8Array): bigint } }
  export function buildPoseidon(): Promise<Poseidon>
}
