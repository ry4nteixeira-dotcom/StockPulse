import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

import { prefersReducedMotion } from '../lib/motion'

/** `<dialog>` nativo: prende o foco, fecha com Esc e devolve o foco ao fechar. */
interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
  /** Painel lateral: a lista continua visível ao lado. */
  side?: boolean
}

export function Dialog(props: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const leaving = useRef(false)

  // Fecha pelo caminho por onde entrou. Ao concluir uma operação quem fecha é a tela, na hora.
  function leave() {
    if (leaving.current) return
    leaving.current = true
    const dialog = ref.current
    if (!dialog || prefersReducedMotion()) return props.onClose()
    const timing = { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' } as const
    dialog.animate({ opacity: 0 }, { ...timing, pseudoElement: '::backdrop' })
    dialog.animate(
      props.side ? { transform: 'translateX(100%)' } : { opacity: 0, transform: 'scale(0.97)' },
      timing,
    ).onfinish = props.onClose
  }

  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    dialog?.showModal()
    // O React não repassa `autofocus` ao <dialog>; o campo é marcado com data-autofocus.
    // No toque não: o teclado abriria sozinho, por cima do conteúdo.
    if (!matchMedia('(pointer: coarse)').matches) {
      dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    return () => {
      dialog?.close()
      // O elemento já saiu da página quando o navegador tentaria devolver o foco sozinho.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        leave()
      }}
      className={`w-full max-w-md sheet p-6 text-ink backdrop:bg-[rgb(3_7_18/0.55)] backdrop:backdrop-blur-[3px] ${
        props.side ? 'side my-0 mr-0 ml-auto h-dvh max-h-none overscroll-contain sm:rounded-l-surface' : 'm-auto rounded-surface'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="condensed min-w-0 text-2xl font-semibold wrap-anywhere">
          {props.title}
        </h2>
        <button type="button" onClick={leave} aria-label="Fechar" className="grid size-11 shrink-0 place-items-center rounded-control hover:bg-ink/10">
          <X aria-hidden size={20} />
        </button>
      </div>
      <div className="mt-4">{props.children}</div>
    </dialog>
  )
}
