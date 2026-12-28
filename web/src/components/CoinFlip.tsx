import { StellarLogo } from './Stellar'

/** USDC's coin mark, drawn simply: a blue disc, a dollar sign and the two side arcs. */
export function UsdcLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="USDC">
      <circle cx="16" cy="16" r="16" fill="#2775CA" />
      <path d="M12.4 6.9A9.8 9.8 0 0 0 12.4 25.1M19.6 6.9A9.8 9.8 0 0 1 19.6 25.1" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path
        d="M19 18.4c0-1.6-1-2.2-2.9-2.4-1.4-.2-1.7-.6-1.7-1.2s.5-1 1.4-1c.8 0 1.3.3 1.5.9.1.1.2.2.3.2h.8c.2 0 .3-.1.3-.3-.2-.9-.9-1.6-1.9-1.8v-1c0-.2-.1-.3-.3-.3h-.7c-.2 0-.3.1-.3.3v1c-1.3.2-2.1 1-2.1 2.1 0 1.5.9 2.1 2.8 2.3 1.3.2 1.8.5 1.8 1.3 0 .7-.6 1.2-1.5 1.2-1.2 0-1.6-.5-1.7-1.1 0-.2-.2-.3-.3-.3h-.9c-.2 0-.3.1-.3.3.2 1 .8 1.8 2.2 2v1c0 .2.1.3.3.3h.7c.2 0 .3-.1.3-.3v-1c1.3-.2 2.2-1.1 2.2-2.2Z"
        fill="#fff"
      />
    </svg>
  )
}

/** A coin that turns between Stellar's mark and USDC's, to say "price it in either". */
export function CoinFlip({ size = 30 }: { size?: number }) {
  return (
    <span className="coin" style={{ width: size, height: size }} aria-hidden>
      <span className="coin-face grid place-items-center rounded-full bg-ink text-white">
        <StellarLogo size={size * 0.56} />
      </span>
      <span className="coin-face coin-back">
        <UsdcLogo size={size} />
      </span>
    </span>
  )
}

export function PriceInEither() {
  return (
    <div className="mt-7 inline-flex items-center gap-3 rounded-2xl border border-line bg-white py-2 pr-4 pl-2 shadow-[0_10px_30px_-18px_rgba(11,16,32,0.35)]">
      <CoinFlip />
      <span className="text-[14px] text-slate">
        Sell in <b className="font-semibold text-ink">XLM</b> or <b className="font-semibold text-[#2775CA]">USDC</b>
        <span className="text-muted">, the stablecoin, settled on Stellar</span>
      </span>
    </div>
  )
}
