// The mark: a prompt caret and a cursor. "Type the prompt, own it."
const CARET = 'M5.5 6.5h7.2l8.8 9.5-8.8 9.5H5.5l8.8-9.5z'

export function LogoGlyph({ size = 26, color = '#c5f04a' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path d={CARET} fill={color} />
      <rect x="19.5" y="21.5" width="8" height="4" rx="1" fill={color} />
    </svg>
  )
}

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="7" fill="#0b1020" />
      <g transform="translate(3.2 3.2) scale(0.8)">
        <path d={CARET} fill="#c5f04a" />
        <rect x="19.5" y="21.5" width="8" height="4" rx="1" fill="#c5f04a" />
      </g>
    </svg>
  )
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="text-[17px] font-bold tracking-[-0.03em] text-ink">
        lumen<span className="font-mono font-medium tracking-[-0.04em] text-accent-deep">prompt</span>
      </span>
    </span>
  )
}
