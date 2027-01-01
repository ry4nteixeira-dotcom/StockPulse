import { useState } from 'react'
import { Link } from 'react-router'

import { Field } from '../../components/Field'
import { AuthForm } from './AuthForm'
import { usePublicConfig } from './publicConfig'
import { useRegister, type Registration } from './session'
import { Turnstile } from './Turnstile'

export function RegisterPage() {
  const register = useRegister()
  const config = usePublicConfig().data
  const [token, setToken] = useState('')
  // Cada token vale um envio: depois de uma recusa, o widget é recriado.
  const [attempt, setAttempt] = useState(0)

  const submit = (values: Record<string, string>) =>
    register.mutate({ ...values, captcha_token: token || null } as Registration, {
      onError: () => {
        setToken('')
        setAttempt((current) => current + 1)
      },
    })

  return (
    <AuthForm
      title="Cadastrar empresa"
      submitLabel="Criar conta"
      pendingLabel="Criando conta…"
      pending={register.isPending}
      error={register.error}
      onSubmit={submit}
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
      {config?.turnstile_site_key && (
        <Turnstile key={attempt} siteKey={config.turnstile_site_key} onToken={setToken} />
      )}
    </AuthForm>
  )
}
