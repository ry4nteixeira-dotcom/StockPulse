import { useMutation } from '@tanstack/react-query'
import { ShieldCheck, Users } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router'

import { Button } from '../../components/Button'
import { ErrorNotice, Success } from '../../components/Feedback'
import { Field } from '../../components/Field'
import { Page } from '../../components/Page'
import { formValues } from '../../lib/form'
import { api } from '../../lib/http'
import type { Me } from './session'

export function AccountPage({ me }: { me: Me }) {
  const form = useRef<HTMLFormElement>(null)
  const change = useMutation({
    mutationFn: (data: Record<string, string>) =>
      api<void>('/auth/change-password', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => form.current?.reset(),
  })

  return (
    <Page title="Minha conta">
      <p>
        {me.user.name}, {me.user.email}
      </p>
      {/* No celular, as telas de administração são abertas por aqui. */}
      {me.user.role === 'admin' && (
        <nav aria-label="Administração" className="panel divide-y divide-ink/10 px-4 md:hidden">
          <Link className="flex min-h-13 items-center gap-3 font-semibold" to="/usuarios">
            <Users aria-hidden size={20} /> Usuários
          </Link>
          <Link className="flex min-h-13 items-center gap-3 font-semibold" to="/auditoria">
            <ShieldCheck aria-hidden size={20} /> Auditoria
          </Link>
        </nav>
      )}
      <form
        ref={form}
        className="panel max-w-md space-y-4 p-5"
        onSubmit={(event) => change.mutate(formValues(event))}
      >
        <h2 className="condensed text-2xl font-semibold">Trocar a senha</h2>
        <Field
          label="Senha atual"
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
    </Page>
  )
}
