import Link from 'next/link'
import { Logo } from './Logo'
import { WalletButton } from './WalletButton'

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" aria-label="LumenPrompt home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-7 text-sm text-slate md:flex">
          <Link href="/market" className="hover:text-ink">Market</Link>
          <Link href="/create" className="hover:text-ink">Create</Link>
          <Link href="/agents" className="hover:text-ink">For agents</Link>
          <Link href="/bridge" className="hover:text-ink">Bridge USDC</Link>
          <Link href="/#how" className="hover:text-ink">How it works</Link>
          <Link href="/#split" className="hover:text-ink">The split</Link>
        </nav>
        <WalletButton />
      </div>
      {/* phones: the same links, in a row that scrolls sideways */}
      <nav className="flex gap-6 overflow-x-auto border-t border-line px-5 py-2.5 text-sm whitespace-nowrap text-slate md:hidden">
        <Link href="/market" className="hover:text-ink">Market</Link>
        <Link href="/create" className="hover:text-ink">Create</Link>
          <Link href="/agents" className="hover:text-ink">For agents</Link>
          <Link href="/bridge" className="hover:text-ink">Bridge USDC</Link>
        <Link href="/#how" className="hover:text-ink">How it works</Link>
        <Link href="/#split" className="hover:text-ink">The split</Link>
      </nav>
    </header>
  )
}
