import { Link } from 'react-router'

import { Button } from '../../components/Button'
import { Field } from '../../components/Field'
import { AuthForm } from './AuthForm'
import { usePublicConfig } from './publicConfig'
import { useLogin, type Login } from './session'

export function LoginPage() {
  const login = useLogin()
  const config = usePublicConfig().data
  const demo = config?.demo ?? []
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
          {config?.registration_enabled !== false && (
            <p>
              Ainda não tem conta?{' '}
              <Link className="font-medium text-structure underline" to="/cadastro">
                Cadastrar empresa
              </Link>
            </p>
          )}
          {demo.length > 0 && (
            <section aria-labelledby="demo" className="mt-8 border-t-2 border-ink/25 pt-4">
              <h2 id="demo" className="condensed text-2xl font-semibold">
                Experimentar sem cadastro
              </h2>
              <p className="mt-1 text-sm">Dados de exemplo, restaurados periodicamente.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {demo.map((account) => (
                  <Button
                    key={account.email}
                    variant="secondary"
                    disabled={login.isPending}
                    onClick={() =>
                      login.mutate({ email: account.email, password: account.password })
                    }
                  >
                    Entrar como {account.role === 'admin' ? 'administrador' : 'operador'}
                  </Button>
                ))}
              </div>
            </section>
          )}
        </>
      }
    >
      <Field label="E-mail" name="email" type="email" autoComplete="username" />
      <Field label="Senha" name="password" type="password" autoComplete="current-password" />
    </AuthForm>
  )
}
