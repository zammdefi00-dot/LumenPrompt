import { NET, contractUrl } from '@/lib/chain'
import { Logo } from './Logo'
import { BuiltOnStellar } from './Stellar'

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <Logo />
          <span className="text-muted">Own the prompt, not just the picture.</span>
          <BuiltOnStellar />
        </div>
        <a href={contractUrl()} target="_blank" rel="noreferrer" className="font-mono text-xs text-muted hover:text-ink">
          Contract {NET.contract.slice(0, 6)}…{NET.contract.slice(-4)} ↗
        </a>
      </div>
    </footer>
  )
}
