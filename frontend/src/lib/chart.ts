export interface Day {
  date: string
  entries: number
  exits: number
}

/** Uma escala só para cima e para baixo, para as barras serem comparáveis. */
export const chartScale = (days: Day[]) =>
  Math.max(1, ...days.flatMap((day) => [day.entries, day.exits]))
