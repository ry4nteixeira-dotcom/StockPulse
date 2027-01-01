import { Link } from 'react-router'

import { LoadError, Loading } from '../../components/Feedback'
import { Page } from '../../components/Page'
import { formatMoney } from '../../lib/money'
import { MovementTable } from '../inventory/MovementTable'
import { useDashboard, useLowStock, type Dashboard } from './api'
import { FlowChart } from './FlowChart'
import { LowStockList } from './LowStockList'

const LINK = 'inline-block py-2.5 font-medium text-structure underline'

export function DashboardPage({ isAdmin }: { isAdmin: boolean }) {
  const dashboard = useDashboard()
  return (
    <Page title="Seu estoque">
      {dashboard.isPending && <Loading />}
      {dashboard.isError && (
        <LoadError error={dashboard.error} onRetry={() => void dashboard.refetch()} />
      )}
      {dashboard.data && <Overview data={dashboard.data} isAdmin={isAdmin} />}
    </Page>
  )
}

function Overview({ data, isAdmin }: { data: Dashboard; isAdmin: boolean }) {
  const low = useLowStock(1, 5)
  if (data.products === 0 && data.recent_movements.length === 0) {
    return (
      <p className="bg-sheet px-4 py-6">
        {isAdmin ? 'Comece cadastrando um produto em ' : 'Ainda não há produtos. Veja em '}
        <Link className="font-medium text-structure underline" to="/produtos">
          Produtos
        </Link>
        .
      </p>
    )
  }

  const figures = [
    { value: data.products, label: data.products === 1 ? 'produto ativo' : 'produtos ativos' },
    { value: data.low_stock, label: 'abaixo do mínimo', color: 'text-beam-ink' },
    { value: data.out_of_stock, label: data.out_of_stock === 1 ? 'esgotado' : 'esgotados', color: 'text-danger' },
  ]
  return (
    <>
      <ul className="flex flex-wrap gap-x-10 gap-y-2 border-y-2 border-ink/25 py-3">
        {figures.map((figure) => (
          <li key={figure.label} className="flex items-baseline gap-2">
            <span
              className={`condensed text-4xl font-semibold tabular-nums ${
                figure.value > 0 ? (figure.color ?? '') : ''
              }`}
            >
              {figure.value}
            </span>
            {figure.label}
          </li>
        ))}
      </ul>
      <p className="wrap-anywhere">
        <strong className="tabular-nums">{formatMoney(data.stock_value)}</strong> em estoque, a
        preço de custo.
      </p>

      <section className="space-y-3">
        <h2 className="condensed text-2xl font-semibold">Precisa repor</h2>
        {low.isPending && <Loading />}
        {low.isError && <LoadError error={low.error} onRetry={() => void low.refetch()} />}
        {low.data?.total === 0 && <p className="bg-sheet px-4 py-4">Nada abaixo do mínimo.</p>}
        {low.data && low.data.total > 0 && (
          <>
            <LowStockList items={low.data.items} />
            {low.data.total > low.data.items.length && (
              <Link className={LINK} to="/relatorios">
                Ver os {low.data.total} produtos a repor
              </Link>
            )}
          </>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="condensed text-2xl font-semibold">Entradas e saídas nos últimos 30 dias</h2>
        <p className="text-sm text-ink/75">Em unidades. Ajustes de inventário não entram aqui.</p>
        <FlowChart days={data.daily} />
      </section>

      <section className="space-y-3">
        <h2 className="condensed text-2xl font-semibold">Últimas movimentações</h2>
        {data.recent_movements.length === 0 ? (
          <p className="bg-sheet px-4 py-4">Nenhuma movimentação ainda.</p>
        ) : (
          <>
            <MovementTable items={data.recent_movements} showProduct />
            <Link className={LINK} to="/movimentacoes">
              Ver o histórico completo
            </Link>
          </>
        )}
      </section>
    </>
  )
}
