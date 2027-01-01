import { Link } from 'react-router'

import { Field } from '../../components/Field'
import { AuthForm } from './AuthForm'
import { usePublicConfig } from './publicConfig'
import { useRegister, type Registration } from './session'

export function RegisterPage() {
  const register = useRegister()
  const config = usePublicConfig().data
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
          {config?.registration_enabled === false && (
            <p role="alert" className="mb-2 text-danger">
              O cadastro está desativado no momento.
            </p>
          )}
          {config?.retention_days && (
            <p className="mb-2 border-l-4 border-structure pl-3">
              Este é um projeto de demonstração: empresas de teste são apagadas após{' '}
              {config.retention_days} dias. Não cadastre dados reais.
            </p>
          )}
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
