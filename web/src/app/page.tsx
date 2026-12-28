import Link from 'next/link'
import { ArrowRight, Coins, GitFork, PenLine, ShieldCheck } from 'lucide-react'
import { DotHands } from '@/components/DotHands'
import { HeroTitle } from '@/components/HeroTitle'
import { PriceInEither } from '@/components/CoinFlip'
import { BuiltOnStellar } from '@/components/Stellar'
import { Feed } from '@/components/Feed'
import { Latest } from '@/components/Latest'
import { LiveCard } from '@/components/LiveCard'

const steps = [
  { n: '01', icon: PenLine, t: 'Write a prompt', d: 'Describe an image. LumenPrompt renders it in seconds. Your prompt text stays sealed.' },
  { n: '02', icon: ShieldCheck, t: 'Mint it on Stellar', d: 'The image, a fingerprint of the prompt and your name are recorded on-chain. You are the creator, forever.' },
  { n: '03', icon: Coins, t: 'Sell it', d: 'Set a price in XLM or USDC. Buyers pay, and the contract splits it on the spot: 95% to you.' },
  { n: '04', icon: GitFork, t: 'Get remixed', d: 'Buyers can remix your prompt. Every time a remix sells, 10% comes back to you.' },
]

export default function Home() {
  return (
    <>
      <section className="grid-bg border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 pt-10 pb-16 md:pt-20 md:pb-24 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div>
            <span className="label inline-flex items-center gap-2 rounded-md border border-line bg-white px-2.5 py-1.5">
              The prompt marketplace on Stellar
            </span>
            <HeroTitle />
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate">
              A great prompt is a recipe. LumenPrompt lets you mint it on Stellar, sell it to people who want to use it, and earn every time someone remixes it.
            </p>
            <PriceInEither />
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/create" className="btn btn-accent">Create a prompt <ArrowRight size={16} /></Link>
              <Link href="/market" className="btn btn-ghost">Browse the market</Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <BuiltOnStellar />
              <p className="label">95% to creators · XLM or USDC · nothing to install</p>
            </div>
          </div>
          <LiveCard />
        </div>
        <DotHands />
      </section>

      <section id="how" className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <p className="label">How it works</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-ink md:text-4xl">
            Write once. <span className="mark">Earn every time</span> it&apos;s used.
          </h2>
          <div className="mt-10 grid gap-4 md:grid-cols-4">
            {steps.map(({ n, icon: Icon, t, d }) => (
              <div key={n} className="card p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl text-faint">{n}</span>
                  <Icon size={18} className="text-accent-deep" />
                </div>
                <h3 className="mt-6 font-medium text-ink">{t}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="split" className="grid-bg border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="label">The split</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink md:text-4xl">
              Written into the contract. <span className="mark">Nobody can change it.</span>
            </h2>
            <p className="mt-5 text-slate">
              The Soroban contract pays everyone in the same transaction as the sale. There is no admin key and no upgrade, so the 95/5 split can&apos;t be quietly changed later.
            </p>
          </div>
          <div className="space-y-4">
            <SplitRow title="An original prompt sells for 10 XLM" parts={[['Creator', 9.5, 'bg-accent'], ['Platform', 0.5, 'bg-ink']]} />
            <SplitRow title="A remix sells for 10 XLM" parts={[['Remixer', 8.5, 'bg-accent'], ['Original creator', 1, 'bg-signal'], ['Platform', 0.5, 'bg-ink']]} />
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-ink text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-14 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-mono text-[11px] tracking-[0.18em] text-accent uppercase">For AI agents · HTTP 402</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight">Agents can buy prompts too.</h2>
            <p className="mt-3 max-w-2xl text-white/70">
              An agent asks for a prompt, gets <span className="font-mono text-signal">402 Payment Required</span>, pays in USDC on Stellar and gets the prompt back. The creator still gets 95%.
            </p>
          </div>
          <Link href="/agents" className="btn btn-accent shrink-0 self-start md:self-auto">Watch an agent buy one <ArrowRight size={16} /></Link>
        </div>
      </section>

      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-20 lg:grid-cols-[1fr_340px]">
          <div>
            <div className="mb-6 flex items-end justify-between">
              <div>
                <p className="label">Fresh from the market</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink">Latest prompts</h2>
              </div>
              <Link href="/market" className="text-sm text-ink underline underline-offset-4">See all</Link>
            </div>
            <Latest limit={9} />
          </div>
          <div className="lg:pt-[84px]"><Feed /></div>
        </div>
      </section>

      <section className="grid-bg">
        <div className="mx-auto max-w-6xl px-5 py-20 text-center">
          <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-ink md:text-5xl">
            Your best prompt is <span className="mark">worth something.</span>
          </h2>
          <p className="label mt-5">Try it with a demo wallet. Nothing to install.</p>
          <Link href="/create" className="btn btn-accent mt-8">Create your first prompt <ArrowRight size={16} /></Link>
        </div>
      </section>
    </>
  )
}

function SplitRow({ title, parts }: { title: string; parts: [string, number, string][] }) {
  return (
    <div className="card p-5">
      <p className="text-sm font-medium text-ink">{title}</p>
      <div className="mt-4 flex h-3 overflow-hidden rounded-full">
        {parts.map(([l, v, c]) => <span key={l} className={c} style={{ width: `${v * 10}%` }} />)}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[12px] text-muted">
        {parts.map(([l, v, c]) => (
          <span key={l} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-sm ${c}`} /> {l} {v} XLM</span>
        ))}
      </div>
    </div>
  )
}
