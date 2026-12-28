'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { activity, short, txUrl, type Activity, money } from '@/lib/chain'

const words: Record<Activity['kind'], string> = { minted: 'minted', listed: 'listed', bought: 'bought' }

export function Feed({ limit = 12 }: { limit?: number }) {
  const [items, setItems] = useState<Activity[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    const load = () =>
      activity(limit)
        .then((a) => alive && (setItems(a), setFailed(false)))
        .catch(() => alive && setFailed(true))
    load()
    const t = setInterval(load, 15_000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [limit])

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <p className="label">Live activity</p>
        <span className="label text-accent-deep">On-chain</span>
      </div>
      {failed && <p className="text-sm text-muted">Couldn&apos;t reach the network. Retrying…</p>}
      {!items && !failed && <div className="space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-8 rounded" />)}</div>}
      {items && items.length === 0 && <p className="text-sm text-muted">Nothing yet today. Be the first to mint.</p>}
      <ul className="divide-y divide-line">
        {items?.map((a) => (
          <li key={a.tx + a.kind + a.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
            <span className="min-w-0 truncate">
              {a.who && <span className="font-mono text-muted">{short(a.who)} </span>}
              <span className="text-ink">{words[a.kind]}</span>{' '}
              <Link href={`/p/${a.id}`} className="font-mono text-ink underline decoration-line underline-offset-2 hover:decoration-ink">#{a.id}</Link>
              {a.price !== undefined && <span className="text-muted"> for {money(a.price, a.currency)}</span>}
            </span>
            <a href={txUrl(a.tx)} target="_blank" rel="noreferrer" className="shrink-0 font-mono text-[11px] text-faint hover:text-ink">tx ↗</a>
          </li>
        ))}
      </ul>
    </div>
  )
}
