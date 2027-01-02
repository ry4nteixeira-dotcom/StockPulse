import { useLayoutEffect, useRef } from 'react'

import { prefersReducedMotion } from '../lib/motion'
import { formatNumber } from '../lib/number'
import { springStep, type Spring } from '../lib/spring'

/** Número que conta até o valor novo. Se ele mudar no caminho, segue de onde está. */
export function Counter({ value, from = 0 }: { value: number; from?: number }) {
  const element = useRef<HTMLSpanElement>(null)
  const spring = useRef<Spring>({ value: from, velocity: 0 })

  useLayoutEffect(() => {
    const target = element.current!
    const count = spring.current
    if (prefersReducedMotion()) {
      count.value = value
      target.textContent = formatNumber(value)
      return
    }
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      springStep(count, value, Math.max(0, now - last) / 1000, { response: 0.7, damping: 1 })
      last = now
      // Uma contagem longa não precisa dos centésimos finais da mola.
      const arrived = Math.abs(value - count.value) < 0.5
      target.textContent = formatNumber(arrived ? value : Math.round(count.value))
      if (arrived) {
        count.value = value
        count.velocity = 0
      } else frame = requestAnimationFrame(tick)
    }
    tick(last)
    return () => cancelAnimationFrame(frame)
  }, [value])

  // O leitor de tela recebe só o valor final.
  return (
    <>
      <span ref={element} aria-hidden>
        {formatNumber(value)}
      </span>
      <span className="sr-only">{formatNumber(value)}</span>
    </>
  )
}
