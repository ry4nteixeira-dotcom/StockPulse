import { Link } from 'react-router'

import { Field } from '../../components/Field'
import { AuthForm } from './AuthForm'
import { useRegister, type Registration } from './session'

export function RegisterPage() {
  const register = useRegister()
  return (
    <AuthForm
      title="Cadastrar empresa"
      submitLabel="Criar conta"
      pendingLabel="Criando conta…"
      pending={register.isPending}
      error={register.error}
      onSubmit={(values) => register.mutate(values as Registration)}
      footer={
        <>
          Já tem conta?{' '}
          <Link className="font-medium text-structure underline" to="/entrar">
            Entrar
          </Link>
        </>
      }
    >
      <Field label="Nome da empresa" name="company_name" minLength={2} maxLength={100}
        autoComplete="organization" />
      <Field label="Seu nome" name="name" minLength={2} maxLength={100} autoComplete="name" />
      <Field label="E-mail" name="email" type="email" autoComplete="username" />
      <Field label="Senha" name="password" type="password" minLength={12} maxLength={128}
        autoComplete="new-password" hint="De 12 a 128 caracteres." />
    </AuthForm>
  )
}
