import { useRef } from 'react'

import { Bin, Board } from '../../components/Bin'
import { Counter } from '../../components/Counter'
import { StockLabel } from '../../components/StockRuler'
import { useCrates } from '../../components/useCrates'
import { binLayout } from '../reports/binLayout'

interface MovementPreviewProps {
  balance: number
  /** Saldo depois da movimentação, ou null enquanto o número não serve. */
  preview: number | null
  minimum: number
}

/** O vão do produto já com o saldo que a movimentação deixaria: as caixas entram e saem na hora. */
export function MovementPreview({ balance, preview, minimum }: MovementPreviewProps) {
  const short = preview !== null && preview < 0
  const next = short ? null : preview
  const shown = next ?? balance
  const area = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const { flat } = useCrates(
    canvas,
    area,
    { enter: 'drop', depth: 18, pad: { left: 0, right: 0, top: 0, bottom: 0 } },
    (box) => binLayout(area.current!, box),
    `${shown} ${minimum}`,
  )
  return (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-5">
      <div ref={area} className="relative overflow-hidden">
        <Bin current={shown} minimum={minimum} hollow={!flat} className="mx-1 h-36" />
        <Board />
        {!flat && (
          <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
        )}
      </div>
      <div aria-live="polite" className="self-center">
        <p className="text-ink/80">
          {next === null ? (
            'Saldo atual'
          ) : (
            <>
              De <strong className="text-ink tabular-nums">{balance}</strong> passa a
            </>
          )}
        </p>
        <p className="condensed text-6xl leading-none font-semibold tabular-nums">
          <Counter value={shown} from={balance} />
        </p>
        <p className="mt-1 min-h-12">
          {next !== null && <StockLabel current={next} minimum={minimum} />}
          {short && (
            <span id="stock-short" className="text-danger">
              A saída é maior que o saldo.
            </span>
          )}
        </p>
      </div>
    </div>
  )
}
