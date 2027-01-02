export interface Day {
  date: string
  entries: number
  exits: number
}

/** 1, 2 ou 5 vezes uma potência de dez, nunca menos que uma unidade. */
function roundStep(value: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 1)))
  return ([1, 2, 5].find((factor) => factor * power >= value) ?? 10) * power
}

/**
 * Cada lado ocupa só a altura da sua maior barra, mas a unidade é a mesma, para entradas
 * e saídas continuarem comparáveis.
 */
export function chartScale(days: Day[]) {
  const entries = Math.max(0, ...days.map((day) => day.entries))
  const exits = Math.max(0, ...days.map((day) => day.exits))
  const room = Math.max(entries, exits, 1) * 0.12
  const step = roundStep((entries + exits) / 5)
  const ticks: number[] = []
  for (let i = Math.floor(entries / step); i >= -Math.floor(exits / step); i--) ticks.push(i * step)
  return { up: Math.max(entries, room), down: Math.max(exits, room), ticks }
}

export const recentDays = (days: Day[], count: number) => days.slice(-count)
