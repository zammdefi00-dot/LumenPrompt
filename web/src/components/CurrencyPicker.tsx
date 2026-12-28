import { CURRENCIES, isStable, STABLES, type Currency } from '@/lib/chain'

/** XLM, USDC or EURC. */
export function CurrencyPicker({ value, onChange }: { value: Currency; onChange: (c: Currency) => void }) {
  return (
    <div role="radiogroup" aria-label="Currency" className="inline-flex rounded-lg border border-line bg-white p-0.5">
      {CURRENCIES.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          onClick={() => onChange(c)}
          className={`rounded-md px-3 py-1.5 font-mono text-[12px] font-semibold transition ${value === c ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
        >
          {isStable(c) ? `${STABLES[c].sign} ${c}` : 'XLM'}
        </button>
      ))}
    </div>
  )
}
