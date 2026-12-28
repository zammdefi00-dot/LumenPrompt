# LumenPrompt

**Own the prompt, not just the picture.**

**Live:** https://lumenprompt.vercel.app (Stellar testnet)

AI images are easy to copy. The prompt that made them is the real work, and right now it gets pasted into Discord for free or sold through marketplaces that keep 20% and hold your payout for weeks.

LumenPrompt is a prompt marketplace on Stellar. A creator writes a prompt, sees the image, and mints it. The prompt is sealed on-chain. Anyone can see the picture. To read the prompt, you buy it, priced in **XLM or USDC**. **95% goes to the creator in the same transaction.** If someone remixes a prompt they bought and sells the remix, the original creator gets 10% of every remix sale, forever, enforced by the contract.

## Screenshots

| | |
|---|---|
| ![Home](docs/screenshots/1-hero.png) | ![Creator and buyer](docs/screenshots/2-creator-and-buyer.png) |
| ![Market](docs/screenshots/3-market.png) | ![Pay in USDC](docs/screenshots/4-pay-in-usdc.png) |
| ![Prompt revealed](docs/screenshots/5-prompt-revealed.png) | ![Creator earnings](docs/screenshots/6-creator-earnings.png) |

## Team

- **Lead builder:** [zammdefi00-dot](https://github.com/zammdefi00-dot)
- **Co-builder:** [witman01](https://github.com/witman01) (Witman), who also entered [n.wallet](https://github.com/witman01/nwallet) in this hackathon

## For judges: a 2-minute check

No wallet extension and no XLM needed.

1. Open the site and click **Connect → Use a demo wallet**. A testnet key is created in your browser and funded by friendbot.
2. Go to **Create**, write a prompt, click **Generate**, then **Mint**. Leave "Put it on the market" ticked.
3. Open the site in a private window, start a second demo wallet, open your prompt from **Market**, and click **Buy**.
   For a prompt priced in USDC, click **Get $… USDC with XLM** first: the site adds a USDC trustline and swaps a little test XLM for Circle's testnet USDC on the Stellar exchange, in one transaction.
4. Click **Show the prompt**. You sign a message, the server checks the contract says you own it, and the prompt appears with **"Matches the fingerprint"** (its hash equals the one stored on-chain).
5. Click **Remix this prompt**. Your copy is prefilled; mint it and it shows **"Remix of #N"**.
6. Every step links to the transaction on stellar.expert. The home page shows the live activity read from contract events.

Freighter, xBull, Albedo, LOBSTR and others also work through Stellar Wallets Kit.

## Proof on testnet

Contract: [`CBA5ON2I532ZP4ZDCSLFUEEDJDVHRUPULBKCUV7LKHLLQWJYZY3WN3VI`](https://stellar.expert/explorer/testnet/contract/CBA5ON2I532ZP4ZDCSLFUEEDJDVHRUPULBKCUV7LKHLLQWJYZY3WN3VI)
(wasm sha256 `24cdf987…a34c`). Prices are in XLM's or USDC's Stellar Asset Contract: [`CDLZ…CYSC`](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) and [`CBIE…DAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) (Circle's testnet USDC).

| Step | Transaction |
|---|---|
| Prompt #1 minted | [e8c14876…](https://stellar.expert/explorer/testnet/tx/e8c1487685fbc6528cb9227a9a62cb84336e9442af1d40f33202339bc390efb8) |
| #2 listed at $2.00 USDC | [4a1ce932…](https://stellar.expert/explorer/testnet/tx/4a1ce9325f30d4bcdec90cbd8063a026934b2193ab2cacc12bb4900a58a0bd2b) |
| Buyer swaps 1.24 XLM for 2 USDC on the Stellar exchange | [b4069d24…](https://stellar.expert/explorer/testnet/tx/b4069d24686abefed3a7a450f5a856c7d50d3fadef1b1019a7e878e021207333) |
| #2 bought in USDC: $1.90 to the creator, $0.10 fee, one transaction | [2038b014…](https://stellar.expert/explorer/testnet/tx/2038b0140b874bd4e4b8f54418671633de7143adddd20e86d5a1aa4ed03b72d0) |
| #1 bought in XLM: 4.75 XLM to the creator, 0.25 XLM fee | [f118df6a…](https://stellar.expert/explorer/testnet/tx/f118df6aaf53cc1c711a9a4f52cda11d7a0ae796a0e6e52997f1cef7e6c92f5d) |
| #8 minted as a remix of #1 | [127ddc09…](https://stellar.expert/explorer/testnet/tx/127ddc09bc57dc0d33a1fad00f0f7a5c9593a612f26c4b6b864ff0f54d6ad1fe) |
| #6 bought in USDC through the site, by a new demo wallet | [7732f71f…](https://stellar.expert/explorer/testnet/tx/7732f71fcecbcc3f257496500b370f37cd44d5805febfdb98f84cdaf8a80db18) |

## For AI agents: pay over HTTP 402

Agents can buy prompts without a person in the loop. Try it at [/agents](https://lumenprompt.vercel.app/agents) (press **Run an agent**) or run `cd web && node scripts/agent.mjs`.

1. `GET /api/agent/prompts` lists what's for sale (free).
2. `GET /api/agent/prompts/{id}` answers **402 Payment Required** with the amount, the asset (XLM or USDC) and the contract call to sign: `buy(agent, id)`.
3. The agent signs that Soroban transaction and resends the request with an `X-PAYMENT` header (base64 JSON, `scheme: "exact"`, `network: "stellar-testnet"`).
4. The server checks the transaction does exactly one thing, buy this prompt for the signer, then submits it, confirms access with the contract, and returns the prompt with an `X-PAYMENT-RESPONSE` receipt.

This follows the x402 pattern. The payment payload is a signed Soroban transaction that LumenPrompt submits itself, rather than going through an outside x402 facilitator. Payments that buy a different prompt, call another function or are malformed are refused with 402 and a reason.

Proof: an agent swapped 0.93 XLM for 1.5 USDC ([8d7d1d9b…](https://stellar.expert/explorer/testnet/tx/8d7d1d9b48079838e284601a9714293d9191b00bbe42cd0414c0bd196e8102fc)) and bought prompt #6 over 402 ([3f9381b1…](https://stellar.expert/explorer/testnet/tx/3f9381b1180acaacbd9e8f3749cb3837249282d6ede4f247af9b89a3118c3e0f)); the creator received $1.425.

## How the money moves

| Sale | Creator | Original creator | Platform |
|---|---|---|---|
| Original prompt, 10 XLM | 9.5 | – | 0.5 |
| Remix, $10 USDC | $8.50 | $1.00 | $0.50 |

All transfers happen inside `buy()`, in whichever asset the creator chose when listing (XLM or USDC, both through their Stellar Asset Contracts). The contract accepts only those two; any other token is refused. There is no balance held by the platform and nothing to withdraw. A test checks the parts always add up to the price.

## How it works

```
 Create page ──► /api/generate ──► seal prompt + seed (AES-256-GCM)
                                     │  returns preview link, sealed bytes, SHA-256
                                     ▼
 wallet signs mint(title, image, hash, sealed, parent) ──► Soroban contract
                                                             │ stores sealed bytes + hash
 /api/img/[id] ── reads sealed bytes from the chain ──► renders the image
 Buyer: buy(id) ──► contract pays creator / original / platform, records access
 Reveal: wallet signs a SEP-53 message ──► /api/reveal checks signature + has_access ──► opens prompt
```

**Contract** (`contracts/lumen-prompt`, Rust, soroban-sdk 30):

- `mint`: stores the title, the sealed prompt and its hash. A remix must point to a parent the creator has access to; the parent's remix count goes up.
- `list(creator, id, price, token)`, `unlist`: only the creator, price checked, token must be XLM or USDC.
- `buy`: refuses your own prompt, a second purchase and unlisted prompts; pays out, then records access.
- `has_access`, `get`, `page`, `count`, `stats` (earnings kept separately for XLM and USDC), `tokens`: reads for the site.
- Events `minted`, `listed`, `unlisted`, `bought` (with the token) drive the activity feed.
- No admin and no upgrade function: nobody can change the split after deployment.

**Site** (`web`, Next.js 16, TypeScript, Tailwind 4): an HTTP 402 endpoint for AI agents, market with filters, prompt pages, create and remix, creator profiles with earnings read from the contract, and a live feed from contract events.

## Run it

```bash
# contract
cargo test                      # 13 tests
stellar contract build

# site
cd web
cp .env.example .env.local      # set LP_SEAL_KEY to 64 hex characters (openssl rand -hex 32)
npm install
npm run dev
```

The deployed contract id lives in `web/src/lib/network.json`.

## Tests

`cargo test` runs 13 contract tests: minting, the 95/5 split, the remix split (85/10/5), splits always summing to the price, pricing and paying in USDC, refusing any token other than XLM and USDC, refusing self-purchase and double purchase, creator-only listing, unlisted prompts, a buyer without enough money, bad input, page order, and required signatures.

## Honest limits

- **Testnet only.** Payments are testnet XLM.
- **The seal key is held by the server.** The contract decides who has access; the server holds the key that opens the sealed prompt and only opens it for an address the contract says has access, after checking that address's signature. A future version could encrypt to the buyer's key instead.
- **Images come from Pollinations** (model flux). Without a key its free tier allows one new image every 45 seconds per network, so a brand-new prompt's image can show "still rendering" for a minute. Each image is rendered once and then cached (in `public/renders` for the prompts listed above, and by the CDN for new ones). Setting `POLLINATIONS_KEY` removes the limit.
- **USDC needs trustlines.** A seller listing in USDC gets one added by the site. A remix can only be priced in USDC if the original creator can hold USDC, so their 10% can reach them; the site checks this first.
- **Prompts #1–#8 were minted by the builder** from test wallets, to fill the market and test the XLM and USDC flows end to end.
- **Demo wallets** keep a testnet secret key in the browser's localStorage. They are for trying the site, not for real money.
- The activity feed reads recent contract events from the public RPC, so it shows roughly the last day.
