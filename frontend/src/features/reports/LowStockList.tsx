import { Link } from 'react-router'

import { StockLabel, StockRuler } from '../../components/StockRuler'
import type { Product } from '../catalog/api'

export function LowStockList({ items }: { items: Product[] }) {
  return (
    <ul className="divide-y divide-ink/15 bg-sheet">
      {items.map((product) => (
        <li
          key={product.id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_4rem_13rem]"
        >
          <div className="min-w-0">
            <Link
              className="inline-block py-0.5 font-medium wrap-anywhere text-structure underline"
              to={`/produtos/${product.id}`}
            >
              {product.name}
            </Link>
            <p className="text-sm text-ink/75 wrap-anywhere">
              {product.sku}, mínimo {product.min_stock}
            </p>
          </div>
          <p className="condensed text-right text-3xl font-semibold tabular-nums">
            {product.current_stock}
            <span className="sr-only"> em estoque</span>
          </p>
          <div className="col-span-2 sm:col-span-1">
            <StockRuler current={product.current_stock} minimum={product.min_stock} />
            <p className="mt-1 text-sm">
              <StockLabel current={product.current_stock} minimum={product.min_stock} />
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}
