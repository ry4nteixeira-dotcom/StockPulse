import { Button } from '../../components/Button'
import { Page } from '../../components/Page'
import { ChangePasswordForm } from './ChangePasswordForm'
import { useLogout, type Me } from './session'

/** Única tela disponível para quem ainda usa a senha que outra pessoa criou. */
export function NewPasswordPage({ me }: { me: Me }) {
  const logout = useLogout()
  return (
    <Page
      title="Escolha a sua senha"
      actions={
        <Button variant="secondary" disabled={logout.isPending} onClick={() => logout.mutate()}>
          Sair
        </Button>
      }
    >
      <p className="max-w-md wrap-anywhere">
        {me.user.name}, a senha que você recebeu serve só para o primeiro acesso. Troque-a para
        continuar.
      </p>
      <div className="max-w-md">
        <ChangePasswordForm currentLabel="Senha recebida" />
      </div>
    </Page>
  )
}
