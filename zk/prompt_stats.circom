pragma circom 2.1.6;

// Proves facts about a hidden prompt without revealing it:
//   commitment = Poseidon(prompt bytes, salt)   (stored on-chain at mint)
//   length     = number of bytes in the prompt
//   words      = number of words (runs of bytes that are not spaces)
// The prompt is up to N*31 bytes of UTF-8, zero-padded at the end.

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";

template PromptStats(N) {
    var B = N * 31;
    signal input bytes[B];
    signal input salt;
    signal output commitment;
    signal output length;
    signal output words;

    // every input is a byte
    component isByte[B];
    for (var i = 0; i < B; i++) {
        isByte[i] = Num2Bits(8);
        isByte[i].in <== bytes[i];
    }

    // nz[i] = 1 if bytes[i] is not 0; zero padding may only come after the prompt
    component isZero[B];
    signal nz[B];
    for (var i = 0; i < B; i++) {
        isZero[i] = IsZero();
        isZero[i].in <== bytes[i];
        nz[i] <== 1 - isZero[i].out;
    }
    for (var i = 0; i + 1 < B; i++) {
        nz[i + 1] * (1 - nz[i]) === 0;
    }
    var len = 0;
    for (var i = 0; i < B; i++) {
        len += nz[i];
    }
    length <== len;

    // a word starts wherever a non-space byte follows a space (or the start)
    component isSpace[B];
    signal letter[B];
    signal start[B];
    for (var i = 0; i < B; i++) {
        isSpace[i] = IsEqual();
        isSpace[i].in[0] <== bytes[i];
        isSpace[i].in[1] <== 32;
        letter[i] <== nz[i] * (1 - isSpace[i].out);
    }
    start[0] <== letter[0];
    for (var i = 1; i < B; i++) {
        start[i] <== letter[i] * (1 - letter[i - 1]);
    }
    var w = 0;
    for (var i = 0; i < B; i++) {
        w += start[i];
    }
    words <== w;

    // pack 31 bytes per field element, little-endian, then hash with Poseidon
    signal chunk[N];
    for (var k = 0; k < N; k++) {
        var acc = 0;
        var f = 1;
        for (var j = 0; j < 31; j++) {
            acc += bytes[k * 31 + j] * f;
            f = f * 256;
        }
        chunk[k] <== acc;
    }
    component h0 = Poseidon(16);
    for (var k = 0; k < 16; k++) {
        h0.inputs[k] <== chunk[k];
    }
    component h1 = Poseidon(16);
    h1.inputs[0] <== h0.out;
    for (var k = 16; k < 31; k++) {
        h1.inputs[k - 15] <== chunk[k];
    }
    component h2 = Poseidon(3);
    h2.inputs[0] <== h1.out;
    h2.inputs[1] <== chunk[31];
    h2.inputs[2] <== salt;
    commitment <== h2.out;
}

component main = PromptStats(32);
