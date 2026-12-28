// The headline. Line one rises in word by word, then line two types itself out like a prompt.
// Pure CSS, so the full text is in the HTML and nothing shifts if scripts are slow.
const LINE1 = ['Own', 'the', 'prompt,']
const LINE2 = 'not just the picture'
const TYPE_START = 0.75
const PER_CHAR = 0.045

export function HeroTitle() {
  return (
    <h1 className="mt-6 text-ink" aria-label="Own the prompt, not just the picture">
      <span aria-hidden className="block text-[39px] leading-[1.02] font-bold tracking-[-0.045em] sm:text-5xl md:text-[66px]">
        {LINE1.map((w, i) => (
          <span key={w} className="rise inline-block" style={{ animationDelay: `${i * 0.11}s` }}>
            {w}
            {i < LINE1.length - 1 ? '\u00a0' : ''}
          </span>
        ))}
      </span>
      <span aria-hidden className="prompt-line mt-3 block text-[26px] leading-[1.15] text-slate md:text-[38px]">
        <span className="caret rise inline-block" style={{ animationDelay: `${TYPE_START - 0.2}s` }}>&gt;</span>{' '}
        {[...LINE2].map((ch, i) => (
          <span key={i} className="type" style={{ animationDelay: `${TYPE_START + i * PER_CHAR}s` }}>
            {ch}
          </span>
        ))}
        <span className="cursor" />
      </span>
    </h1>
  )
}
