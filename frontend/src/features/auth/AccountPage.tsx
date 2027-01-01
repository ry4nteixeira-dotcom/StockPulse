import { Page } from '../../components/Page'
import { ChangePasswordForm } from './ChangePasswordForm'
import type { Me } from './session'

export function AccountPage({ me }: { me: Me }) {
  return (
    <Page title="Minha conta">
      <p className="wrap-anywhere">
        {me.user.name}, {me.user.email}
      </p>
      <section className="max-w-md space-y-4">
        <h2 className="condensed text-2xl font-semibold">Trocar a senha</h2>
        <ChangePasswordForm />
      </section>
    </Page>
  )
}
