import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

/** `<dialog>` nativo: prende o foco, fecha com Esc e devolve o foco ao fechar. */
export function Dialog(props: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        props.onClose()
      }}
      className="m-auto w-full max-w-md rounded bg-sheet p-6 text-ink backdrop:bg-ink/60"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="condensed text-2xl font-semibold">
          {props.title}
        </h2>
        <button type="button" onClick={props.onClose} aria-label="Fechar" className="p-1">
          <X aria-hidden size={20} />
        </button>
      </div>
      <div className="mt-4">{props.children}</div>
    </dialog>
  )
}
