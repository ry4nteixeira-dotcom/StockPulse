import { Link } from 'react-router'

import { formatDateTime } from '../../lib/date'
import type { Movement } from './api'

const NUMBER = 'px-1 py-2 text-right align-top tabular-nums sm:px-4'
const WIDE = 'hidden px-4 py-2 align-top md:table-cell'

/** Ficha de estoque: entrada, saída e saldo em colunas, do mais recente ao mais antigo. */
export function MovementTable({
  items,
  showProduct = false,
}: {
  items: Movement[]
  showProduct?: boolean
}) {
  const product = (movement: Movement) => (
    <Link
      className="inline-block py-1.5 text-structure underline wrap-anywhere"
      to={`/produtos/${movement.product_id}`}
    >
      {movement.product_name}
    </Link>
  )
  const note = (movement: Movement) => (
    <>
      {movement.type === 'adjustment' && (
        <span className="font-medium">Ajuste de inventário: </span>
      )}
      <span className="wrap-anywhere">{movement.reason}</span>
    </>
  )

  return (
    <table className="w-full bg-sheet text-left">
      <thead>
        <tr className="border-b-2 border-ink/25 text-sm">
          <th className="px-3 py-2 font-medium sm:px-4">Data</th>
          {showProduct && <th className={`${WIDE} font-medium`}>Produto</th>}
          <th className={`${WIDE} font-medium`}>Responsável</th>
          <th className={`${WIDE} font-medium`}>Justificativa</th>
          <th className={`${NUMBER} font-medium`}>Entrada</th>
          <th className={`${NUMBER} font-medium`}>Saída</th>
          <th className={`${NUMBER} font-medium`}>Saldo</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-ink/15">
        {items.map((movement) => (
          <tr key={movement.id}>
            <td className="px-3 py-2 align-top sm:px-4">
              <span className="tabular-nums sm:whitespace-nowrap">{formatDateTime(movement.created_at)}</span>
              <div className="text-sm md:hidden">
                {showProduct && <p>{product(movement)}</p>}
                <p className="wrap-anywhere">{movement.user_name}</p>
                <p className="text-ink/75">{note(movement)}</p>
              </div>
            </td>
            {showProduct && (
              <td className={WIDE}>
                <div className="min-w-48">{product(movement)}</div>
              </td>
            )}
            <td className={`${WIDE} wrap-anywhere`}>{movement.user_name}</td>
            <td className={WIDE}>
              <div className="min-w-40">{note(movement)}</div>
            </td>
            <td className={NUMBER}>{movement.quantity_delta > 0 && movement.quantity_delta}</td>
            <td className={NUMBER}>{movement.quantity_delta < 0 && -movement.quantity_delta}</td>
            <td className={`${NUMBER} condensed text-xl font-semibold`}>{movement.stock_after}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
