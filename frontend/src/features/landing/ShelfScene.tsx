import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'

import { SmokeVeil } from '../../components/Smoke'
import { Board } from '../../components/Bin'
import { StockLabel } from '../../components/StockRuler'
import { configureAir } from '../../lib/air'
import { gsap, SplitText, useGSAP } from '../../lib/gsap'
import type { BoardRect, createHero, HeroItem, HeroState, Slot } from '../../three/hero'
import { ProductArt } from './ProductArt'

interface Item extends HeroItem {
  label: string
  current: number
  minimum: number
}

const ITEMS: Item[] = [
  {
    name: 'gloves',
    label: 'Luva nitrílica G',
    current: 0,
    minimum: 10,
    wide: { x: 0.11, y: 0.3, size: 0.25, depth: 0.3 },
    tall: { x: 0.14, y: 0.18, size: 0.3, depth: 0.3 },
  },
  {
    name: 'tape',
    label: 'Fita isolante 20 m',
    current: 6,
    minimum: 20,
    wide: { x: 0.88, y: 0.27, size: 0.24, depth: 0.6 },
    tall: { x: 0.84, y: 0.17, size: 0.28, depth: 0.6 },
  },
  {
    name: 'plug',
    label: 'Bucha de nylon 8 mm',
    current: 140,
    minimum: 200,
    wide: { x: 0.31, y: 0.16, size: 0.1, depth: -3 },
    tall: { x: 0.48, y: 0.14, size: 0.14, depth: -3 },
  },
  {
    name: 'cable',
    label: 'Cabo flexível 2,5 mm², 100 m',
    current: 6,
    minimum: 5,
    wide: { x: 0.03, y: 0.84, size: 0.46, depth: 1.2 },
    tall: { x: -0.08, y: 0.94, size: 0.5, depth: 1.2 },
  },
  {
    name: 'socket',
    label: 'Tomada 2P+T 10 A',
    current: 38,
    minimum: 30,
    wide: { x: 0.68, y: 0.13, size: 0.11, depth: -3 },
    tall: { x: 0.95, y: 0.3, size: 0.14, depth: -3 },
  },
  {
    name: 'hinge',
    label: 'Dobradiça 3 polegadas',
    current: 28,
    minimum: 20,
    wide: { x: 0.97, y: 0.63, size: 0.16, depth: -1.2 },
    tall: { x: 0.92, y: 0.72, size: 0.2, depth: -1.2 },
  },
  {
    name: 'bolt',
    label: 'Parafuso sextavado M8',
    current: 240,
    minimum: 100,
    wide: { x: 0.79, y: 0.82, size: 0.28, depth: 0.8 },
    tall: { x: 0.86, y: 0.95, size: 0.32, depth: 0.8 },
  },
  {
    name: 'glasses',
    label: 'Óculos de proteção',
    current: 20,
    minimum: 8,
    wide: { x: 0.27, y: 0.84, size: 0.2, depth: 0 },
    tall: { x: 0.36, y: 0.88, size: 0.26, depth: 0 },
  },
]

/** Cena presa à rolagem: só com movimento liberado e altura para a prateleira toda. */
const SCENE = '(prefers-reduced-motion: no-preference) and (height >= 35rem)'

const watchScene = (changed: () => void) => {
  const query = matchMedia(SCENE)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}

type Hero = ReturnType<typeof createHero>

/**
 * Abertura da landing: produtos em 3D, com peso e colisão, soltos em volta do título. Dá para
 * empurrar, agarrar e arremessar; com a rolagem, cada um vai para o seu vão. A prateleira é o
 * HTML de verdade, com desenhos: é ela que aparece sem WebGL, sem movimento ou em tela baixa.
 */
export function ShelfScene({ children }: { children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const hero = useRef<Hero>(null)
  const [broken, setBroken] = useState(false)
  const [paused, setPaused] = useState(false)
  const allowed = useSyncExternalStore(watchScene, () => matchMedia(SCENE).matches)
  const live = allowed && !broken

  useEffect(() => {
    hero.current?.pause(paused)
    configureAir({ paused })
  }, [paused])
  // Na landing a fumaça não assenta; ao sair dela, volta ao ritmo calmo do sistema.
  useEffect(() => {
    configureAir({ calm: false })
    return () => configureAir({ calm: true, paused: false })
  }, [])

  useGSAP(
    () => {
      const viewEl = view.current!
      const canvasEl = canvas.current
      if (!live || !canvasEl) return
      const state: HeroState = { docked: ITEMS.map(() => 0), fall: 0, boards: 0 }

      const heading = title.current!.querySelector('h1')!
      const words = SplitText.create(heading, { type: 'words' }).words
      gsap.from(words, {
        yPercent: 70,
        rotation: (index: number) => (index % 2 ? 5 : -5),
        opacity: 0,
        duration: 1.1,
        ease: 'back.out(1.5)',
        stagger: 0.07,
      })
      gsap.from('[data-intro]', {
        y: 28,
        opacity: 0,
        duration: 0.8,
        ease: 'power3.out',
        stagger: 0.1,
        delay: 0.45,
      })

      const script = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        // Segue até a rolagem suavizada assentar, não só enquanto o dedo move.
        onUpdate: () => hero.current?.wake(),
        scrollTrigger: {
          trigger: track.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.35,
          onUpdate: (self) => hero.current?.scrolled(self.getVelocity() / innerHeight / 60),
        },
      })
      script
        .to(
          title.current,
          { yPercent: -28, scale: 0.9, autoAlpha: 0, duration: 0.2, ease: 'power1.in' },
          0.02,
        )
        .to(state, { fall: 1, duration: 0.25, ease: 'none' }, 0.02)
        .to(state, { boards: 1, duration: 0.4, ease: 'power3.out' }, 0.2)
      ITEMS.forEach((_, index) => {
        script.to(state.docked, { [index]: 1, duration: 0.42 }, 0.06 + index * 0.045)
      })
      script
        .from('[data-heading]', { y: 50, autoAlpha: 0, duration: 0.2, ease: 'power3.out' }, 0.34)
        .from(
          '[data-tag]',
          { y: 26, autoAlpha: 0, duration: 0.16, stagger: 0.035, ease: 'back.out(1.8)' },
          0.42,
        )
        .to({}, { duration: 0.1 }, 0.95)

      const measure = () => {
        const box = viewEl.getBoundingClientRect()
        const slots: Slot[] = [...viewEl.querySelectorAll('[data-slot]')].map((element) => {
          const rect = element.getBoundingClientRect()
          return {
            x: rect.left - box.left + rect.width / 2,
            bottom: rect.bottom - box.top,
            width: rect.width,
            height: rect.height,
          }
        })
        // Uma tábua por fileira: as dos vãos lado a lado viram uma só.
        const rows = new Map<number, BoardRect>()
        for (const element of viewEl.querySelectorAll('[data-board]')) {
          const rect = element.getBoundingClientRect()
          const top = Math.round(rect.top - box.top)
          const row = rows.get(top)
          const left = rect.left - box.left - 14
          const right = rect.right - box.left + 14
          if (row) {
            row.left = Math.min(row.left, left)
            row.right = Math.max(row.right, right)
          } else rows.set(top, { left, right, top, height: rect.height })
        }
        hero.current?.place(slots, [...rows.values()])
      }

      const listeners = new AbortController()
      const { signal } = listeners
      const sizes = new ResizeObserver(measure)
      void import('../../three/hero')
        .then(({ createHero }) => {
          if (signal.aborted) return
          hero.current = createHero(canvasEl, ITEMS, state)
          sizes.observe(viewEl)
          measure()
          hero.current.start()
          // A fonte muda a altura das etiquetas, e com ela o lugar de cada vão.
          void document.fonts.ready.then(measure)
        })
        .catch(() => signal.aborted || setBroken(true))

      viewEl.addEventListener(
        'pointerdown',
        (event) => {
          if (event.button !== 0 || (event.target as Element).closest('a, button')) return
          if (!hero.current?.press(event)) return
          // Arrastar um produto não seleciona o texto da página.
          if (event.pointerType === 'mouse') event.preventDefault()
          viewEl.style.cursor = 'grabbing'
        },
        { signal },
      )
      addEventListener(
        'pointermove',
        (event) => {
          if (!hero.current || (event.pointerType !== 'mouse' && !event.isPrimary)) return
          const over = hero.current.move(event)
          if (viewEl.style.cursor !== 'grabbing') viewEl.style.cursor = over ? 'grab' : ''
        },
        { signal, passive: true },
      )
      const drop = () => {
        hero.current?.release()
        viewEl.style.cursor = ''
      }
      addEventListener('pointerup', drop, { signal })
      addEventListener('pointercancel', drop, { signal })
      viewEl.addEventListener('pointerleave', () => hero.current?.leave(), { signal })
      canvasEl.addEventListener('webglcontextlost', () => setBroken(true), { signal })

      return () => {
        listeners.abort()
        sizes.disconnect()
        hero.current?.dispose()
        hero.current = null
        viewEl.style.cursor = ''
      }
    },
    { dependencies: [live], scope: view, revertOnUpdate: true },
  )

  return (
    <div ref={track} className={live ? 'h-[280svh]' : ''}>
      <div
        ref={view}
        className={live ? 'sticky top-0 h-svh touch-pan-y overflow-clip' : 'overflow-clip'}
      >
        {live && <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />}
        {live && <SmokeVeil className="absolute inset-0 size-full opacity-55" />}
        <div
          ref={title}
          className={`z-10 flex min-h-svh flex-col items-center justify-center px-4 pt-20 pb-10 text-center ${
            live ? 'absolute inset-0' : 'relative'
          }`}
        >
          {children}
          {live && (
            <button
              type="button"
              aria-pressed={paused}
              className="absolute bottom-4 left-4 inline-flex size-11 items-center justify-center rounded-control glass text-ink/85 active:scale-95 sm:bottom-6 sm:left-6"
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play aria-hidden size={18} /> : <Pause aria-hidden size={18} />}
              <span className="sr-only">Pausar movimento</span>
            </button>
          )}
        </div>
        <section
          aria-labelledby="prateleira"
          className={`relative mx-auto flex max-w-6xl flex-col justify-center px-4 pt-20 pb-4 sm:px-6 ${live ? 'h-full' : ''}`}
        >
          <div
            data-heading
            className="mb-2 flex flex-wrap items-end justify-between gap-x-8 gap-y-1 sm:mb-6"
          >
            <h2 id="prateleira" className="condensed text-3xl font-semibold sm:text-6xl">
              Cada produto no seu lugar.
            </h2>
            <p className="text-sm text-ink/70">Exemplo com os dados da demonstração.</p>
          </div>
          <ul className="grid grid-cols-2 gap-y-2 sm:grid-cols-4 sm:gap-y-7">
            {ITEMS.map((item) => (
              <li key={item.name} className="min-w-0">
                <div
                  data-slot
                  className="relative mx-auto size-[clamp(3rem,(100svh-26.5rem)/4,24vw)] sm:size-[min(13vw,19svh)]"
                >
                  {!live && <ProductArt name={item.name} className="size-full" />}
                </div>
                <div data-board className={live ? 'invisible' : ''}>
                  <Board />
                </div>
                <div data-tag>
                  <div className="flex items-baseline gap-x-2.5 px-1 pt-1.5 sm:pt-3">
                    <span className="condensed text-2xl leading-none font-semibold tabular-nums sm:text-4xl">
                      {item.current}
                    </span>
                    <span className="text-sm">
                      <StockLabel current={item.current} minimum={item.minimum} />
                    </span>
                  </div>
                  <p className="truncate px-1 text-xs text-ink/75 sm:text-sm">{item.label}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
