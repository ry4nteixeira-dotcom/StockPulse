import { ruler, stockState } from '../lib/stock'

const FILL = { out: '', low: 'bg-beam', ok: 'bg-ink/35' }

export function StockLabel({ current, minimum }: { current: number; minimum: number }) {
  const state = stockState(current, minimum)
  if (state.kind === 'out') return <span className="font-medium text-danger">Esgotado</span>
  if (state.kind === 'low') {
    return <span className="font-medium text-beam-ink">Repor {state.missing}</span>
  }
  return <span className="text-ink/75">Em dia</span>
}

/** Régua de saldo: o nível atual e um traço fixo no mínimo. O número vem sempre ao lado. */
export function StockRuler({ current, minimum }: { current: number; minimum: number }) {
  const { level, mark } = ruler(current, minimum)
  const kind = stockState(current, minimum).kind
  return (
    <div
      aria-hidden
      className={`relative h-2.5 w-full rounded-[3px] ${kind === 'out' ? 'border border-danger' : 'bg-ink/10'}`}
    >
      <div className={`stock-level h-full rounded-[2px] ${FILL[kind]}`} style={{ width: `${level}%` }} />
      {minimum > 0 && (
        <div className="absolute -top-1 h-4.5 w-0.5 bg-ink" style={{ left: `${mark}%` }} />
      )}
    </div>
  )
}
