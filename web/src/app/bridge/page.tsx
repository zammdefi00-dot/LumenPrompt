import type { Metadata } from 'next'
import { Bridge } from './Bridge'

export const metadata: Metadata = { title: 'Bring USDC from Base · LumenPrompt' }

export default function BridgePage() {
  return (
    <div className="border-b border-line">
      <div className="mx-auto max-w-6xl px-5 py-14">
        <p className="label">Cross-chain, with Circle CCTP</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-ink md:text-5xl">
          Have USDC on Base? <span className="mark">Spend it on Stellar.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate">
          Buyers don&apos;t need to start on Stellar. Burn USDC on Base Sepolia, and Circle&apos;s Cross-Chain Transfer Protocol mints the same amount
          into your Stellar wallet: native USDC, no wrapped token, no bridge run by us.
        </p>
        <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_1fr]">
          <Bridge />
          <div className="card space-y-4 p-5 text-[15px] leading-relaxed text-slate">
            <p className="label">What happens</p>
            <p><b className="text-ink">1. Burn on Base.</b> Your EVM wallet approves and calls <code className="font-mono text-[13px]">depositForBurnWithHook</code> on Circle&apos;s TokenMessengerV2. The recipient is Circle&apos;s CctpForwarder on Stellar, and the hook data names your Stellar address.</p>
            <p><b className="text-ink">2. Circle attests.</b> Once Base Sepolia finalises the burn (a standard transfer, about 15–20 minutes), Circle signs a message saying so. This page checks every 15 seconds; you can close it and come back.</p>
            <p><b className="text-ink">3. Mint on Stellar.</b> Your Stellar wallet calls <code className="font-mono text-[13px]">mint_and_forward</code> on the forwarder, which mints the USDC and sends it to you in one transaction.</p>
            <p className="border-t border-line pt-4 text-[13px] text-muted">
              Testnet only. You need Base Sepolia USDC and a little ETH for gas (USDC from faucet.circle.com), and a USDC trustline on Stellar (this page adds it). Contracts: Circle&apos;s, listed at developers.circle.com/cctp/references/stellar-contracts.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
