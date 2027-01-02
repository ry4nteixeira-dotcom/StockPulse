import { useRef, useState } from 'react'

import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { ErrorNotice } from '../../components/Feedback'
import { Field } from '../../components/Field'
import { Segmented } from '../../components/Segmented'
import { Stepper } from '../../components/Stepper'
import { formValues } from '../../lib/form'
import { gsap, useGSAP } from '../../lib/gsap'
import { ApiError, api } from '../../lib/http'
import { prefersReducedMotion } from '../../lib/motion'
import { requestKeys } from '../../lib/requestKeys'
import { previewStock, type MovementType } from '../../lib/stock'
import type { Product } from '../catalog/api'
import { TYPE_LABELS, useRegisterMovement, type Movement } from './api'
import { MovementPreview } from './MovementPreview'

const DONE: Record<MovementType, string> = {
  in: 'Entrada registrada',
  out: 'Saída registrada',
  adjustment: 'Ajuste registrado',
}

/** O que cada tipo quer dizer, na hora de escolher. */
const MEANING: Record<MovementType, string> = {
  in: 'Mercadoria que chegou. Soma ao saldo.',
  out: 'Venda ou uso. Não passa do saldo.',
  adjustment: 'O saldo passa a ser o que foi contado.',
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

  // Recusa na hora: o campo treme uma vez, junto com o aviso escrito.
  const field = useRef<HTMLDivElement>(null)
  useGSAP(
    () => {
      if (!short || prefersReducedMotion()) return
      gsap.to(field.current, { keyframes: { x: [0, 9, -7, 5, -3, 0] }, duration: 0.38, ease: 'power1.out' })
    },
    { dependencies: [short], revertOnUpdate: true },
  )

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
        className="space-y-5"
        onSubmit={(event) => submit(formValues(event).reason ?? '')}
      >
        <Segmented
          legend="Tipo de movimentação"
          name="type"
          options={types.map((option) => ({ value: option, label: TYPE_LABELS[option] }))}
          value={type}
          onChange={(option) => {
            setType(option)
            register.reset()
          }}
        />
        <p className="text-ink/80">{MEANING[type]}</p>
        <MovementPreview balance={balance} preview={preview} minimum={product.min_stock} />
        <div ref={field}>
          <Stepper
            label={type === 'adjustment' ? 'Quantidade contada' : 'Quantidade'}
            min={type === 'adjustment' ? 0 : 1}
            value={quantity}
            onChange={setQuantity}
            describedBy={short ? 'stock-short' : undefined}
          />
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
        <Button type="submit" className="w-full" disabled={register.isPending || short}>
          {register.isPending ? 'Registrando…' : `Registrar ${TYPE_LABELS[type].toLowerCase()}`}
        </Button>
      </form>
    </Dialog>
  )
}
