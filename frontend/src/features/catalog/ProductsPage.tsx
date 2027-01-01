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
      {products.data?.items.length === 0 && (
        <p className="bg-sheet px-4 py-6">
          {filtered
            ? 'Nenhum produto com esses filtros.'
            : isAdmin
              ? 'Nenhum produto ainda. Comece por “Novo produto”.'
              : 'Nenhum produto cadastrado. Peça a um administrador.'}
        </p>
      )}
      {products.data && products.data.items.length > 0 && (
        <>
          <table className="w-full bg-sheet text-left">
            <thead>
              <tr className="border-b-2 border-ink/25 text-sm">
                <th className="px-3 py-2 font-medium sm:px-4">Produto</th>
                <th className="hidden px-4 py-2 font-medium sm:table-cell">SKU</th>
                <th className="px-3 py-2 text-right font-medium sm:px-4">Saldo</th>
                <th className="w-32 px-3 py-2 font-medium sm:w-64 sm:px-4">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/15">
              {products.data.items.map((product) => (
                <tr key={product.id}>
                  <td className="px-3 py-3 sm:px-4">
                    <Link
                      className="font-medium text-structure underline"
                      to={`/produtos/${product.id}`}
                    >
                      {product.name}
                    </Link>
                    <p className="text-sm text-ink/75">
                      <span className="sm:hidden">{product.sku} </span>
                      {product.category_name}
                      {!product.is_active && <span className="block">Desativado</span>}
                    </p>
                  </td>
                  <td className="hidden px-4 py-3 tabular-nums sm:table-cell">{product.sku}</td>
                  <td className="condensed px-3 py-3 text-right text-2xl font-semibold tabular-nums sm:px-4">
                    {product.current_stock}
                  </td>
                  <td className="px-3 py-3 sm:px-4">
                    <StockRuler current={product.current_stock} minimum={product.min_stock} />
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-sm">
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
