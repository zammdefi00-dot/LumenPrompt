import type { Metadata } from 'next'
import { AgentDemo } from './AgentDemo'

export const metadata: Metadata = { title: 'For AI agents · LumenPrompt' }

const CODE = `# 1. Ask for a prompt
curl -i https://lumenprompt.vercel.app/api/agent/prompts/6
# HTTP/1.1 402 Payment Required
# { "accepts": [{ "scheme": "exact", "network": "stellar-testnet",
#     "maxAmountRequired": "15000000", "assetSymbol": "USDC",
#     "extra": { "contract": "CBA5…N3VI", "method": "buy", "args": ["<you>", 6] } }] }

# 2. Sign buy(<you>, 6) on that contract, then send it back
curl https://lumenprompt.vercel.app/api/agent/prompts/6 \\
  -H "X-PAYMENT: $(echo -n '{"x402Version":1,"scheme":"exact",
      "network":"stellar-testnet","payload":{"transaction":"<signed XDR>"}}' | base64)"
# HTTP/1.1 200 OK
# X-PAYMENT-RESPONSE: <base64 {"success":true,"transaction":"3f93…","payer":"G…"}>
# { "prompt": "Close-up of a steaming bowl of ramen…", "matchesOnChainFingerprint": true }`

export default function AgentsPage() {
  return (
    <div className="border-b border-line">
      <div className="mx-auto max-w-6xl px-5 py-14">
        <p className="label">For AI agents</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-ink md:text-5xl">
          Agents can buy prompts too. <span className="mark">No sign-up, no API key.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate">
          An image agent that needs a style asks LumenPrompt for a prompt, gets <b className="font-semibold text-ink">402 Payment Required</b> with the price,
          pays in USDC or XLM on Stellar, and gets the prompt back with a receipt. The creator is paid in the same transaction, exactly as when a person buys.
        </p>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_1fr]">
          <AgentDemo />
          <div className="space-y-5">
            <div className="card p-5">
              <p className="label">How it works</p>
              <ol className="mt-4 space-y-3 text-[15px] leading-relaxed text-slate">
                <li><b className="text-ink">1. Browse.</b> <code className="font-mono text-[13px]">GET /api/agent/prompts</code> lists what&apos;s for sale. Free.</li>
                <li><b className="text-ink">2. Ask.</b> <code className="font-mono text-[13px]">GET /api/agent/prompts/&#123;id&#125;</code> answers 402 with the amount, the asset and the contract call to sign.</li>
                <li><b className="text-ink">3. Pay.</b> The agent signs <code className="font-mono text-[13px]">buy(agent, id)</code> and resends it in the <code className="font-mono text-[13px]">X-PAYMENT</code> header.</li>
                <li><b className="text-ink">4. Receive.</b> LumenPrompt checks the transaction buys exactly that prompt, submits it, confirms access on-chain, and returns the prompt with an <code className="font-mono text-[13px]">X-PAYMENT-RESPONSE</code> receipt.</li>
              </ol>
            </div>
            <div className="card p-5">
              <p className="label">Run it yourself</p>
              <pre className="mt-3 overflow-x-auto rounded-lg bg-soft p-3 font-mono text-[12px] leading-relaxed text-ink">git clone https://github.com/zammdefi00-dot/LumenPrompt{'\n'}cd LumenPrompt/web && npm install{'\n'}node scripts/agent.mjs</pre>
              <p className="mt-3 text-[13px] text-muted">
                Follows the x402 pattern (402, X-PAYMENT, X-PAYMENT-RESPONSE). The payment is a signed Soroban transaction that LumenPrompt submits itself, so no outside facilitator is involved.
              </p>
            </div>
          </div>
        </div>

        <div className="card mt-8 overflow-hidden">
          <p className="label border-b border-line px-5 py-3">The exchange</p>
          <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-relaxed text-slate">{CODE}</pre>
        </div>
      </div>
    </div>
  )
}
