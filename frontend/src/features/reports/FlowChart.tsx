import { useState } from 'react'

import { chartScale, type Day } from '../../lib/chart'
import { formatDay } from '../../lib/date'

const describe = (day: Day) =>
  `${formatDay(day.date)}: entraram ${day.entries}, saíram ${day.exits}`

/** Entradas para cima e saídas para baixo, na mesma escala, um traço por dia. */
export function FlowChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<Day | null>(null)
  const scale = chartScale(days)
  const height = (value: number) => `${(100 * value) / scale}%`
  const total = days.reduce(
    (sum, day) => ({ entries: sum.entries + day.entries, exits: sum.exits + day.exits }),
    { entries: 0, exits: 0 },
  )

  return (
    <figure className="bg-sheet p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="flex gap-4">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 bg-flow-in" /> Entradas: {total.entries}
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 bg-flow-out" /> Saídas: {total.exits}
          </span>
        </span>
        <span className="tabular-nums text-ink/75">
          {active ? describe(active) : 'Passe sobre um dia para ver os números'}
        </span>
      </figcaption>

      <div aria-hidden className="mt-3 flex h-40 gap-0.5" onPointerLeave={() => setActive(null)}>
        {days.map((day) => (
          <div
            key={day.date}
            className={`flex h-full min-w-0 flex-1 flex-col ${
              active?.date === day.date ? 'bg-ink/10' : ''
            }`}
            onPointerEnter={() => setActive(day)}
            onPointerDown={() => setActive(day)}
          >
            <div className="flex flex-1 items-end border-b border-ink/40">
              <div className="w-full rounded-t-sm bg-flow-in" style={{ height: height(day.entries) }} />
            </div>
            <div className="flex flex-1 items-start">
              <div className="w-full rounded-b-sm bg-flow-out" style={{ height: height(day.exits) }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs tabular-nums text-ink/75">
        <span>{days[0] && formatDay(days[0].date)}</span>
        <span>maior barra: {scale}</span>
        <span>{days.length > 0 && formatDay(days[days.length - 1]!.date)}</span>
      </div>

      {/* Os mesmos números para teclado e leitor de tela. */}
      <details className="mt-2">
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
              .filter((day) => day.entries || day.exits)
              .map((day) => (
                <tr key={day.date}>
                  <td className="py-1 text-left">{formatDay(day.date)}</td>
                  <td className="py-1">{day.entries}</td>
                  <td className="py-1">{day.exits}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
