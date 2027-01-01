import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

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

  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    dialog?.showModal()
    // O React não repassa `autofocus` ao <dialog>; o campo é marcado com data-autofocus.
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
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
        props.onClose()
      }}
      className={`w-full max-w-md border border-ink/15 bg-sheet p-6 text-ink backdrop:bg-black/65 backdrop:backdrop-blur-sm ${
        props.side ? 'my-0 mr-0 ml-auto h-dvh max-h-none' : 'm-auto rounded-2xl'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="condensed min-w-0 text-2xl font-semibold wrap-anywhere">
          {props.title}
        </h2>
        <button type="button" onClick={props.onClose} aria-label="Fechar" className="grid size-11 shrink-0 place-items-center">
          <X aria-hidden size={20} />
        </button>
      </div>
      <div className="mt-4">{props.children}</div>
    </dialog>
  )
}
