import { useState } from 'react'

import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { ErrorNotice } from '../../components/Feedback'
import { Field } from '../../components/Field'
import { StockRuler } from '../../components/StockRuler'
import { formValues } from '../../lib/form'
import { ApiError, api } from '../../lib/http'
import { requestKeys } from '../../lib/requestKeys'
import { previewStock, type MovementType } from '../../lib/stock'
import type { Product } from '../catalog/api'
import { TYPE_LABELS, useRegisterMovement, type Movement } from './api'

const DONE: Record<MovementType, string> = {
  in: 'Entrada registrada',
  out: 'Saída registrada',
  adjustment: 'Ajuste registrado',
}

interface MovementDialogProps {
  product: Product
  isAdmin: boolean
  onClose: () => void
  onDone: (message: string) => void
}

export function MovementDialog({ product, isAdmin, onClose, onDone }: MovementDialogProps) {
  const register = useRegisterMovement()
  const [keyFor] = useState(() => requestKeys())
  const [type, setType] = useState<MovementType>('in')
  const [quantity, setQuantity] = useState('')
  // O saldo que está na tela, enviado no ajuste para detectar mudança.
  const [balance, setBalance] = useState(product.current_stock)
  const preview = previewStock(balance, type, quantity)
  const short = preview !== null && preview < 0
  const types: MovementType[] = isAdmin ? ['in', 'out', 'adjustment'] : ['in', 'out']

  const done = (movement: Movement) =>
    onDone(
      `${DONE[movement.type]} em ${movement.product_name}. Saldo: ${movement.stock_after}.`,
    )

  const submit = (reason: string) => {
    const base = { product_id: product.id, reason }
    const body =
      type === 'adjustment'
        ? { ...base, counted_quantity: Number(quantity), expected_stock: balance }
        : { ...base, quantity: Number(quantity) }
    register.mutate(
      { type, body, key: keyFor({ type, body }) },
      {
        onSuccess: done,
        onError: (error) => {
          const stale = ['stock_changed', 'insufficient_stock']
          if (error instanceof ApiError && stale.includes(error.code)) {
            void api<Product>(`/products/${product.id}`).then((fresh) =>
              setBalance(fresh.current_stock),
            )
          }
        },
      },
    )
  }

  return (
    <Dialog side title={`Movimentar ${product.name}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => submit(formValues(event).reason ?? '')}
      >
        <fieldset>
          <legend className="font-medium">Tipo</legend>
          <div className="mt-1 flex flex-wrap gap-4">
            {types.map((option) => (
              <label key={option} className="flex min-h-11 items-center gap-2">
                <input
                  type="radio"
                  name="type"
                  value={option}
                  checked={type === option}
                  onChange={() => {
                    setType(option)
                    register.reset()
                  }}
                />
                {TYPE_LABELS[option]}
              </label>
            ))}
          </div>
        </fieldset>
        <Field
          label={type === 'adjustment' ? 'Quantidade contada' : 'Quantidade'}
          type="number"
          inputMode="numeric"
          min={type === 'adjustment' ? 0 : 1}
          max={1_000_000_000}
          step={1}
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          data-autofocus
        />
        <div aria-live="polite" className="bg-floor p-3">
          <p>
            Saldo atual <strong className="tabular-nums">{balance}</strong>
            {preview !== null && !short && (
              <>
                , passa a <strong className="tabular-nums">{preview}</strong>
              </>
            )}
          </p>
          <div className="mt-2">
            <StockRuler
              current={preview === null || short ? balance : preview}
              minimum={product.min_stock}
            />
          </div>
          {short && <p className="mt-2 text-danger">A saída é maior que o saldo.</p>}
        </div>
        <Field
          label="Justificativa"
          name="reason"
          minLength={3}
          maxLength={300}
          autoComplete="off"
          hint="Fica no histórico e não pode ser alterada. Ex.: compra semanal."
        />
        <ErrorNotice error={register.error} />
        <Button type="submit" disabled={register.isPending || short}>
          {register.isPending ? 'Registrando…' : `Registrar ${TYPE_LABELS[type].toLowerCase()}`}
        </Button>
      </form>
    </Dialog>
  )
}
