import { useRef, useState, type PointerEvent } from 'react'

import { StockLabel, StockRuler } from '../../components/StockRuler'
import { gsap, useGSAP } from '../../lib/gsap'
import { prefersReducedMotion } from '../../lib/motion'

// Produtos que a demonstração cria (backend/app/maintenance.py), do mais crítico ao menos.
const CARDS = [
  { name: 'Luva nitrílica G', current: 0, minimum: 10 },
  { name: 'Fita isolante 20 m', current: 6, minimum: 20 },
  { name: 'Bucha de nylon 8 mm', current: 140, minimum: 200 },
]
/** Tinta de cada cartão: quanto mais atrás, mais escuro. Fechada, para o de trás não vazar. */
const TONE = [
  '[--tint:rgb(27_45_90)]',
  '[--tint:rgb(20_34_69)]',
  '[--tint:rgb(14_23_48)]',
]
/** Arrasto, em pixels já com o impulso do gesto, que manda o cartão para trás. */
const AWAY = 130

// `yPercent` explícito: -132 px é metade da altura do cartão, e o GSAP leria isso como -50%.
const pose = (depth: number) => ({ x: 0, yPercent: 0, y: depth * -66, scale: 1 - depth * 0.07, rotation: 0 })

/** Pilha de cartões de reposição: arraste o da frente e o próximo assume. Ilustração, não dados ao vivo. */
export function RestockStack() {
  const [order, setOrder] = useState([0, 1, 2])
  const stack = useRef<HTMLDivElement>(null)
  const drag = useRef<{
    startX: number
    startY: number
    x: number
    y: number
    speed: number
    stamp: number
    last: number
  } | null>(null)

  const { contextSafe } = useGSAP(
    () => {
      order.forEach((card, depth) => {
        gsap.to(`[data-card="${card}"]`, {
          ...pose(depth),
          duration: prefersReducedMotion() ? 0 : 0.75,
          ease: depth === 2 ? 'power3.out' : 'back.out(1.7)',
          overwrite: true,
        })
      })
    },
    { dependencies: [order], scope: stack },
  )

  /** O cartão da frente sai pelo lado do gesto e reaparece no fundo da pilha. */
  const next = contextSafe((side = 1, lift = 0) => {
    const front = stack.current!.querySelector(`[data-card="${order[0]}"]`)!
    gsap.to(front, {
      x: side * front.clientWidth * 0.95,
      y: lift,
      rotation: side * 16,
      duration: prefersReducedMotion() ? 0 : 0.26,
      ease: 'power2.out',
      overwrite: true,
      onComplete: () => setOrder(([first, ...rest]) => [...rest, first!]),
    })
  })

  const press = contextSafe((event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    const card = event.currentTarget
    // Pega o cartão de onde ele está, mesmo no meio de um movimento.
    gsap.killTweensOf(card)
    const x = Number(gsap.getProperty(card, 'x'))
    const y = Number(gsap.getProperty(card, 'y'))
    card.setPointerCapture(event.pointerId)
    drag.current = {
      startX: event.clientX - x,
      startY: event.clientY - y,
      x,
      y,
      speed: 0,
      stamp: event.timeStamp,
      last: event.clientX,
    }
  })

  const move = contextSafe((event: PointerEvent<HTMLDivElement>) => {
    const held = drag.current
    if (!held) return
    const elapsed = Math.max(1, event.timeStamp - held.stamp)
    held.speed = held.speed * 0.5 + ((event.clientX - held.last) / elapsed) * 0.5
    held.stamp = event.timeStamp
    held.last = event.clientX
    held.x = event.clientX - held.startX
    held.y = (event.clientY - held.startY) * 0.5
    gsap.set(event.currentTarget, { x: held.x, y: held.y, rotation: held.x * 0.045 })
    // Os de trás já avançam conforme o da frente sai.
    const given = Math.min(1, Math.abs(held.x) / (AWAY * 1.6))
    order.slice(1).forEach((card, index) => {
      const from = pose(index + 1)
      const to = pose(index + 1 - given)
      gsap.set(`[data-card="${card}"]`, { y: to.y, scale: to.scale, x: from.x })
    })
  })

  const release = contextSafe((event: PointerEvent<HTMLDivElement>) => {
    const held = drag.current
    if (!held) return
    drag.current = null
    const reached = held.x + held.speed * 180
    if (event.type === 'pointerup' && Math.abs(reached) > AWAY) next(Math.sign(reached), held.y)
    else {
      order.forEach((card, depth) => {
        gsap.to(`[data-card="${card}"]`, {
          ...pose(depth),
          duration: 0.9,
          ease: 'elastic.out(1, 0.55)',
          overwrite: true,
        })
      })
    }
  })

  return (
    <figure className="mx-auto w-full max-w-md">
      <div ref={stack} className="relative mt-36 grid">
        {CARDS.map((card, index) => {
          const depth = order.indexOf(index)
          const front = depth === 0
          const { y, scale } = pose(CARDS.indexOf(card))
          return (
            <div
              key={card.name}
              data-card={index}
              className={`space-y-7 panel p-7 [grid-area:1/1] sm:p-9 ${TONE[depth]} ${
                front
                  ? 'cursor-grab touch-pan-y select-none active:cursor-grabbing'
                  : 'pointer-events-none'
              }`}
              // Pose inicial; daqui em diante quem move é o GSAP.
              style={{
                zIndex: 3 - depth,
                transformOrigin: 'top center',
                transform: `translate(0px, ${y}px) scale(${scale})`,
              }}
              onPointerDown={front ? press : undefined}
              onPointerMove={front ? move : undefined}
              onPointerUp={front ? release : undefined}
              onPointerCancel={front ? release : undefined}
            >
              <div className="flex justify-between gap-3">
                <p className="text-lg font-semibold">{card.name}</p>
                <StockLabel current={card.current} minimum={card.minimum} />
              </div>
              <p className="text-ink/75">
                <span className="condensed mr-3 text-8xl leading-none font-semibold text-ink tabular-nums">
                  {card.current}
                </span>
                mínimo {card.minimum}
              </p>
              <StockRuler current={card.current} minimum={card.minimum} />
            </div>
          )
        })}
      </div>
      <div className="mt-5 flex items-center justify-between gap-4">
        <figcaption className="text-sm text-ink/70">
          Exemplo com os dados da demonstração.
        </figcaption>
        <button
          type="button"
          className="min-h-11 shrink-0 rounded-control border border-ink/30 px-5 font-semibold transition-transform duration-150 ease-out active:scale-[0.97]"
          onClick={() => next()}
        >
          Próximo
        </button>
      </div>
    </figure>
  )
}
