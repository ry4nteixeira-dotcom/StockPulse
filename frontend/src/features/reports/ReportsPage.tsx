import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { LoadError, Loading, Success } from '../../components/Feedback'
import { Filters } from '../../components/Filters'
import { Field, SelectField } from '../../components/Field'
import { Page } from '../../components/Page'
import { Pagination } from '../../components/Pagination'
import { useAllProducts, type Product } from '../catalog/api'
import { ProductLink } from '../catalog/ProductLink'
import { MovementDialog } from '../inventory/MovementDialog'
import { useLowStock, useSummary } from './api'
import { LowStockList } from './LowStockList'

export function ReportsPage({ isAdmin }: { isAdmin: boolean }) {
  const [params] = useSearchParams()
  const summary = params.get('aba') === 'resumo'
  const tab = (selected: boolean) =>
    `inline-block min-h-11 border-b-4 px-1 py-2 ${
      selected ? 'border-structure font-medium' : 'border-transparent text-ink/75'
    }`

  return (
    <Page title="Relatórios">
      <nav aria-label="Relatório" className="flex gap-6 border-b border-ink/20">
        <Link className={tab(!summary)} to="/relatorios" aria-current={summary ? undefined : 'page'}>
          Reposição
        </Link>
        <Link
          className={tab(summary)}
          to="/relatorios?aba=resumo"
          aria-current={summary ? 'page' : undefined}
        >
          Resumo por período
        </Link>
      </nav>
      {summary ? <PeriodSummary /> : <LowStock isAdmin={isAdmin} />}
    </Page>
  )
}

function LowStock({ isAdmin }: { isAdmin: boolean }) {
  const [page, setPage] = useState(1)
  const [moving, setMoving] = useState<Product | null>(null)
  const [message, setMessage] = useState('')
  const low = useLowStock(page)
  if (low.isPending) return <Loading />
  if (low.isError) return <LoadError error={low.error} onRetry={() => void low.refetch()} />
  return (
    <>
      <Success message={message} />
      {low.data.total === 0 ? (
        <p className="panel px-4 py-6">Nenhum produto abaixo do mínimo.</p>
      ) : (
        <>
          <p>Esgotados primeiro, depois quem tem mais unidades faltando.</p>
          <LowStockList
            items={low.data.items}
            onMove={(product) => {
              setMessage('')
              setMoving(product)
            }}
          />
          <Pagination page={page} pageSize={low.data.page_size} total={low.data.total} onChange={setPage} />
        </>
      )}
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

function PeriodSummary() {
  const [filters, setFilters] = useState({ date_from: '', date_to: '', product_id: '', page: 1 })
  const set = (name: string, value: string) =>
    setFilters((current) => ({ ...current, [name]: value, page: 1 }))
  const products = useAllProducts('all')
  const summary = useSummary(filters)

  return (
    <>
      <div>
        <Filters
          active={[filters.date_from, filters.date_to, filters.product_id].filter(Boolean).length}
          onClear={() => setFilters({ date_from: '', date_to: '', product_id: '', page: 1 })}
          className="sm:grid-cols-[10rem_10rem_minmax(0,1fr)]"
        >
          <Field
            label="De"
            type="date"
            required={false}
            value={filters.date_from}
            onChange={(event) => set('date_from', event.target.value)}
          />
          <Field
            label="Até"
            type="date"
            required={false}
            value={filters.date_to}
            onChange={(event) => set('date_to', event.target.value)}
          />
          <SelectField
            label="Produto"
            value={filters.product_id}
            onChange={(event) => set('product_id', event.target.value)}
          >
            <option value="">Todos</option>
            {products.data?.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name} ({product.sku})
              </option>
            ))}
          </SelectField>
        </Filters>
      </div>

      {summary.isPending && <Loading />}
      {summary.isError && (
        <LoadError error={summary.error} onRetry={() => void summary.refetch()} />
      )}
      {summary.data?.total === 0 && (
        <p className="panel px-4 py-6">Nenhuma movimentação nesse período.</p>
      )}
      {summary.data && summary.data.total > 0 && (
        <>
          <table className="panel w-full text-right tabular-nums [&_td]:align-baseline">
            <thead>
              <tr className="border-b-2 border-ink/25 text-sm">
                <th className="px-3 py-2 text-left font-medium">Produto</th>
                <th className="px-2 py-2 font-medium">Entradas</th>
                <th className="px-2 py-2 font-medium">Saídas</th>
                <th className="px-2 py-2 font-medium">Ajustes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/15">
              {summary.data.items.map((item) => (
                <tr key={item.product_id}>
                  <td className="px-3 py-2 text-left">
                    <ProductLink id={item.product_id} name={item.name} />
                  </td>
                  <td className="px-2 py-2">{item.entries}</td>
                  <td className="px-2 py-2">{item.exits}</td>
                  <td className="px-2 py-2">{item.adjustments}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-ink/25 font-semibold">
                <th className="px-3 py-2 text-left">Total do período</th>
                <td className="px-2 py-2">{summary.data.totals.entries}</td>
                <td className="px-2 py-2">{summary.data.totals.exits}</td>
                <td className="px-2 py-2">{summary.data.totals.adjustments}</td>
              </tr>
            </tfoot>
          </table>
          <Pagination
            page={filters.page}
            pageSize={summary.data.page_size}
            total={summary.data.total}
            onChange={(page) => setFilters((current) => ({ ...current, page }))}
          />
        </>
      )}
    </>
  )
}
