import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import { Counter } from '../../components/Counter'
import { LoadError, Loading, Success } from '../../components/Feedback'
import { Page } from '../../components/Page'
import { formatMoney } from '../../lib/money'
import { formatNumber } from '../../lib/number'
import { restockStatus, shelfOrder, totalUnits } from '../../lib/shelf'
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

  const units = stock.data && totalUnits(stock.data)
  const restock = stock.data && restockStatus(stock.data)
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        {/* A primeira leitura é o que pede ação. Guarda a altura enquanto os produtos carregam. */}
        <p className="flex min-h-18 items-end gap-4 sm:min-h-24">
          {restock && restock.count > 0 && (
            <>
              <span className="condensed text-7xl leading-none font-semibold text-beam-ink tabular-nums sm:text-8xl">
                <Counter value={restock.count} />
              </span>
              <span className="pb-1.5 text-xl leading-tight sm:pb-2.5">
                <span className="font-semibold">
                  {restock.count === 1 ? 'produto para repor' : 'produtos para repor'}
                </span>
                <span className="block text-ink/80">{restock.detail}</span>
              </span>
            </>
          )}
          {restock?.count === 0 && (
            <span className="condensed text-5xl leading-none font-semibold sm:text-6xl">
              Nada para repor
            </span>
          )}
        </p>
        <p className="wrap-anywhere text-ink/80">
          {units !== undefined && (
            <>
              <strong className="text-ink tabular-nums">{formatNumber(units)}</strong>{' '}
              {units === 1 ? 'unidade' : 'unidades'} em{' '}
            </>
          )}
          {data.products} {data.products === 1 ? 'produto ativo' : 'produtos ativos'}
          <span className="block">
            <strong className="text-ink tabular-nums">{formatMoney(data.stock_value)}</strong> em
            estoque, a preço de custo
          </span>
        </p>
      </div>

      <section className="space-y-4 pt-4 sm:pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 ref={heading} tabIndex={-1} className="condensed text-3xl font-semibold">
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

      <section className="space-y-3 pt-8">
        <h2 className="condensed text-3xl font-semibold">Entradas e saídas</h2>
        <p className="text-sm text-ink/75">Em unidades. Ajustes de inventário não entram aqui.</p>
        <FlowChart days={data.daily} />
      </section>

      <section className="space-y-3 pt-8">
        <h2 className="condensed text-3xl font-semibold">Últimas movimentações</h2>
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
