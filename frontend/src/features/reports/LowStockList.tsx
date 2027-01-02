import { StockLabel, StockRuler } from '../../components/StockRuler'
import type { Product } from '../catalog/api'
import { ProductLink } from '../catalog/ProductLink'
import { MoveButton } from '../inventory/MoveButton'

interface LowStockListProps {
  items: Product[]
  onMove?: (product: Product) => void
}

export function LowStockList({ items, onMove }: LowStockListProps) {
  return (
    <ul className="divide-y divide-ink/15 panel">
      {items.map((product) => (
        <li
          key={product.id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_4rem_10rem_auto]"
        >
          <div className="min-w-0">
            <ProductLink id={product.id} name={product.name} />
            <p className="text-sm text-ink/75 wrap-anywhere">
              {product.sku}, mínimo {product.min_stock}
            </p>
          </div>
          <p className="condensed text-right text-3xl font-semibold tabular-nums">
            {product.current_stock}
            <span className="sr-only"> em estoque</span>
          </p>
          <div className="min-w-0">
            <StockRuler current={product.current_stock} minimum={product.min_stock} />
            <p className="mt-2 text-sm">
              <StockLabel current={product.current_stock} minimum={product.min_stock} />
            </p>
          </div>
          {onMove && <MoveButton product={product.name} onClick={() => onMove(product)} />}
        </li>
      ))}
    </ul>
  )
}
