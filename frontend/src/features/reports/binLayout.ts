import { stackCrates } from '../../lib/crates'
import type { CrateLayout } from '../../three/crates'

/** Lê os vãos desenhados pelo HTML e devolve as caixas, o tampo e a linha do mínimo de cada um. */
export function binLayout(area: HTMLElement, box: DOMRect): CrateLayout {
  const layout: CrateLayout = { crates: [], floors: [], marks: [] }
  area.querySelectorAll<HTMLElement>('[data-bin]').forEach((bin, column) => {
    const rect = bin.getBoundingClientRect()
    const left = rect.left - box.left
    const bottom = box.bottom - rect.bottom
    const { bin: kind, level, mark } = bin.dataset
    const size = rect.height > 150 ? 32 : 24
    const height = (rect.height * Number(level)) / 100
    const half = rect.width / 2
    if (kind !== 'out') {
      for (const side of [0, 1]) {
        layout.crates.push(
          ...stackCrates(
            `${column} ${side}`,
            { left: left + side * half + 1, width: half - 2, bottom },
            height,
            size,
            kind === 'low' ? 'low' : 'ok',
            column,
          ),
        )
      }
    }
    layout.floors.push({ left: left - 8, right: left + rect.width + 2, y: bottom })
    if (mark)
      layout.marks.push({
        left: left - 6,
        right: left + rect.width + 12,
        y: bottom + (rect.height * Number(mark)) / 100,
      })
  })
  return layout
}
