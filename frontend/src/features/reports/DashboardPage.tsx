import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import { LoadError, Loading, Success } from '../../components/Feedback'
import { Page } from '../../components/Page'
import { formatMoney } from '../../lib/money'
import { shelfOrder, totalUnits } from '../../lib/shelf'
import { useAllProducts, type Product } from '../catalog/api'
import { MovementDialog } from '../inventory/MovementDialog'
import { MovementTable } from '../inventory/MovementTable'
import { useDashboard, type Dashboard } from './api'
import { FlowChart } from './FlowChart'
import { Shelf } from './Shelf'

const LINK = 'inline-block py-2.5 font-medium text-structure underline'
const SHELF_SIZE = 8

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
  const stock = useAllProducts('active')
  const shelf = shelfOrder(stock.data ?? [])
  const [moving, setMoving] = useState<Product | null>(null)
  const [message, setMessage] = useState('')
  // Se o produto saiu da lista, o botão que abriu o painel não existe mais.
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (message && document.activeElement === document.body) heading.current?.focus()
  }, [message])
  if (data.products === 0 && data.recent_movements.length === 0) {
    return (
      <p className="panel px-4 py-6">
        {isAdmin ? 'Comece cadastrando um produto em ' : 'Ainda não há produtos. Veja em '}
        <Link className="font-medium text-structure underline" to="/produtos">
          Produtos
        </Link>
        .
      </p>
    )
  }

  const figures = [
    ...(stock.data
      ? [{ value: totalUnits(stock.data), label: 'unidades em estoque' }]
      : []),
    { value: data.products, label: data.products === 1 ? 'produto ativo' : 'produtos ativos' },
    { value: data.low_stock, label: 'abaixo do mínimo', color: 'text-beam-ink' },
    { value: data.out_of_stock, label: data.out_of_stock === 1 ? 'esgotado' : 'esgotados', color: 'text-danger' },
  ]
  return (
    <>
      <ul className="flex flex-wrap gap-x-10 gap-y-2">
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

      <section className="panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 ref={heading} tabIndex={-1} className="condensed text-2xl font-semibold">
            Prateleira
          </h2>
          <p className="text-sm text-ink/70">
            A linha tracejada é o mínimo. Os mais críticos vêm primeiro.
          </p>
        </div>
        <Success message={message} />
        {stock.isPending && <Loading />}
        {stock.isError && <LoadError error={stock.error} onRetry={() => void stock.refetch()} />}
        {stock.data?.length === 0 && <p>Nenhum produto ativo.</p>}
        {shelf.length > 0 && (
          <Shelf
            items={shelf.slice(0, SHELF_SIZE)}
            onMove={(product) => {
              setMessage('')
              setMoving(product)
            }}
          />
        )}
        {shelf.length > SHELF_SIZE && (
          <Link className={LINK} to="/produtos">
            Ver os {shelf.length} produtos
          </Link>
        )}
        {data.low_stock > SHELF_SIZE && (
          <p>
            <Link className={LINK} to="/relatorios">
              Ver os {data.low_stock} produtos a repor
            </Link>
          </p>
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
          <p className="panel px-4 py-4">Nenhuma movimentação ainda.</p>
        ) : (
          <>
            <MovementTable items={data.recent_movements} showProduct />
            <Link className={LINK} to="/movimentacoes">
              Ver o histórico completo
            </Link>
          </>
        )}
      </section>
      {moving && (
        <MovementDialog
          product={moving}
          isAdmin={isAdmin}
          onClose={() => setMoving(null)}
          onDone={(text) => {
            setMoving(null)
            setMessage(text)
          }}
        />
      )}
    </>
  )
}
