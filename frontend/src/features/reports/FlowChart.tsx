import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'

import { Counter } from '../../components/Counter'
import { useCrates } from '../../components/useCrates'
import { chartCrates } from '../../lib/crates'
import { chartScale, recentDays, type Day } from '../../lib/chart'
import { formatDay } from '../../lib/date'
import { formatNumber } from '../../lib/number'

const RANGES = [7, 14, 30]

const describe = (day: Day) =>
  `${formatDay(day.date)}: entraram ${day.entries}, saíram ${day.exits}`

/** Espaço em volta do gráfico para a profundidade das caixas. */
const PAD = { left: 0, right: 24, top: 40, bottom: 12 }

/** Entradas empilhadas para cima e saídas para baixo, na mesma unidade, uma coluna por dia. */
export function FlowChart({ days: all }: { days: Day[] }) {
  const [range, setRange] = useState(30)
  const [active, setActive] = useState<string | null>(null)
  const days = recentDays(all, range)
  const scale = chartScale(days)
  const height = scale.up + scale.down
  const index = days.findIndex((day) => day.date === active)
  // Sem dia escolhido, o leitor de tela e as setas partem do mais recente.
  const focus = index < 0 ? days.length - 1 : index
  const day = days[index]
  const total = days.reduce(
    (sum, item) => ({ entries: sum.entries + item.entries, exits: sum.exits + item.exits }),
    { entries: 0, exits: 0 },
  )
  const moved = total.entries + total.exits > 0
  const plot = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const { crates, flat } = useCrates(
    canvas,
    plot,
    { enter: 'grow', depth: 26, pad: PAD },
    (box) => ({
      crates: chartCrates(days, scale, box.width, box.height),
      floors: [{ left: 0, right: box.width, y: (box.height * scale.down) / height }],
      marks: [],
    }),
    // A lista vem do cache: muda de identidade só quando os dados mudam.
    `${range} ${JSON.stringify(all)}`,
  )
  useEffect(() => crates.current?.highlight(index), [crates, index])
  const center = (position: number) => (100 * (position + 0.5)) / days.length

  function follow(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const position = Math.floor((days.length * (event.clientX - box.left)) / box.width)
    setActive(days[Math.min(days.length - 1, Math.max(0, position))]?.date ?? null)
    crates.current?.point(event.clientX - box.left, event.clientY - box.top)
  }

  function leave() {
    setActive(null)
    crates.current?.point(null)
  }

  function step(event: KeyboardEvent) {
    const target = {
      ArrowLeft: focus - 1,
      ArrowDown: focus - 1,
      ArrowRight: focus + 1,
      ArrowUp: focus + 1,
      Home: 0,
      End: days.length - 1,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    const next = Math.min(days.length - 1, Math.max(0, target))
    setActive(days[next]?.date ?? null)
    const width = plot.current?.clientWidth ?? 0
    crates.current?.point((width * (next + 0.42)) / days.length, 120)
  }

  return (
    <figure className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <figcaption className="flex gap-8">
          <Total label="Entradas" value={total.entries} color="bg-flow-in" />
          <Total label="Saídas" value={total.exits} color="bg-flow-out" />
        </figcaption>
        {all.length > RANGES[0]! && (
          <fieldset className="relative grid grid-cols-3 well rounded-[12px] p-1">
            <legend className="sr-only">Período do gráfico</legend>
            <span
              aria-hidden
              className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-control bg-ink/15 transition-transform duration-250 ease-out motion-reduce:transition-none"
              style={{ transform: `translateX(${RANGES.indexOf(range) * 100}%)` }}
            />
            {RANGES.map((option) => (
              <label
                key={option}
                className="relative grid min-h-11 cursor-pointer place-items-center rounded-control px-4 text-sm font-medium whitespace-nowrap has-focus-visible:outline-2 has-focus-visible:outline-structure"
              >
                <input
                  type="radio"
                  name="flow-range"
                  className="sr-only"
                  checked={range === option}
                  onChange={() => {
                    setRange(option)
                    setActive(null)
                  }}
                />
                {option} dias
              </label>
            ))}
          </fieldset>
        )}
      </div>

      {moved ? (
        <div className="mt-18 mr-4 flex gap-3">
          {/* Marcas do eixo, na mesma altura das linhas do gráfico. */}
          <div
            aria-hidden
            className="relative w-8 text-right text-xs tabular-nums text-ink/70 sm:w-10"
          >
            {scale.ticks.map((tick) => (
              <span
                key={tick}
                className="absolute right-0 -translate-y-1/2"
                style={{ top: `${(100 * (scale.up - tick)) / height}%` }}
              >
                {formatNumber(Math.abs(tick))}
              </span>
            ))}
          </div>
          <div
            ref={plot}
            role="slider"
            tabIndex={0}
            aria-label="Dia do gráfico"
            aria-valuemin={1}
            aria-valuemax={days.length}
            aria-valuenow={focus + 1}
            aria-valuetext={days[focus] && describe(days[focus])}
            className="relative h-72 min-w-0 flex-1 cursor-crosshair touch-pan-y rounded-sm sm:h-80"
            onPointerMove={follow}
            onPointerDown={follow}
            onPointerLeave={(event) => event.pointerType === 'mouse' && leave()}
            onKeyDown={step}
            onBlur={leave}
          >
            {scale.ticks.map((tick) => (
              <div
                key={tick}
                aria-hidden
                className={`absolute inset-x-0 border-t ${tick === 0 ? (flat ? 'z-10 border-ink/60' : 'border-transparent') : 'border-ink/10'}`}
                style={{ top: `${(100 * (scale.up - tick)) / height}%` }}
              />
            ))}
            {day && (
              <div
                aria-hidden
                className="absolute inset-y-0 rounded-sm bg-ink/8"
                style={{ left: `${(100 * index) / days.length}%`, width: `${100 / days.length}%` }}
              />
            )}
            {!flat && (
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
            )}
            {flat && (
              <div aria-hidden className="absolute inset-0 flex">
                {days.map((item, order) => (
                  <div
                    key={item.date}
                    className={`flex min-w-0 flex-1 flex-col transition-opacity duration-150 ${
                      day && day !== item ? 'opacity-45' : ''
                    }`}
                  >
                    <Half
                      value={item.entries}
                      max={scale.up}
                      color="var(--color-flow-in)"
                      order={order}
                    />
                    <Half
                      value={item.exits}
                      max={scale.down}
                      color="var(--color-flow-out)"
                      order={order}
                      down
                    />
                  </div>
                ))}
              </div>
            )}
            {day && (
              <div
                aria-hidden
                className="pointer-events-none absolute bottom-[calc(100%+1.6rem)] z-20 flex items-center gap-3 rounded-control border border-ink/20 bg-floor px-4 py-1.5 text-sm whitespace-nowrap shadow-xl"
                style={{
                  left: `${center(index)}%`,
                  transform: `translateX(-${center(index)}%)`,
                }}
              >
                <p className="text-ink/75">{formatDay(day.date)}</p>
                <Reading value={day.entries} label="entraram" color="bg-flow-in" />
                <Reading value={day.exits} label="saíram" color="bg-flow-out" />
              </div>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-6 py-10 text-ink/75">
          Nenhuma entrada ou saída{' '}
          {all.length > 1 ? `nos últimos ${days.length} dias` : 'no período'}.
        </p>
      )}

      {moved && (
        <div
          aria-hidden
          className="relative mt-3 mr-4 ml-11 h-5 text-xs tabular-nums text-ink/70 sm:ml-13"
        >
          {days.map(
            (item, position) =>
              // De uma em uma semana, contando do dia mais recente; em 7 dias, todos.
              (days.length - 1 - position) % (range === 7 ? 1 : 7) === 0 && (
                <span
                  key={item.date}
                  className="absolute -translate-x-1/2"
                  style={{ left: `${center(position)}%` }}
                >
                  {formatDay(item.date)}
                </span>
              ),
          )}
        </div>
      )}

      {/* Os mesmos números para teclado e leitor de tela. */}
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-structure">
          Ver em tabela
        </summary>
        <table className="w-full text-right tabular-nums">
          <thead>
            <tr className="border-b border-ink/25 text-sm">
              <th className="py-1 text-left font-medium">Dia</th>
              <th className="py-1 font-medium">Entradas</th>
              <th className="py-1 font-medium">Saídas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/15">
            {days
              .filter((item) => item.entries || item.exits)
              .map((item) => (
                <tr key={item.date}>
                  <td className="py-1 text-left">{formatDay(item.date)}</td>
                  <td className="py-1">{item.entries}</td>
                  <td className="py-1">{item.exits}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}

function Total({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <p className="flex items-center gap-2 text-sm text-ink/80">
        <span aria-hidden className={`size-3 ${color}`} /> {label}
      </p>
      <p className="condensed text-4xl font-semibold tabular-nums">
        <Counter value={value} />
      </p>
    </div>
  )
}

function Reading({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <p className="flex items-center gap-1.5">
      <span className={`h-3 w-0.5 ${color}`} />
      <strong className="tabular-nums">{formatNumber(value)}</strong>
      <span className="text-ink/75">{label}</span>
    </p>
  )
}

interface HalfProps {
  value: number
  max: number
  color: string
  order: number
  down?: boolean
}

/** A caixa tem a altura toda e é empurrada para trás da linha do zero: só `transform` se move. */
function Half({ value, max, color, order, down = false }: HalfProps) {
  const hidden = 100 - (100 * value) / max
  return (
    <div
      className="relative"
      style={{
        flexGrow: max,
        flexBasis: 0,
        clipPath: down ? 'inset(0 -12px 0 0)' : 'inset(-12px -12px 0 0)',
      }}
    >
      {value > 0 && (
        <div className="absolute inset-y-0 right-[30%] left-[12%]">
          <div
            className={`crate flow ${down ? 'from-above' : ''}`}
            style={
              {
                '--front': color,
                '--order': order,
                // Uma unidade já aparece: nunca menos que 3 px.
                '--y': `calc(${down ? -1 : 1} * min(${hidden}%, 100% - 3px))`,
              } as CSSProperties
            }
          />
        </div>
      )}
    </div>
  )
}
