import { useEffect, useRef, useState } from 'react'

import { prefersReducedMotion } from '../../lib/motion'
import type { createPit } from '../../three/pit'
import { ProductArt } from './ProductArt'

/** Produtos que caem no fundo do bloco e podem ser arremessados. Sem 3D, ficam em cima dele. */
export function ProductPit() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [flat, setFlat] = useState(prefersReducedMotion)

  useEffect(() => {
    const element = canvas.current
    const block = element?.parentElement
    if (flat || !element || !block) return
    const listeners = new AbortController()
    const { signal } = listeners
    let pit: ReturnType<typeof createPit> | undefined
    let enter: IntersectionObserver | undefined

    // Só baixa e monta quando o fim da página se aproxima.
    const approach = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return
        approach.disconnect()
        import('../../three/pit')
          .then(({ createPit: create }) => {
            if (signal.aborted) return
            pit = create(element)
            pit.start()
            enter = new IntersectionObserver(([seen]) => seen!.isIntersecting && pit?.pour(), {
              threshold: 0.35,
            })
            enter.observe(element)
          })
          .catch(() => signal.aborted || setFlat(true))
      },
      { rootMargin: '800px' },
    )
    approach.observe(element)

    block.addEventListener(
      'pointerdown',
      (event) => {
        if (event.button !== 0 || (event.target as Element).closest('a, button')) return
        if (!pit?.press(event)) return
        if (event.pointerType === 'mouse') event.preventDefault()
        block.style.cursor = 'grabbing'
      },
      { signal },
    )
    addEventListener(
      'pointermove',
      (event) => {
        if (!pit) return
        const held = block.style.cursor === 'grabbing'
        if (!held && !block.contains(event.target as Node)) return
        const over = pit.move(event)
        if (!held) block.style.cursor = over ? 'grab' : ''
      },
      { signal, passive: true },
    )
    const drop = () => {
      pit?.release()
      block.style.cursor = ''
    }
    addEventListener('pointerup', drop, { signal })
    addEventListener('pointercancel', drop, { signal })
    element.addEventListener('webglcontextlost', () => setFlat(true), { signal })
    return () => {
      listeners.abort()
      approach.disconnect()
      enter?.disconnect()
      pit?.dispose()
    }
  }, [flat])

  if (flat) {
    return (
      <div
        aria-hidden
        className="mt-16 -mb-16 flex items-end justify-center gap-4 overflow-clip sm:-mb-24 sm:gap-10"
      >
        {(['tape', 'bolt', 'cable', 'gloves'] as const).map((name) => (
          <ProductArt key={name} name={name} className="size-20 shrink-0 sm:size-40" />
        ))}
      </div>
    )
  }
  return (
    <>
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full rounded-[inherit]" />
      <div aria-hidden className="h-64 sm:h-60" />
    </>
  )
}
