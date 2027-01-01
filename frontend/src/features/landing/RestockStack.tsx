import { StockLabel, StockRuler } from '../../components/StockRuler'

// Produtos que a demonstração cria (backend/app/maintenance.py).
const FRONT = { name: 'Luva nitrílica G', current: 0, minimum: 10 }
const BEHIND = [
  { name: 'Fita isolante 20 m', current: 6, minimum: 20 },
  { name: 'Bucha de nylon 8 mm', current: 140, minimum: 200 },
]

/** Pilha de cartões de reposição: o mais crítico na frente. Ilustração, não dados ao vivo. */
export function RestockStack() {
  return (
    <figure className="mx-auto w-full max-w-md">
      {BEHIND.map((item, index) => (
        <div
          key={item.name}
          className={`-mb-4 flex justify-between gap-3 rounded-t-3xl border border-ink/15 bg-ink/5 px-5 pt-3.5 pb-7 text-sm ${
            index === 0 ? 'mx-8' : 'mx-4'
          }`}
        >
          <span>{item.name}</span>
          <StockLabel current={item.current} minimum={item.minimum} />
        </div>
      ))}
      <div className="relative space-y-6 rounded-3xl border border-ink/15 bg-sheet bg-linear-150 from-action/45 to-sheet to-55% p-7 shadow-2xl">
        <div className="flex justify-between gap-3">
          <p className="text-lg font-semibold">{FRONT.name}</p>
          <StockLabel current={FRONT.current} minimum={FRONT.minimum} />
        </div>
        <p className="text-ink/70">
          <span className="condensed mr-3 text-7xl font-semibold text-ink tabular-nums">
            {FRONT.current}
          </span>
          mínimo {FRONT.minimum}
        </p>
        <StockRuler current={FRONT.current} minimum={FRONT.minimum} />
      </div>
      <figcaption className="mt-3 text-center text-sm text-ink/70">
        Exemplo com os dados da demonstração.
      </figcaption>
    </figure>
  )
}
