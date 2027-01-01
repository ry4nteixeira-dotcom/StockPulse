import { Link } from 'react-router'

import { Button } from '../../components/Button'
import { StockLabel } from '../../components/StockRuler'
import { ruler, stockState } from '../../lib/stock'

export interface ShelfItem {
  id: string
  sku: string
  name: string
  current_stock: number
  min_stock: number
}

const FILL = {
  out: '',
  low: 'border-t-3 border-beam bg-linear-to-b from-beam to-sheet/40',
  ok: 'border-t-3 border-flow-in/80 bg-linear-to-b from-flow-in/70 to-sheet/40',
}

interface ShelfProps<T> {
  items: T[]
  onMove?: (item: T) => void
}

/** Prateleira: um vão por produto, com o nível do saldo e a linha tracejada do mínimo. */
export function Shelf<T extends ShelfItem>({ items, onMove }: ShelfProps<T>) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4 lg:grid-cols-8">
      {items.map((item) => {
        const { level, mark } = ruler(item.current_stock, item.min_stock)
        const kind = stockState(item.current_stock, item.min_stock).kind
        return (
          <li key={item.id} className="flex min-w-0 flex-col gap-2">
            <p className="condensed text-4xl font-semibold tabular-nums">
              {item.current_stock}
              <span className="sr-only"> em estoque</span>
            </p>
            <div
              aria-hidden
              className={`relative h-28 overflow-hidden rounded-xl bg-ink/5 sm:h-48 ${
                kind === 'out' ? 'border-2 border-danger' : 'border border-ink/15'
              }`}
            >
              <div
                className={`stock-level absolute inset-x-0 bottom-0 ${FILL[kind]}`}
                style={{ height: `${level}%` }}
              />
              {item.min_stock > 0 && (
                <div
                  className="absolute inset-x-0 border-t-2 border-dashed border-ink/85"
                  style={{ bottom: `${mark}%` }}
                />
              )}
            </div>
            <Link
              className="min-h-11 text-sm leading-snug font-semibold wrap-anywhere underline decoration-ink/40 underline-offset-2"
              to={`/produtos/${item.id}`}
            >
              {item.name}
            </Link>
            <p className="text-xs break-words text-ink/70">
              {item.sku}, mín. {item.min_stock}
            </p>
            <p className="text-sm">
              <StockLabel current={item.current_stock} minimum={item.min_stock} />
            </p>
            {onMove && kind !== 'ok' && (
              <Button variant="secondary" className="text-sm" onClick={() => onMove(item)}>
                Movimentar<span className="sr-only"> {item.name}</span>
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
