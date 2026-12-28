'use client'
import { Suspense, use, useEffect, useState } from 'react'
import { Avatar } from '@/components/Avatar'
import { PromptCard, PromptCardSkeleton } from '@/components/PromptCard'
import { getStats, page, short, type Prompt, type Stats } from '@/lib/chain'
import { useWallet } from '@/lib/wallet'

export default function Profile({ params }: { params: Promise<{ address: string }> }) {
  return (
    <Suspense>
      <ProfileView params={params} />
    </Suspense>
  )
}

function ProfileView({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params)
  const { wallet } = useWallet()
  const [stats, setStats] = useState<Stats | null>(null)
  const [mine, setMine] = useState<Prompt[] | null>(null)

  useEffect(() => {
    getStats(address).then(setStats).catch(() => setStats({ created: 0, sold: 0, remixed: 0, earned: { XLM: 0, USDC: 0, EURC: 0 } }))
    ;(async () => {
      // Walk the newest prompts (up to 300) and keep this creator's.
      const out: Prompt[] = []
      let before = 0
      for (let i = 0; i < 10; i++) {
        const chunk = await page(before, 30)
        out.push(...chunk.filter((p) => p.creator === address))
        if (chunk.length < 30) break
        before = chunk[chunk.length - 1].id
      }
      setMine(out)
    })().catch(() => setMine([]))
  }, [address])

  const me = wallet?.address === address

  return (
    <div className="grid-bg border-b border-line">
      <div className="mx-auto max-w-6xl px-5 py-14">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar address={address} size={64} />
          <div>
            <p className="label">{me ? 'Your profile' : 'Creator'}</p>
            <h1 className="mt-1 font-mono text-2xl text-ink">{short(address)}</h1>
            <p className="mt-1 font-mono text-[11px] text-faint break-all">{address}</p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-6">
          {[
            [stats?.created, 'Prompts created'],
            [stats?.sold, 'Prompts sold'],
            [stats?.remixed, 'Times remixed'],
            [stats ? `${stats.earned.XLM.toFixed(2)}` : undefined, 'XLM earned'],
            [stats ? `$${stats.earned.USDC.toFixed(2)}` : undefined, 'USDC earned'],
            [stats ? `€${stats.earned.EURC.toFixed(2)}` : undefined, 'EURC earned'],
          ].map(([n, l]) => (
            <div key={String(l)} className="card p-5">
              <p className="text-3xl text-ink">{n ?? '—'}</p>
              <p className="label mt-2">{l}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-12 text-xl font-semibold text-ink">Prompts</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {mine ? mine.map((p) => <PromptCard key={p.id} p={p} />) : [0, 1, 2].map((i) => <PromptCardSkeleton key={i} />)}
        </div>
        {mine && mine.length === 0 && <p className="card mt-2 p-6 text-muted">No prompts yet.</p>}
      </div>
    </div>
  )
}
