import { useRef, useState } from 'react'

import { Bin, Board } from '../../components/Bin'
import { Button } from '../../components/Button'
import { Counter } from '../../components/Counter'
import { Segmented } from '../../components/Segmented'
import { StockLabel } from '../../components/StockRuler'
import { useCrates } from '../../components/useCrates'
import type { Crate } from '../../lib/crates'
import { previewStock, stockState, type MovementType } from '../../lib/stock'

const KINDS: { type: MovementType; label: string; text: string }[] = [
  { type: 'in', label: 'Entrada', text: 'Mercadoria que chegou. Soma ao saldo.' },
  {
    type: 'out',
    label: 'Saída',
    text: 'O que foi vendido ou usado. Nunca deixa o saldo negativo.',
  },
  {
    type: 'adjustment',
    label: 'Ajuste',
    text: 'A contagem física difere do sistema. Só o administrador faz.',
  },
]
const MINIMUM = 20
const ROW = 10
const ROWS = 6
const PAD = { left: 10, right: 26, top: 70, bottom: 6 }

/** Uma caixa por unidade, dez por fileira: dá para contar o saldo. */
export function demoCrates(stock: number, width: number, height: number): Crate[] {
  const wide = width / ROW
  const tall = height / ROWS
  const color = stockState(stock, MINIMUM).kind === 'low' ? 'low' : 'ok'
  return Array.from({ length: stock }, (_, index) => ({
    id: String(index),
    left: (index % ROW) * wide + 1,
    width: wide - 2,
    bottom: Math.floor(index / ROW) * tall,
    height: tall - 1,
    color,
    column: index % ROW,
  }))
}

/** A regra de saldo do app, para experimentar. Ilustração: nada vai para a API. */
export function MovementDemo() {
  const [stock, setStock] = useState(6)
  const [type, setType] = useState<MovementType>('in')
  const [quantity, setQuantity] = useState(8)
  const kind = KINDS.find((item) => item.type === type)!
  const after = previewStock(stock, type, String(quantity))
  const refused = after !== null && after < 0
  const full = after !== null && after > ROW * ROWS
  const area = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const { crates, flat } = useCrates(
    canvas,
    area,
    { enter: 'drop', depth: 30, pad: PAD },
    (box) => ({
      crates: demoCrates(stock, box.width, box.height),
      floors: [{ left: -10, right: box.width + 10, y: 0 }],
      marks: [{ left: -8, right: box.width + 20, y: (box.height * MINIMUM) / (ROW * ROWS) }],
    }),
    stock,
  )

  return (
    <div className="panel grid overflow-clip md:grid-cols-[2fr_3fr]">
      <div className="well px-8 pt-8 pb-6 sm:px-12">
        {flat ? (
          <Bin current={stock} minimum={MINIMUM} className="h-44 sm:h-72" />
        ) : (
          <div
            ref={area}
            className="relative mt-10 mr-3 h-48 sm:h-72"
            onPointerMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect()
              crates.current?.point(event.clientX - box.left, event.clientY - box.top)
            }}
            onPointerLeave={() => crates.current?.point(null)}
          >
            <canvas
              ref={canvas}
              aria-hidden
              className="pointer-events-none absolute"
              style={{
                left: -PAD.left,
                top: -PAD.top,
                width: `calc(100% + ${PAD.left + PAD.right}px)`,
                height: `calc(100% + ${PAD.top + PAD.bottom}px)`,
              }}
            />
          </div>
        )}
        <Board className="-mx-4" />
        <div role="status" className="mt-4 flex flex-wrap items-baseline gap-x-3">
          <span className="condensed text-6xl leading-none font-semibold tabular-nums">
            <Counter value={stock} />
          </span>
          <StockLabel current={stock} minimum={MINIMUM} />
        </div>
        <p className="mt-1 text-sm text-ink/75">Fita isolante 20 m, mínimo {MINIMUM}</p>
      </div>

      <div className="flex flex-col gap-6 p-6 sm:p-10">
        <Segmented
          legend="Tipo de movimentação"
          name="demo-type"
          options={KINDS.map((item) => ({ value: item.type, label: item.label }))}
          value={type}
          onChange={setType}
        />
        <p className="min-h-12 text-ink/80">{kind.text}</p>

        <div>
          <label
            htmlFor="demo-quantity"
            className="flex items-baseline justify-between gap-4 font-medium"
          >
            {type === 'adjustment' ? 'Quantidade contada' : 'Quantidade'}
            <output
              htmlFor="demo-quantity"
              className="condensed text-4xl font-semibold tabular-nums"
            >
              {quantity}
            </output>
          </label>
          <input
            id="demo-quantity"
            type="range"
            min={1}
            max={40}
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
            className="h-11 w-full accent-structure"
          />
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button disabled={refused || full} onClick={() => after !== null && setStock(after)}>
            Registrar {kind.label.toLowerCase()}
          </Button>
          <p className={refused || full ? 'text-danger' : 'text-ink/75'}>
            {refused && 'A saída é maior que o saldo.'}
            {full && `Neste exemplo cabem ${ROW * ROWS} caixas.`}
            {!refused && !full && `O saldo vai de ${stock} para ${after}.`}
          </p>
        </div>
        <p className="text-sm text-ink/70">Exemplo nesta página: nada é salvo.</p>
      </div>
    </div>
  )
}
