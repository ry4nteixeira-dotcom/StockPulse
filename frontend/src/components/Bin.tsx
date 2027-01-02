import type { CSSProperties } from 'react'

import { ruler, stockState } from '../lib/stock'

const FRONT = {
  out: 'transparent',
  low: 'var(--color-beam)',
  ok: '#4a74d6',
}

interface BinProps {
  current: number
  minimum: number
  /** Posição na fileira: as caixas sobem uma depois da outra. */
  order?: number
  className?: string
  /** Com 3D na tela de cima, aqui fica só o vão, com as medidas para as caixas. */
  hollow?: boolean
}

/** Vão da prateleira: caixas até o saldo, linha tracejada no mínimo. O número vem ao lado. */
export function Bin({ current, minimum, order = 0, className = '', hollow = false }: BinProps) {
  const { level, mark } = ruler(current, minimum)
  const kind = stockState(current, minimum).kind
  return (
    <div
      aria-hidden
      className={`relative overflow-hidden rounded-t-md vitrine ${
        kind === 'out' ? 'inset-ring-2 inset-ring-danger' : ''
      } ${className}`}
    >
      {/* A tampa e a lateral da caixa ocupam esta margem. */}
      <div
        className="absolute inset-x-0 top-4 bottom-0 mr-4 ml-2"
        data-bin={kind}
        data-level={level}
        data-mark={minimum > 0 ? mark : undefined}
      >
        {!hollow && kind !== 'out' && (
          <div
            className="crate crate-stack"
            style={
              {
                '--front': FRONT[kind],
                '--order': order * 3,
                '--y': `${100 - level}%`,
              } as CSSProperties
            }
          />
        )}
        {!hollow && minimum > 0 && (
          <div
            className="absolute -right-4 -left-2 border-t-2 border-dashed border-ink/90"
            style={{ bottom: `${mark}%` }}
          />
        )}
      </div>
    </div>
  )
}

/** Tábua da prateleira, contínua entre um vão e outro. */
export function Board({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`relative h-2.5 board ${className}`}
    />
  )
}
