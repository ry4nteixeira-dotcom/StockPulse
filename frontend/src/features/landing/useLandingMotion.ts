import type { RefObject } from 'react'

import { gsap, ScrollTrigger, SplitText, useGSAP } from '../../lib/gsap'

/** Roteiro das seções abaixo da abertura. Sem ele (movimento reduzido), tudo já está no lugar. */
export function useLandingMotion(page: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add('(prefers-reduced-motion: no-preference)', () => {
        // Títulos: cada linha sobe de trás da anterior.
        for (const title of gsap.utils.toArray<HTMLElement>('[data-title]')) {
          SplitText.create(title, {
            type: 'lines',
            mask: 'lines',
            linesClass: 'line',
            autoSplit: true,
            onSplit: ({ lines }) =>
              gsap.from(lines, {
                yPercent: 115,
                rotation: 3,
                transformOrigin: 'left top',
                duration: 1,
                ease: 'power4.out',
                stagger: 0.1,
                scrollTrigger: { trigger: title, start: 'top 84%' },
              }),
          })
        }

        // O dia no balcão: as palavras acendem e assentam com a leitura.
        const { words } = SplitText.create('[data-statement]', { type: 'words', aria: 'none' })
        gsap.from(words, {
          opacity: 0.14,
          y: 26,
          rotation: (index: number) => [-5, 3, 6, -3][index % 4]!,
          stagger: 0.12,
          duration: 0.5,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '[data-statement]',
            start: 'top 82%',
            end: 'bottom 52%',
            scrub: 0.3,
          },
        })

        gsap.from('[data-demo] .panel', {
          y: 120,
          scale: 0.9,
          rotationX: 14,
          transformPerspective: 1400,
          transformOrigin: 'center bottom',
          ease: 'power2.out',
          scrollTrigger: { trigger: '[data-demo]', start: 'top 80%', end: 'top 12%', scrub: 0.35 },
        })

        // As duas metades do título chegam de lados opostos.
        for (const line of gsap.utils.toArray<HTMLElement>('[data-slide]')) {
          gsap.from(line, {
            xPercent: Number(line.dataset.slide) * 45,
            opacity: 0,
            ease: 'power2.out',
            scrollTrigger: { trigger: line, start: 'top 98%', end: 'top 45%', scrub: 0.3 },
          })
        }

        const sheets = gsap.timeline({
          scrollTrigger: { trigger: '[data-sheets]', start: 'top 95%', end: 'top 22%', scrub: 0.35 },
        })
        sheets.from('[data-sheet]', {
          rotationX: 48,
          rotation: -7,
          y: 220,
          scale: 0.86,
          transformPerspective: 1300,
          ease: 'power2.out',
          duration: 1,
        })
        for (const sheet of gsap.utils.toArray<HTMLElement>('[data-under]')) {
          const side = Number(sheet.dataset.under)
          sheets.from(
            sheet,
            { x: side * 260, y: 260, rotation: side * 22, ease: 'power2.out', duration: 1 },
            0,
          )
        }
        sheets.from(
          '[data-row]',
          { opacity: 0, x: -50, stagger: 0.16, duration: 0.3, ease: 'power3.out' },
          0.55,
        )

        gsap.from('[data-permissions] tbody tr', {
          y: 36,
          opacity: 0,
          duration: 0.7,
          ease: 'power3.out',
          stagger: 0.07,
          scrollTrigger: { trigger: '[data-permissions]', start: 'top 78%' },
        })
        gsap.from('[data-check]', {
          scale: 0.2,
          rotation: -60,
          duration: 0.8,
          ease: 'elastic.out(1, 0.5)',
          stagger: 0.06,
          delay: 0.25,
          scrollTrigger: { trigger: '[data-permissions]', start: 'top 78%' },
        })

        gsap.from('[data-close]', {
          scale: 0.86,
          ease: 'none',
          scrollTrigger: {
            trigger: '[data-close]',
            start: 'top bottom',
            end: 'top 35%',
            scrub: 0.3,
          },
        })

        // As seções mudam de altura quando os dados públicos chegam.
        // Espera assentar: uma pergunta abrindo muda a altura a cada quadro, e remedir tudo trava.
        let timer = 0
        const sizes = new ResizeObserver(() => {
          clearTimeout(timer)
          timer = window.setTimeout(() => ScrollTrigger.refresh(), 200)
        })
        sizes.observe(page.current!)
        return () => {
          clearTimeout(timer)
          sizes.disconnect()
        }
      })
    },
    { scope: page },
  )
}
