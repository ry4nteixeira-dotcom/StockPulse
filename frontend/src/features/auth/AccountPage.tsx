import { ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router'

import { Page } from '../../components/Page'
import { ChangePasswordForm } from './ChangePasswordForm'
import type { Me } from './session'

export function AccountPage({ me }: { me: Me }) {
  return (
    <Page title="Minha conta">
      <p className="wrap-anywhere">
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
      <section className="panel max-w-md space-y-4 p-5">
        <h2 className="condensed text-2xl font-semibold">Trocar a senha</h2>
        <ChangePasswordForm />
      </section>
    </Page>
  )
}
