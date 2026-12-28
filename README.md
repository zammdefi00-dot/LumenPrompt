# LumenPrompt

**Own the prompt, not just the picture.**

**Live:** https://lumenprompt.vercel.app (Stellar testnet) · **Contract:** [`CACAANWC…HAZZ`](https://stellar.expert/explorer/testnet/contract/CACAANWCQDBZSGRG3NKI57QUNND6YHAJWTROO6HSNOTHZA2MXV5KHAZZ)

LumenPrompt is a marketplace for AI image prompts, built on Stellar. Creators sell the prompt behind an image, and buyers can check it before paying:

- Anyone can see the image.
- To read the prompt, you buy it in **XLM, USDC or EURC**, and **95% reaches the creator in the same transaction**.
- Before you pay, a **zero-knowledge proof** checked by the contract tells you how long the prompt is, so you know you aren't buying three words.
- People can pay with USDC they hold on Base, via **Circle CCTP**.
- **AI agents** can buy prompts over **HTTP 402**.

## Team

- **Lead builder:** [zammdefi00-dot](https://github.com/zammdefi00-dot)
- **Co-builder:** [witman01](https://github.com/witman01) (Witman), who also entered [n.wallet](https://github.com/witman01/nwallet) in this hackathon

## Contents

[For judges](#for-judges-a-2-minute-check) · [The problem](#the-problem) · [The solution](#the-solution) · [Who uses it](#who-uses-it-and-why-they-come-back) · [Full Orbit tracks](#what-it-covers-from-full-orbit) · [Screenshots](#screenshots) · [Proof on testnet](#proof-on-testnet) · [Zero-knowledge proofs](#zero-knowledge-proof-of-what-youre-buying) · [Stablecoins](#two-stablecoins-usdc-and-eurc) · [Cross-chain](#cross-chain-bring-usdc-from-base-with-circle-cctp) · [Agents](#ai-agents-pay-over-http-402) · [Money](#how-the-money-moves) · [Architecture](#architecture) · [Why Stellar](#why-stellar) · [Run it](#run-it) · [Honest limits](#honest-limits)

## For judges: a 2-minute check

You don't need a wallet extension or any XLM.

1. Open the site and click **Connect → Use a demo wallet**. This creates a testnet key in your browser, and friendbot funds it.
2. Open any prompt from **Market**. Under the image you'll see **"Proven without showing it: N words, M characters"**. The contract checked a Groth16 proof of those numbers when the prompt was minted.
3. For a prompt priced in USDC, click **Get $… USDC with XLM**. In one transaction, the site adds a USDC trustline and swaps test XLM for Circle's testnet USDC on the Stellar exchange. Then click **Buy**.
4. Click **Show the prompt**. You sign a message, and the server checks that the contract says you own the prompt. It then shows **"Matches the fingerprint recorded on Stellar and the ZK commitment"**: the text hashes to the SHA-256 stored on-chain, and it opens the Poseidon commitment that the proof was about.
5. Go to **Create**, write a prompt and click **Generate**. The server builds a zero-knowledge proof (about 1 second). Click **Mint**: your wallet sends the proof, and the contract verifies it before recording the prompt.
6. **For agents** → **Run an agent**: a fresh agent wallet reads the catalog, chooses a prompt by its proven word count, gets *402 Payment Required*, pays in USDC and receives the prompt.
7. **Bridge USDC**: connect MetaMask on Base Sepolia, burn test USDC, and mint it into your Stellar wallet through Circle's CCTP.

Every step links to its transaction on stellar.expert. The home page shows live activity read from contract events.

## The problem

The prompt behind a good AI image is the real work. Someone spent hours finding the right words, lighting terms, camera language and style references, and it can take dozens of tries. Today that work has nowhere good to go:

- **It gets copied for free.** Prompts are pasted into Discord servers and screenshot threads, and the person who wrote one gets nothing when it spreads.
- **The marketplaces that exist take a big cut and pay slowly.** Typical prompt shops keep around 20% and hold payouts for weeks, with minimum withdrawal amounts that hit creators in Lagos, Manila or São Paulo hardest. Card payouts often don't reach those countries at all.
- **Buyers buy blind.** You can't see a prompt before you pay, which is the whole point, so you can't tell a carefully engineered 120-word prompt from "a cat, 4k". The seller's word is all you get.
- **Remixing pays no one upstream.** When someone builds on your prompt and sells the result, the original author gets nothing.
- **AI agents can't buy at all.** Image-generation agents increasingly need styles and prompts, but every marketplace assumes a human with a card and an account.

## The solution

| Problem | What LumenPrompt does |
|---|---|
| Copied for free | The prompt is encrypted (AES-256-GCM) and stored on Stellar. Only the creator and buyers can open it, and the contract records who has access. |
| High fees, slow payouts | `buy()` splits the price in one transaction: **95% to the creator, 5% to the platform**. Nobody holds a balance and there is nothing to withdraw. |
| Payouts that don't reach you | Prices can be in XLM, **USDC** (dollars) or **EURC** (euros), all native Stellar assets. Creators get paid in a stablecoin anywhere Stellar reaches. |
| Buying blind | Every mint carries a **Groth16 zero-knowledge proof** of the prompt's length and word count, and the contract verifies it with Stellar's BN254 host functions. The size is guaranteed without revealing the text. |
| Remixes pay no one upstream | A remix must point to a prompt the remixer owns. On every sale of the remix, **10% goes to the original creator**, enforced by the contract (85/10/5). |
| Buyers stuck on other chains | The **Bridge** page brings USDC from Base to Stellar with **Circle CCTP V2**: burn on Base, Circle attests, mint on Stellar. There's no wrapped token and we run no bridge. |
| Agents can't buy | An **HTTP 402** endpoint in the x402 style. The agent signs a Soroban `buy()` and gets the prompt and a receipt back. No account or API key. |

## Who uses it, and why they come back

**Use cases**

- **A prompt engineer** in Lagos sells a polished "cinematic night market" prompt for $2 USDC, has the money on Stellar seconds later, and cashes out locally through a Stellar anchor.
- **A designer** on a deadline needs a consistent product-photo style. They buy a prompt and see its proven size before paying, then reuse it across a whole campaign.
- **A remixer** buys a stained-glass koi prompt, adapts it into an aquarium scene and sells it. The original author earns 10% of every sale without asking.
- **An image agent**, say a bot that makes thumbnails for a blog, needs a style. It queries the catalog, keeps only prompts with at least 10 proven words, pays $1.50 USDC over HTTP 402 and generates the image. No human is involved.
- **A European creator** prices in **EURC** and gets euros, with no FX step.
- **A buyer whose USDC sits on Base** bridges it to Stellar with CCTP in one flow, then spends it here.

**Why they come back**

- **Creators** come back because sales keep arriving while they're away. Their profile page shows earnings per currency, read straight from the contract, and remixes of their work keep paying them.
- **Buyers** come back because the library grows, and each purchase stays theirs forever. The access is recorded on-chain, so they can open the prompt again from any wallet session.
- **Agents** come back because buying is one HTTP round trip, with no signup and no rate card to negotiate.

## What it covers from Full Orbit

Stellar Hacks: Full Orbit lists this year's upgrades: agentic payments, ZK verifiers, new stablecoins and cross-chain rails. LumenPrompt uses each one where it does real work:

| Full Orbit theme | In LumenPrompt | Where it does a job |
|---|---|---|
| **ZK verifiers** (BN254 host functions) | Groth16 proof of prompt length and word count, verified **on-chain** in `mint` | Buyers know what they're paying for. Agents filter by proven size. |
| **Stablecoins** (USDC and EURC) | Price in XLM, USDC or EURC, paid through each asset's Stellar Asset Contract. Earnings are tracked per token. | Creators earn dollars or euros. Buyers swap XLM for the stablecoin on the Stellar exchange in one click. |
| **Cross-chain rails** (Circle CCTP V2) | `/bridge`: Base Sepolia → Stellar through Circle's CctpForwarder | Buyers with USDC on another chain can pay here. |
| **Agentic payments** (x402 pattern) | `/api/agent/prompts/{id}` answers 402, takes a signed `buy()` in `X-PAYMENT` and returns `X-PAYMENT-RESPONSE` | Machines can buy creative work, and creators get paid by them. |
| **DeFi** | Atomic three-way split in `buy()`, plus path payments on the Stellar DEX | No escrow and no custody. |

## Screenshots

| | |
|---|---|
| ![Home](docs/screenshots/1-hero.png) | ![Market](docs/screenshots/2-market.png) |
| ![Proven in zero knowledge before you buy](docs/screenshots/3-zk-proven-before-you-buy.png) | ![Bought and revealed](docs/screenshots/4-bought-and-revealed.png) |
| ![Creator earnings in XLM, USDC and EURC](docs/screenshots/5-creator-earnings.png) | ![An AI agent pays over HTTP 402](docs/screenshots/6-ai-agent-pays-402.png) |
| ![Bridge USDC from Base with Circle CCTP](docs/screenshots/7-bridge-usdc-from-base.png) | ![Create, with a ZK proof ready](docs/screenshots/8-create-with-zk-proof.png) |

## Proof on testnet

Contract v3: [`CACAANWCQDBZSGRG3NKI57QUNND6YHAJWTROO6HSNOTHZA2MXV5KHAZZ`](https://stellar.expert/explorer/testnet/contract/CACAANWCQDBZSGRG3NKI57QUNND6YHAJWTROO6HSNOTHZA2MXV5KHAZZ) (wasm sha256 `d74593db…fdc71`).

Accepted tokens, fixed at deploy:
- XLM [`CDLZ…CYSC`](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC)
- Circle USDC [`CBIE…DAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA)
- Circle EURC [`CCUU…MCGZ`](https://stellar.expert/explorer/testnet/contract/CCUUDM434BMZMYWYDITHFXHDMIVTGGD6T2I5UKNX5BSLXLW7HVR4MCGZ)

| Step | Transaction |
|---|---|
| Prompt #1 minted; the contract verified its ZK proof (21 words, 126 characters) | [31c12bee…](https://stellar.expert/explorer/testnet/tx/31c12beec22f31913d5cc88bdadf51e2f49568c3d382990a96298cea5507fc65) |
| Prompt #8 minted and listed at €3.00 EURC | [40ff99ff…](https://stellar.expert/explorer/testnet/tx/40ff99ff1d5d3cb6eb478263132a6fe086d8c1116a6a354e0fea6711b1e77fc4) |
| Buyer swaps 1.24 XLM for 2 USDC on the Stellar exchange | [0146ac2d…](https://stellar.expert/explorer/testnet/tx/0146ac2dbee674cd45a0ba31ff672e84655e7d9ff37760b982a022d239b0a910) |
| #2 bought in USDC: $1.90 to the creator and a $0.10 fee, in one transaction | [663b9eef…](https://stellar.expert/explorer/testnet/tx/663b9eef053d3f8a645ecb9637288cf9035c0e8ef63f62af34cd7fe4e3dd96a1) |
| #1 bought in XLM: 4.75 XLM to the creator and a 0.25 XLM fee | [95ab9bb7…](https://stellar.expert/explorer/testnet/tx/95ab9bb762fbb128df5bbbe06d035467dff830c50218be764a387eaca8aa0a9d) |
| #9 minted as a remix of #1, with its own proof | [1dbe46b5…](https://stellar.expert/explorer/testnet/tx/1dbe46b5bb1c52b1c150e75423a64fa83a1004b18dd7ba76d078362757046a19) |
| An AI agent buys #6 over HTTP 402 and pays $1.50 USDC | [43bc3a21…](https://stellar.expert/explorer/testnet/tx/43bc3a21af95b346dc77207f7f429a2e0005dc845e76bf18321645ce20fa1fea) |

A mint, including the on-chain pairing check, costs about **0.015–0.019 XLM** in fees.

## Zero-knowledge: proof of what you're buying

A sealed prompt has a problem: the buyer can't see what they're getting. LumenPrompt proves facts about the hidden text without revealing it.

**The statement** ([`zk/prompt_stats.circom`](zk/prompt_stats.circom), about 21,700 constraints):

> I know a prompt (up to 992 bytes) and a secret salt such that `Poseidon(prompt, salt) = C`, the prompt is `L` bytes long, and it has `W` words.

- **Public signals:** `[C, L, W]`. **Private inputs:** the prompt bytes and the salt.
- **Length and words:** the circuit constrains each byte to 8 bits and checks that padding only comes at the end. A word is counted where a non-space byte follows a space or the start.
- **Commitment:** the bytes are packed into 32 chunks of 31 bytes and hashed with Poseidon, with the salt included so the commitment reveals nothing.

**Where it is checked:** in the contract. `mint(…, zk: ZkProof)` runs Groth16 verification with Soroban's BN254 host functions (`g1_mul`, `g1_add`, `pairing_check`). If the proof doesn't verify, the contract refuses the mint with `BadProof`. It also refuses a commitment that isn't a canonical field element, and prompts under 8 characters or 2 words (`TooShort`). The proven `length`, `words` and `commitment` are stored in the prompt record and shown on every card. Anyone can call `verify_proof` to check a proof without minting.

**How it closes the loop:** when a buyer opens a prompt, the server recomputes the Poseidon commitment from the text and the sealed salt. It shows "matches the ZK commitment" and gives the buyer the salt, so they can recompute it themselves.

**Setup:**
- Phase 1 is the public Perpetual Powers of Tau (PSE, `ppot_0080_15`).
- Phase 2 is one contribution plus a random beacon, using the hash of Stellar mainnet ledger 66,226,397 (`0bf2dcea…3293`).
- [`zk/build.mjs`](zk/build.mjs) rebuilds everything and writes the verifying key into [`vk.rs`](contracts/lumen-prompt/src/vk.rs), plus a real proof as a test fixture.

## Two stablecoins: USDC and EURC

The contract takes a fixed list of tokens at deploy: XLM, Circle's USDC and Circle's EURC. `list(creator, id, price, token)` refuses any other token (`BadToken`), and `buy()` pays out in whichever token the creator chose. `stats` keeps earnings **per token** in a `Map<Address, i128>`, and the profile page shows XLM, USDC and EURC earned.

Stablecoins on Stellar are classic assets, so the site handles trustlines:
- Listing in a stablecoin adds the seller's trustline.
- Before listing a remix in a stablecoin, the site checks that the original creator can receive it, so their 10% doesn't fail the sale.
- Buyers can click **Get … with XLM**, which runs a `pathPaymentStrictReceive` on the Stellar exchange together with the trustline in one transaction.

## Cross-chain: bring USDC from Base with Circle CCTP

[`/bridge`](https://lumenprompt.vercel.app/bridge) moves testnet USDC from **Base Sepolia** to your Stellar wallet with **Circle CCTP V2** (Stellar is domain 27). It uses no bridge contract or relayer of ours:

1. **Burn on Base.** MetaMask approves and calls `depositForBurnWithHook` on Circle's TokenMessengerV2.
   - `mintRecipient` and `destinationCaller` are both Circle's **CctpForwarder** on Stellar, as a raw 32-byte contract id.
   - The hook data is 24 reserved bytes, a version, a length, then your **G… address as text** ([`web/src/lib/cctp.ts`](web/src/lib/cctp.ts)).
2. **Circle attests.** The page polls Circle's Iris sandbox API until the standard transfer is final (about 15–20 minutes). You can close the page and resume later with the burn hash.
3. **Mint on Stellar.** Your Stellar wallet calls `mint_and_forward(message, attestation)` on the forwarder, which mints the USDC and forwards it to you in one transaction. USDC has 6 decimals on EVM and 7 on Stellar; the mint scales it.

There is also a command-line version: `EVM_KEY=0x… STELLAR_SECRET=S… node web/scripts/bridge.mjs 1`.

## AI agents: pay over HTTP 402

Agents can buy prompts without a person in the loop. Try it at [/agents](https://lumenprompt.vercel.app/agents) (press **Run an agent**) or run `cd web && node scripts/agent.mjs`.

1. `GET /api/agent/prompts` lists what's for sale for free, including each prompt's **proven** word count and length.
2. `GET /api/agent/prompts/{id}` answers **402 Payment Required** with the amount, the asset and the contract call to sign: `buy(agent, id)`.
3. The agent signs that Soroban transaction and sends the request again with an `X-PAYMENT` header (base64 JSON, `scheme: "exact"`, `network: "stellar-testnet"`).
4. The server checks the transaction does exactly one thing, buying this prompt for the signer. It then submits it, confirms access with the contract, and returns the prompt with an `X-PAYMENT-RESPONSE` receipt and the ZK commitment check.

This follows the x402 pattern, with LumenPrompt acting as its own facilitator. Payments that buy a different prompt, call another function or are malformed get a 402 with a reason.

## How the money moves

| Sale | Creator | Original creator | Platform |
|---|---|---|---|
| Original prompt, 10 XLM | 9.5 | – | 0.5 |
| Remix, $10 USDC | $8.50 | $1.00 | $0.50 |
| Original prompt, €4 EURC | €3.80 | – | €0.20 |

All transfers happen inside `buy()`. There's no balance held by the platform and nothing to withdraw. A test checks that the parts always add up to the price.

## Architecture

```
                         ┌──────────────── Next.js on Vercel ────────────────┐
 Create page ──prompt──► │ /api/generate                                      │
                         │   seal {prompt, seed, salt} with AES-256-GCM       │
                         │   snarkjs: Groth16 proof of [commitment, len, words]│
                         └───────┬────────────────────────────────────────────┘
                                 │ sealed bytes, SHA-256, proof
                                 ▼
 wallet signs mint(title, image, hash, sealed, parent, zk) ──► LumenPrompt contract (Soroban)
                                                                 │ BN254 pairing check of the proof
                                                                 │ stores prompt + proven length/words
 Buyer: buy(id) in XLM / USDC / EURC ──► SAC transfers: creator 95 (or 85 + 10 original) / platform 5
 Reveal: SEP-53 signed message ──► /api/reveal ── has_access? ──► opens prompt, checks SHA-256 + Poseidon
 Agent:  GET /api/agent/prompts/{id} ──402──► signed buy() in X-PAYMENT ──► submitted ──► prompt + receipt
 Bridge: Base Sepolia depositForBurnWithHook ──► Circle Iris attestation ──► CctpForwarder.mint_and_forward
```

**Contract** ([`contracts/lumen-prompt`](contracts/lumen-prompt), Rust, soroban-sdk 30):

- `mint(creator, title, image, hash, sealed, parent, zk)` verifies the Groth16 proof and stores the prompt with its proven length, word count and commitment. A remix must point to a parent the creator has access to.
- `list(creator, id, price, token)` and `unlist` are creator-only. The price is checked, and the token must be one of the three.
- `buy` refuses your own prompt, a second purchase and unlisted prompts. It pays out, then records access.
- `verify_proof`, `has_access`, `get`, `page`, `count`, `stats` (per-token earnings), `tokens` and `platform` are reads.
- Events `minted` (with proven length and words), `listed`, `unlisted` and `bought` (with the token) drive the activity feed.
- **There is no admin and no upgrade function.** Nobody can change the split, the tokens or the verifying key after deployment.

**Site** ([`web`](web), Next.js 16, TypeScript, Tailwind 4): market with filters, prompt pages with the ZK panel, create and remix, creator profiles with per-currency earnings, the agent endpoint and demo, the CCTP bridge, and a live feed from contract events.

**ZK** ([`zk`](zk)): circom 2.2 circuit, circomlib Poseidon, snarkjs Groth16.

## Why Stellar

- **The fees fit the price.** A $1.50 prompt has to be cheap to sell. A Stellar transaction costs a fraction of a cent, even with an on-chain pairing check (about 0.015 XLM).
- **Real stablecoins, natively.** Circle issues USDC and EURC directly on Stellar, and the built-in exchange means "pay with XLM, receive USDC" takes one path payment.
- **A payout reaches the creator immediately.** It settles in about 5 seconds, and anchors connect Stellar balances to local bank accounts and mobile money in many of the countries our creators live in.
- **Protocol-level ZK.** BN254 host functions make on-chain Groth16 verification affordable, so "trust me, it's a long prompt" becomes something the chain checks.
- **CCTP V2 on Stellar.** Native USDC arrives from other chains without a wrapped token.
- **Soroban's auth model** lets an agent sign one exact `buy()` and hand it over, which is what makes the 402 flow safe.

## Run it

```bash
# contract
cargo test                      # 18 tests, including real Groth16 proofs
stellar contract build

# ZK (optional: the built circuit and keys are committed in web/zk)
cd zk && npm install && node build.mjs path/to/ppot_0080_15.ptau

# site
cd web
cp .env.example .env.local      # set LP_SEAL_KEY to 64 hex characters (openssl rand -hex 32)
npm install
npm run dev
```

The deployed contract and token ids are in `web/src/lib/network.json`.

## Tests

`cargo test` runs 18 contract tests:
- **ZK:** a valid proof is accepted and its numbers stored. The contract refuses proofs claiming a different length, word count or commitment, a tampered proof, a non-canonical commitment, and prompts that are too short.
- **Money:** the 95/5 split, the remix split (85/10/5), and splits always summing to the price.
- **Tokens:** pricing and paying in USDC and in EURC, and refusing any other token.
- **Rules:** refusing self-purchase and double purchase, creator-only listing, unlisted prompts, a buyer without enough money, bad input, page order, and required signatures.

The site was also tested end to end in a browser:
- a demo wallet gets USDC, buys a prompt, and the reveal shows both the hash and the ZK commitment matching;
- a demo wallet creates a prompt, and the contract verifies its proof at mint;
- the agent script buys over 402.

## Honest limits

- **Testnet only.**
- **The server holds the seal key.** The contract decides who has access. The server opens the sealed prompt only for an address the contract says has access, after checking that address's signature. The server also builds the proof from the same text it seals, so the link between the sealed text and the commitment rests on the server until a buyer checks it with the salt they receive. A future version could encrypt to the buyer's key and let creators prove in the browser.
- **The ZK setup's phase 2 has one contributor plus a public beacon,** not a multi-party ceremony. That's fine for testnet; mainnet would need a proper ceremony.
- **The ZK proof covers size, not quality.** It guarantees length and word count. It can't say whether the prompt is good.
- **EURC on testnet has no exchange liquidity yet.** EURC prices, payouts and earnings work in the contract (tested). Buying an EURC-priced prompt on the site needs EURC from Circle's faucet until an EURC offer exists on the testnet exchange.
- **The CCTP bridge hasn't completed a live transfer yet.** The encoding follows Circle's documented layout and their reference demo, and the contracts and calls were checked against testnet, but a full Base Sepolia → Stellar run needs Base Sepolia ETH and USDC. Standard transfers take about 15–20 minutes.
- **Images come from Pollinations** (model flux). Its free tier allows one new image every 45 seconds per network, so a brand-new prompt's image can show "still rendering" for a minute. Each image is rendered once, then cached.
- **Prompts #1–#10 were minted by the builders** from test wallets, to fill the market and test every flow end to end.
- **Demo wallets** keep a testnet secret key in the browser's localStorage. They're for trying the site, not for real money.
- The activity feed reads recent contract events from the public RPC, so it shows roughly the last day.
