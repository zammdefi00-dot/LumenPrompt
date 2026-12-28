//! Groth16 verification over BN254 for the prompt_stats circuit (zk/prompt_stats.circom).
//!
//! Public signals, in the circuit's order: [commitment, length, words].
//! Check: e(-A, B) · e(alpha, beta) · e(vk_x, gamma) · e(C, delta) == 1,
//! with vk_x = IC[0] + commitment·IC[1] + length·IC[2] + words·IC[3].

use crate::vk;
use soroban_sdk::{
    contracttype,
    crypto::bn254::{Bn254Fr, Bn254G1Affine, Bn254G2Affine},
    vec, BytesN, Env, U256,
};

/// The proof a creator sends with `mint`, and the statement it proves.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ZkProof {
    /// Poseidon commitment to the prompt bytes and a secret salt (a BN254 scalar, big-endian).
    pub commitment: BytesN<32>,
    pub length: u32,
    pub words: u32,
    /// Groth16 proof points, in Ethereum's encoding.
    pub a: BytesN<64>,
    pub b: BytesN<128>,
    pub c: BytesN<64>,
}

/// The BN254 scalar field modulus r, big-endian.
const R: [u8; 32] = [
    0x30, 0x64, 0x4e, 0x72, 0xe1, 0x31, 0xa0, 0x29, 0xb8, 0x50, 0x45, 0xb6, 0x81, 0x81, 0x58, 0x5d,
    0x28, 0x33, 0xe8, 0x48, 0x79, 0xb9, 0x70, 0x91, 0x43, 0xe1, 0xf5, 0x93, 0xf0, 0x00, 0x00, 0x01,
];

fn g1(env: &Env, b: &[u8; 64]) -> Bn254G1Affine {
    Bn254G1Affine::from_bytes(BytesN::from_array(env, b))
}

fn g2(env: &Env, b: &[u8; 128]) -> Bn254G2Affine {
    Bn254G2Affine::from_bytes(BytesN::from_array(env, b))
}

pub fn verify(env: &Env, zk: &ZkProof) -> bool {
    // A commitment of r or more would be reduced and could stand for a different stored value.
    let commitment = U256::from_be_bytes(env, &zk.commitment.clone().into());
    if commitment >= U256::from_be_bytes(env, &BytesN::from_array(env, &R).into()) {
        return false;
    }
    let bn = env.crypto().bn254();
    let signals = [
        Bn254Fr::from_u256(commitment),
        Bn254Fr::from_u256(U256::from_u32(env, zk.length)),
        Bn254Fr::from_u256(U256::from_u32(env, zk.words)),
    ];
    let mut vk_x = g1(env, &vk::IC[0]);
    for (i, s) in signals.iter().enumerate() {
        let term = bn.g1_mul(&g1(env, &vk::IC[i + 1]), s);
        vk_x = bn.g1_add(&vk_x, &term);
    }
    let a = Bn254G1Affine::from_bytes(zk.a.clone());
    let b = Bn254G2Affine::from_bytes(zk.b.clone());
    let c = Bn254G1Affine::from_bytes(zk.c.clone());
    bn.pairing_check(
        vec![env, -a, g1(env, &vk::ALPHA), vk_x, c],
        vec![
            env,
            b,
            g2(env, &vk::BETA),
            g2(env, &vk::GAMMA),
            g2(env, &vk::DELTA),
        ],
    )
}
