import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'

import { Button } from '../../components/Button'
import { ErrorNotice, Success } from '../../components/Feedback'
import { Field } from '../../components/Field'
import { formValues } from '../../lib/form'
import { api } from '../../lib/http'
import { ME } from './session'

interface Props {
  /** Como a pessoa conhece a senha que vai deixar de valer. */
  currentLabel?: string
}

export function ChangePasswordForm({ currentLabel = 'Senha atual' }: Props) {
  const form = useRef<HTMLFormElement>(null)
  const client = useQueryClient()
  const change = useMutation({
    mutationFn: (data: Record<string, string>) =>
      api<void>('/auth/change-password', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      form.current?.reset()
      // Quem estava na troca obrigatória passa a ver o sistema.
      return client.invalidateQueries({ queryKey: ME })
    },
  })

  return (
    <form
      ref={form}
      className="space-y-4"
      onSubmit={(event) => change.mutate(formValues(event))}
    >
      <Field
        label={currentLabel}
        name="current_password"
        type="password"
        maxLength={128}
        autoComplete="current-password"
      />
      <Field
        label="Nova senha"
        name="new_password"
        type="password"
        minLength={12}
        maxLength={128}
        autoComplete="new-password"
        hint="De 12 a 128 caracteres. Os outros aparelhos conectados serão desconectados."
      />
      <ErrorNotice error={change.error} />
      <Success message={change.isSuccess ? 'Senha alterada.' : ''} />
      <Button type="submit" disabled={change.isPending}>
        {change.isPending ? 'Trocando…' : 'Trocar senha'}
      </Button>
    </form>
  )
}
