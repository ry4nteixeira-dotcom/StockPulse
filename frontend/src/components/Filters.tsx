import { SlidersHorizontal } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'

import { Button } from './Button'

interface FiltersProps {
  /** Quantos filtros estão em uso. */
  active: number
  onClear: () => void
  /** Colunas em telas largas. */
  className: string
  children: ReactNode
}

/** Filtros à vista em telas largas; no celular, recolhidos num botão que diz quantos estão em uso. */
export function Filters({ active, onClear, className, children }: FiltersProps) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <>
      <Button
        variant="secondary"
        aria-expanded={open}
        aria-controls={id}
        className="flex items-center gap-2 justify-self-start px-4! sm:hidden"
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal aria-hidden size={18} />
        Filtrar
        {active > 0 && (
          <span className="grid h-6 min-w-6 place-items-center rounded-[5px] bg-action px-1 text-sm tabular-nums">
            {active}
            <span className="sr-only">{active === 1 ? ' ativo' : ' ativos'}</span>
          </span>
        )}
      </Button>
      <div id={id} data-open={open} className="filters -mx-1 px-1 max-sm:col-span-full sm:mx-0 sm:px-0">
        <div className={`grid gap-3 pt-3 sm:pt-0 ${className}`}>
          {children}
          {active > 0 && (
            <Button variant="quiet" className="justify-self-start sm:hidden" onClick={onClear}>
              Limpar filtros
            </Button>
          )}
        </div>
      </div>
    </>
  )
}
