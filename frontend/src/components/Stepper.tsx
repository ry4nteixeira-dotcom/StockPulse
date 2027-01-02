import { Minus, Plus } from 'lucide-react'
import { useId } from 'react'

import { MAX_QUANTITY, stepQuantity } from '../lib/stock'

const STEP =
  'grid size-13 place-items-center rounded-control transition-[transform,background-color] duration-150 ease-out not-disabled:hover:bg-ink/10 active:scale-[0.94] motion-reduce:transition-none disabled:opacity-40'

interface StepperProps {
  label: string
  value: string
  min: number
  onChange: (value: string) => void
  /** Liga o campo ao aviso que explica por que o número não serve. */
  describedBy?: string
}

/** Quantidade inteira: dá para digitar ou ir de um em um. */
export function Stepper({ label, value, min, onChange, describedBy }: StepperProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <div className="mt-1 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center rounded-[12px] border border-ink/45 well p-1 transition-colors duration-150 hover:border-ink/70 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-structure">
        <button
          type="button"
          aria-label="Menos um"
          className={STEP}
          disabled={Number(value) <= min}
          onClick={() => onChange(stepQuantity(value, -1, min))}
        >
          <Minus aria-hidden size={20} />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          required
          min={min}
          max={MAX_QUANTITY}
          step={1}
          placeholder="0"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={describedBy ? true : undefined}
          aria-describedby={describedBy}
          data-autofocus
          className="condensed h-13 w-full min-w-0 appearance-none bg-transparent text-center text-4xl font-semibold tabular-nums outline-none! placeholder:text-ink/40"
        />
        <button
          type="button"
          aria-label="Mais um"
          className={STEP}
          onClick={() => onChange(stepQuantity(value, 1, min))}
        >
          <Plus aria-hidden size={20} />
        </button>
      </div>
    </div>
  )
}
