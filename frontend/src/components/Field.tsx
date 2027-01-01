import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'

const CONTROL = 'mt-1 w-full rounded border border-ink/45 bg-sheet px-3 py-2'

interface Labelled {
  label: string
  hint?: string
}

function Wrapper(props: Labelled & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={props.id} className="block font-medium">
        {props.label}
      </label>
      {props.children}
      {props.hint && (
        <p id={`${props.id}-hint`} className="mt-1 text-sm text-ink/75">
          {props.hint}
        </p>
      )}
    </div>
  )
}

export function Field({ label, hint, ...input }: Labelled & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <Wrapper id={id} label={label} hint={hint}>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={CONTROL}
        required
        {...input}
      />
    </Wrapper>
  )
}

export function SelectField({
  label,
  hint,
  ...select
}: Labelled & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <Wrapper id={id} label={label} hint={hint}>
      <select
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={CONTROL}
        {...select}
      />
    </Wrapper>
  )
}
