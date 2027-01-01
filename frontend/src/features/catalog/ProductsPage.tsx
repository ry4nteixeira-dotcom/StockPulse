import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { Button } from '../../components/Button'
import { LoadError, Loading, Success } from '../../components/Feedback'
import { Field, SelectField } from '../../components/Field'
import { Page } from '../../components/Page'
import { Pagination } from '../../components/Pagination'
import { StockLabel, StockRuler } from '../../components/StockRuler'
import { useDebounced } from '../../lib/useDebounced'
import { MovementDialog } from '../inventory/MovementDialog'
import { useCategories, useProducts, type Product } from './api'
import { CategoriesDialog } from './CategoriesDialog'
import { ProductDialog } from './ProductDialog'

const COLUMNS =
  'grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 ' +
  'md:grid-cols-[minmax(0,1fr)_8rem_4rem_13rem]'

export function ProductsPage({ isAdmin }: { isAdmin: boolean }) {
  // Os filtros ficam na URL: voltar de um produto mantém a mesma lista.
  const [params, setParams] = useSearchParams()
  const filters = {
    search: params.get('busca') ?? '',
    category_id: params.get('categoria') ?? '',
    status: params.get('situacao') ?? 'active',
    page: Number(params.get('pagina')) || 1,
  }
  const setFilter = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (name !== 'pagina') next.delete('pagina')
        if (value) next.set(name, value)
        else next.delete(name)
        return next
      },
      { replace: true },
    )

  const [typed, setTyped] = useState(filters.search)
  const search = useDebounced(typed)
  // A busca também muda por fora (menu, voltar do navegador): o campo acompanha.
  const [shown, setShown] = useState(filters.search)
  if (shown !== filters.search) {
    setShown(filters.search)
    if (filters.search !== search) setTyped(filters.search)
  }
  useEffect(() => {
    if (search !== filters.search) setFilter('busca', search)
    // Reage só ao que foi digitado; a URL é consequência.
  }, [search])

  const products = useProducts(filters)
  const categories = useCategories()
  const [dialog, setDialog] = useState<'product' | 'categories' | null>(null)
  const [message, setMessage] = useState('')
  const [moving, setMoving] = useState<Product | null>(null)
  const filtered = Boolean(filters.search || filters.category_id || filters.status !== 'active')

  const open = (next: 'product' | 'categories') => {
    setMessage('')
    setDialog(next)
  }

  return (
    <Page
      title="Produtos"
      actions={
        isAdmin && (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => open('categories')}>
              Categorias
            </Button>
            <Button onClick={() => open('product')}>Novo produto</Button>
          </div>
        )
      }
    >
      <Success message={message} />
      <div role="search" className="grid gap-3 sm:grid-cols-[1fr_14rem_10rem]">
        <Field
          label="Buscar por nome ou SKU"
          type="search"
          required={false}
          maxLength={100}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
        <SelectField
          label="Categoria"
          value={filters.category_id}
          onChange={(event) => setFilter('categoria', event.target.value)}
        >
          <option value="">Todas</option>
          {categories.data?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Situação"
          value={filters.status}
          onChange={(event) => setFilter('situacao', event.target.value)}
        >
          <option value="active">Ativos</option>
          <option value="inactive">Desativados</option>
          <option value="all">Todos</option>
        </SelectField>
      </div>

      {products.isPending && <Loading />}
      {products.isError && (
        <LoadError error={products.error} onRetry={() => void products.refetch()} />
      )}
      {products.data?.total === 0 && (
        <p className="bg-sheet px-4 py-6">
          {filtered
            ? 'Nenhum produto com esses filtros.'
            : isAdmin
              ? 'Nenhum produto ainda. Comece por “Novo produto”.'
              : 'Nenhum produto cadastrado. Peça a um administrador.'}
        </p>
      )}
      {products.data && products.data.total > 0 && (
        <>
          {products.data.items.length === 0 && (
            <p className="bg-sheet px-4 py-6">Esta página está vazia.</p>
          )}
          <div>
            <div
              aria-hidden
              className={`${COLUMNS} hidden border-b-2 border-ink/25 bg-sheet py-2 text-sm font-medium md:grid`}
            >
              <span>Produto</span>
              <span>SKU</span>
              <span className="text-right">Saldo</span>
              <span>Situação</span>
            </div>
            <ul className="divide-y divide-ink/15 bg-sheet">
              {products.data.items.map((product) => (
                <li key={product.id} className={`${COLUMNS} grid py-3`}>
                  <div className="min-w-0">
                    <Link
                      className="inline-block py-0.5 font-medium wrap-anywhere text-structure underline"
                      to={`/produtos/${product.id}`}
                    >
                      {product.name}
                    </Link>
                    <p className="text-sm wrap-anywhere text-ink/75">
                      <span className="block md:hidden">{product.sku}</span>
                      {product.category_name}
                      {!product.is_active && <span className="block">Desativado</span>}
                    </p>
                  </div>
                  <p className="hidden wrap-anywhere tabular-nums md:block">{product.sku}</p>
                  <p className="condensed text-right text-3xl font-semibold tabular-nums">
                    {product.current_stock}
                    <span className="sr-only"> em estoque</span>
                  </p>
                  <div className="col-span-2 md:col-span-1">
                    <StockRuler current={product.current_stock} minimum={product.min_stock} />
                    <div className="mt-1 flex items-center justify-between gap-2 text-sm">
                      <StockLabel current={product.current_stock} minimum={product.min_stock} />
                      {product.is_active && (
                        <Button
                          variant="quiet"
                          onClick={() => {
                            setMessage('')
                            setMoving(product)
                          }}
                        >
                          Movimentar<span className="sr-only"> {product.name}</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <Pagination
            page={filters.page}
            pageSize={products.data.page_size}
            total={products.data.total}
            onChange={(page) => setFilter('pagina', String(page))}
          />
        </>
      )}
      {dialog === 'product' && (
        <ProductDialog
          onClose={() => setDialog(null)}
          onDone={(text) => {
            setDialog(null)
            setMessage(text)
          }}
        />
      )}
      {dialog === 'categories' && <CategoriesDialog onClose={() => setDialog(null)} />}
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
    </Page>
  )
}
