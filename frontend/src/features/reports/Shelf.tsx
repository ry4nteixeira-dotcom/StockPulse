import { useRef } from 'react'
import { Link } from 'react-router'

import { Bin, Board } from '../../components/Bin'
import { Counter } from '../../components/Counter'
import { StockLabel } from '../../components/StockRuler'
import { useCrates } from '../../components/useCrates'
import { stockState } from '../../lib/stock'
import { MoveButton } from '../inventory/MoveButton'
import { binLayout } from './binLayout'

export interface ShelfItem {
  id: string
  sku: string
  name: string
  current_stock: number
  min_stock: number
}

interface ShelfProps<T> {
  items: T[]
  onMove?: (item: T) => void
}

/**
 * Prateleira: um vão por produto, com as caixas do saldo e a linha tracejada do mínimo. No celular
 * é uma fileira só, que corre de lado a partir dos mais críticos.
 */
export function Shelf<T extends ShelfItem>({ items, onMove }: ShelfProps<T>) {
  const area = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const { crates, flat } = useCrates(
    canvas,
    area,
    { enter: 'drop', depth: 18, pad: { left: 0, right: 0, top: 0, bottom: 0 } },
    (box) => binLayout(area.current!, box),
    items.map((item) => `${item.id} ${item.current_stock} ${item.min_stock}`).join(),
  )
  return (
    <div className="max-sm:-mx-4 max-sm:snap-x max-sm:scroll-px-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:[scrollbar-width:none]">
      <div
        ref={area}
        className="relative overflow-hidden max-sm:w-max"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          crates.current?.point(event.clientX - box.left, event.clientY - box.top)
        }}
        onPointerLeave={() => crates.current?.point(null)}
      >
        <ul className="gap-y-8 max-sm:flex sm:grid sm:grid-cols-4 lg:grid-cols-8">
          {items.map((item, order) => {
            const kind = stockState(item.current_stock, item.min_stock).kind
            return (
              <li key={item.id} className="flex min-w-0 flex-col max-sm:w-[40vw] max-sm:max-w-44 max-sm:snap-start">
                <Bin
                  current={item.current_stock}
                  minimum={item.min_stock}
                  order={order}
                  hollow={!flat}
                  className="mx-1 h-32 sm:h-52"
                />
                <Board />
                <div className="flex flex-1 flex-col gap-1 px-1.5 pt-3">
                  <p className="condensed text-4xl leading-none font-semibold tabular-nums">
                    <Counter value={item.current_stock} />
                    <span className="sr-only"> em estoque</span>
                  </p>
                  <p className="text-sm">
                    <StockLabel current={item.current_stock} minimum={item.min_stock} />
                  </p>
                  <Link
                    className="inline-flex min-h-11 items-start pt-1 text-sm leading-snug font-semibold wrap-anywhere hover:underline"
                    to={`/produtos/${item.id}`}
                  >
                    {item.name}
                  </Link>
                  <p className="text-xs break-words text-ink/70">
                    {item.sku}, mín. {item.min_stock}
                  </p>
                  {onMove && kind !== 'ok' && (
                    <div className="mt-auto grid pt-2">
                      <MoveButton product={item.name} onClick={() => onMove(item)} />
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
        {!flat && (
          <canvas
            ref={canvas}
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full"
          />
        )}
      </div>
    </div>
  )
}
