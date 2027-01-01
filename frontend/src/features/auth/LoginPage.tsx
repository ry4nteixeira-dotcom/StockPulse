import { Link } from 'react-router'

import { Field } from '../../components/Field'
import { AuthForm } from './AuthForm'
import { useLogin, type Login } from './session'

export function LoginPage() {
  const login = useLogin()
  return (
    <AuthForm
      title="Entrar"
      submitLabel="Entrar"
      pendingLabel="Entrando…"
      pending={login.isPending}
      error={login.error}
      onSubmit={(values) => login.mutate(values as Login)}
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link className="font-medium text-structure underline" to="/cadastro">
            Cadastrar empresa
          </Link>
        </>
      }
    >
      <Field label="E-mail" name="email" type="email" autoComplete="username" />
      <Field label="Senha" name="password" type="password" autoComplete="current-password" />
    </AuthForm>
  )
}
