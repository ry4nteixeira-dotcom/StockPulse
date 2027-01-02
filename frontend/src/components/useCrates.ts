import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'

import { prefersReducedMotion } from '../lib/motion'
import type { CrateLayout, Crates, createCrates } from '../three/crates'

type Options = Parameters<typeof createCrates>[1]

/**
 * Liga uma tela de caixas em 3D a uma área medida no HTML. `flat` diz que não há 3D (sem WebGL
 * ou com movimento reduzido) e que as caixas em CSS devem aparecer no lugar.
 */
export function useCrates(
  canvas: RefObject<HTMLCanvasElement | null>,
  area: RefObject<HTMLElement | null>,
  options: Options,
  /** Chamada a cada mudança dos dados ou do tamanho. */
  layout: (box: DOMRect) => CrateLayout,
  /** O que muda o desenho. */
  data: unknown,
) {
  const crates = useRef<Crates>(null)
  const [flat, setFlat] = useState(() => typeof window === 'undefined' || prefersReducedMotion())

  const refresh = useEffectEvent(() => {
    const element = area.current
    if (!element?.offsetWidth) return
    // Tamanho sem as transformações: a área pode estar no meio de uma animação.
    const { x, y } = element.getBoundingClientRect()
    crates.current?.update(layout(new DOMRect(x, y, element.offsetWidth, element.offsetHeight)))
  })
  const create = useEffectEvent((make: typeof createCrates, element: HTMLCanvasElement) =>
    make(element, options),
  )

  useEffect(() => {
    const element = canvas.current
    const measured = area.current
    if (flat || !element || !measured) return
    let over = false
    const sizes = new ResizeObserver(() => refresh())
    const lost = () => setFlat(true)
    element.addEventListener('webglcontextlost', lost)
    import('../three/crates')
      .then((module) => {
        if (over) return
        crates.current = create(module.createCrates, element)
        crates.current.start()
        sizes.observe(measured)
      })
      .catch(() => over || setFlat(true))
    return () => {
      over = true
      element.removeEventListener('webglcontextlost', lost)
      sizes.disconnect()
      crates.current?.dispose()
      crates.current = null
    }
  }, [flat, canvas, area])

  useEffect(() => refresh(), [data])

  return { crates, flat }
}
