import type { Day } from './chart'

/** Caixa em pixels, a partir do canto inferior esquerdo da área de desenho. */
export interface Crate {
  id: string
  left: number
  width: number
  bottom: number
  height: number
  color: 'in' | 'out' | 'low' | 'ok'
  /** Posição na fileira, para as caixas chegarem uma depois da outra. */
  column: number
  /** Barra pendurada na linha do zero. */
  hangs?: boolean
}

/** Uma caixa por barra do gráfico; a altura é o valor, na mesma unidade para os dois lados. */
export function chartCrates(
  days: Day[],
  scale: { up: number; down: number },
  width: number,
  height: number,
): Crate[] {
  const unit = height / (scale.up + scale.down)
  const zero = scale.down * unit
  const column = width / days.length
  return days.flatMap((day, index) => {
    const place = { left: column * (index + 0.14), width: column * 0.56, column: index }
    const up = Math.max(3, day.entries * unit)
    const down = Math.max(3, day.exits * unit)
    const crates: Crate[] = []
    if (day.entries > 0) {
      crates.push({ id: `${day.date} in`, ...place, bottom: zero, height: up, color: 'in' })
    }
    if (day.exits > 0) {
      crates.push({
        id: `${day.date} out`,
        ...place,
        bottom: zero - down,
        height: down,
        color: 'out',
        hangs: true,
      })
    }
    return crates
  })
}

/** Divide a altura do saldo em caixas empilhadas; a de cima completa a medida exata. */
export function stackCrates(
  id: string,
  place: { left: number; width: number; bottom: number },
  height: number,
  size: number,
  color: Crate['color'] = 'ok',
  column = 0,
): Crate[] {
  if (height <= 0) return []
  // Uma sobra fina demais para parecer caixa engorda a de baixo.
  const count = Math.max(1, Math.ceil((height - size * 0.25) / size))
  return Array.from({ length: count }, (_, index) => ({
    id: `${id} ${index}`,
    ...place,
    bottom: place.bottom + index * size,
    height: index === count - 1 ? height - index * size : size,
    color,
    column,
  }))
}
