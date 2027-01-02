import { useEffect, useRef, useState } from 'react'

import { prefersReducedMotion } from '../lib/motion'
import { createSmoke } from '../three/smoke'

type Engine = ReturnType<typeof createSmoke>
let engine: Engine | null = null
const waiting = new Set<(engine: Engine | null) => void>()
const announce = (next: Engine | null) => {
  engine = next
  waiting.forEach((listener) => listener(next))
}

/** Fumaça atrás de toda a página. Parada com movimento reduzido; névoa em CSS sem WebGL 2. */
export function Smoke() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    let made: Engine
    try {
      made = createSmoke(element, prefersReducedMotion(), () => setMissing(true))
    } catch {
      setMissing(true)
      return
    }
    announce(made)
    const lost = () => setMissing(true)
    element.addEventListener('webglcontextlost', lost)
    return () => {
      element.removeEventListener('webglcontextlost', lost)
      announce(null)
      made.dispose()
    }
  }, [])

  if (missing) return <div aria-hidden className="haze pointer-events-none fixed inset-0 -z-10" />
  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="smoke pointer-events-none fixed inset-0 -z-10 h-lvh w-full"
    />
  )
}

/** A mesma fumaça, rala, passando na frente dos objetos. */
export function SmokeVeil({ className = '' }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let stop = () => {}
    const follow = (next: Engine | null) => {
      stop()
      stop = next && canvas.current ? next.mirror(canvas.current) : () => {}
    }
    follow(engine)
    waiting.add(follow)
    return () => {
      waiting.delete(follow)
      stop()
    }
  }, [])
  return <canvas ref={canvas} aria-hidden className={`smoke pointer-events-none ${className}`} />
}
