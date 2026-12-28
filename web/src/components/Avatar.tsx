/** A small identicon made from the address, so every creator has a face without uploads. */
export function Avatar({ address, size = 28 }: { address: string; size?: number }) {
  let h = 0
  for (const c of address) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const hue = h % 360
  const cells = Array.from({ length: 15 }, (_, i) => (h >> i) & 1)
  return (
    <svg width={size} height={size} viewBox="0 0 5 5" className="shrink-0 rounded-full" style={{ background: `hsl(${hue} 60% 94%)` }} aria-hidden>
      {cells.map((on, i) => {
        if (!on) return null
        const x = i % 3
        const y = Math.floor(i / 3)
        const fill = `hsl(${hue} 55% 42%)`
        return (
          <g key={i}>
            <rect x={x + 1} y={y} width="1" height="1" fill={fill} transform="translate(0 0)" />
            {x < 2 && <rect x={3 - x} y={y} width="1" height="1" fill={fill} />}
          </g>
        )
      })}
    </svg>
  )
}
