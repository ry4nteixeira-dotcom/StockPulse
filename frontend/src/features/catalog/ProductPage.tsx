import { useState } from 'react'
import { Link, useParams } from 'react-router'

import { Button } from '../../components/Button'
import { ErrorNotice, LoadError, Loading, Success } from '../../components/Feedback'
import { Page } from '../../components/Page'
import { StockLabel, StockRuler } from '../../components/StockRuler'
import { formatMoney } from '../../lib/money'
import { History } from '../inventory/History'
import { MovementDialog } from '../inventory/MovementDialog'
import { useProduct, useSetProductActive, type Product } from './api'
import { ProductDialog } from './ProductDialog'

export function ProductPage({ isAdmin }: { isAdmin: boolean }) {
  const { id = '' } = useParams()
  const product = useProduct(id)

  return (
    <>
      <nav className="mx-auto max-w-5xl px-4 pt-4 sm:px-6">
        <Link className="inline-block py-2.5 font-medium text-structure underline" to="/produtos">
          Voltar para produtos
        </Link>
      </nav>
      {product.data ? (
        <ProductDetails product={product.data} isAdmin={isAdmin} />
      ) : (
        <Page title="Produto">
          {product.isPending && <Loading />}
          {product.isError && (
            <LoadError error={product.error} onRetry={() => void product.refetch()} />
          )}
        </Page>
      )}
    </>
  )
}

function ProductDetails({ product, isAdmin }: { product: Product; isAdmin: boolean }) {
  const setActive = useSetProductActive(product.id)
  const [editing, setEditing] = useState(false)
  const [moving, setMoving] = useState(false)
  const [page, setPage] = useState(1)
  const [message, setMessage] = useState('')

  const toggle = () => {
    setMessage('')
    const next = !product.is_active
    setActive.mutate(next, {
      onSuccess: () => setMessage(next ? 'Produto reativado.' : 'Produto desativado.'),
    })
  }

  return (
    <Page
      title={product.name}
      actions={
        isAdmin && (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Editar
            </Button>
            <Button variant="secondary" disabled={setActive.isPending} onClick={toggle}>
              {product.is_active ? 'Desativar' : 'Reativar'}
            </Button>
          </div>
        )
      }
    >
      <Success message={message} />
      <ErrorNotice error={setActive.error} />
      <section aria-label="Saldo" className="bg-sheet p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p>
            <span className="condensed text-6xl font-semibold tabular-nums">
              {product.current_stock}
            </span>{' '}
            em estoque, mínimo {product.min_stock}
          </p>
          {product.is_active ? (
            <StockLabel current={product.current_stock} minimum={product.min_stock} />
          ) : (
            <p className="font-medium text-danger">Desativado</p>
          )}
        </div>
        <div className="mt-4">
          <StockRuler current={product.current_stock} minimum={product.min_stock} />
        </div>
        {product.is_active && (
          <Button
            className="mt-4"
            onClick={() => {
              setMessage('')
              setMoving(true)
            }}
          >
            Movimentar
          </Button>
        )}
      </section>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
        {[
          ['SKU', product.sku],
          ['Categoria', product.category_name ?? 'Sem categoria'],
          ['Custo', formatMoney(product.cost_price)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-ink/75">{label}</dt>
            <dd className="font-medium wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      {product.description && <p className="max-w-prose wrap-anywhere">{product.description}</p>}
      <section className="space-y-3">
        <h2 className="condensed text-2xl font-semibold">Ficha de estoque</h2>
        <History
          filters={{ product_id: product.id, page }}
          onPage={setPage}
          empty="Nenhuma movimentação. O saldo começa pela primeira entrada."
        />
      </section>
      {moving && (
        <MovementDialog
          product={product}
          isAdmin={isAdmin}
          onClose={() => setMoving(false)}
          onDone={(text) => {
            setMoving(false)
            setPage(1)
            setMessage(text)
          }}
        />
      )}
      {editing && (
        <ProductDialog
          product={product}
          onClose={() => setEditing(false)}
          onDone={(text) => {
            setEditing(false)
            setMessage(text)
          }}
        />
      )}
    </Page>
  )
}
