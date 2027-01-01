import { ArrowDown, ArrowLeftRight, ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { Button } from '../../components/Button'
import { ErrorNotice } from '../../components/Feedback'
import { StockLabel, StockRuler } from '../../components/StockRuler'
import { useTitle } from '../../lib/useTitle'
import { usePublicConfig } from '../auth/publicConfig'
import { useLogin } from '../auth/session'
import { RestockStack } from './RestockStack'

const PRIMARY = 'inline-flex min-h-11 items-center rounded-xl bg-action px-4 font-semibold text-white'
const SECONDARY =
  'inline-flex min-h-11 items-center rounded-xl border border-ink/25 bg-ink/5 px-4 font-semibold'

const KINDS = [
  { icon: ArrowUp, name: 'Entrada', text: 'Mercadoria que chegou. Soma ao saldo.' },
  { icon: ArrowDown, name: 'Saída', text: 'O que foi vendido ou usado. Nunca deixa o saldo negativo.' },
  {
    icon: ArrowLeftRight,
    name: 'Ajuste',
    text: 'A contagem física difere do sistema. Só o administrador faz.',
  },
]

const RULERS = [
  { name: 'Dobradiça 3 polegadas', current: 28, minimum: 20 },
  { name: 'Fita isolante 20 m', current: 6, minimum: 20 },
  { name: 'Luva nitrílica G', current: 0, minimum: 10 },
]

const SHEET = [
  { day: '31/12', reason: 'Pedido balcão', entry: '', exit: '12', balance: 6 },
  { day: '26/12', reason: 'Venda no balcão', entry: '', exit: '18', balance: 18 },
  { day: '12/12', reason: 'Compra semanal', entry: '36', exit: '', balance: 36 },
]

function Block({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="grid items-center gap-8 py-12 md:grid-cols-[2fr_3fr]">
      <div>
        <h2 className="condensed text-4xl font-semibold">{title}</h2>
        <p className="mt-3 max-w-md text-ink/75">{text}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

export function LandingPage() {
  useTitle('Controle de estoque')
  const config = usePublicConfig().data
  const demo = config?.demo ?? []
  const login = useLogin()
  const canRegister = config?.registration_enabled !== false

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <p className="condensed text-2xl font-bold">StockPulse</p>
        <nav aria-label="Acesso" className="flex gap-2">
          <Link className={SECONDARY} to="/entrar">
            Entrar
          </Link>
          {canRegister && (
            <Link className={PRIMARY} to="/cadastro">
              Cadastrar empresa
            </Link>
          )}
        </nav>
      </header>

      <main>
        <div className="grid items-center gap-12 py-12 md:grid-cols-2 md:py-20">
          <div className="space-y-6">
            <h1 className="condensed text-5xl leading-[1.02] font-semibold sm:text-7xl">
              Seu estoque, prateleira por prateleira.
            </h1>
            <p className="max-w-lg text-lg text-ink/75">
              Controle de estoque para pequenas empresas: cada entrada, saída e ajuste fica
              registrado, com o motivo e o responsável.
            </p>
            {demo.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-3">
                  {demo.map((account, index) => (
                    <Button
                      key={account.email}
                      variant={index === 0 ? 'primary' : 'secondary'}
                      disabled={login.isPending}
                      onClick={() =>
                        login.mutate({ email: account.email, password: account.password })
                      }
                    >
                      Entrar como {account.role === 'admin' ? 'administrador' : 'operador'}
                    </Button>
                  ))}
                </div>
                <p className="text-sm text-ink/70">
                  Sem cadastro. Os dados de exemplo são restaurados periodicamente.
                </p>
                <ErrorNotice error={login.error} />
              </div>
            )}
          </div>
          <RestockStack />
        </div>

        <Block
          title="Três tipos de movimentação"
          text="Toda mudança de saldo passa por uma delas, sempre com justificativa."
        >
          <ul className="panel divide-y divide-ink/10 px-5">
            {KINDS.map((kind) => (
              <li key={kind.name} className="flex gap-4 py-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink/10">
                  <kind.icon aria-hidden size={20} />
                </span>
                <div>
                  <p className="text-lg font-semibold">{kind.name}</p>
                  <p className="text-sm text-ink/75">{kind.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Block>

        <Block
          title="Uma régua para cada produto"
          text="O saldo aparece ao lado do mínimo. O que falta repor vem escrito, não só colorido."
        >
          <ul className="panel divide-y divide-ink/10 px-5">
            {RULERS.map((item) => (
              <li key={item.name} className="space-y-3 py-4">
                <div className="flex justify-between gap-3">
                  <span className="font-semibold">{item.name}</span>
                  <StockLabel current={item.current} minimum={item.minimum} />
                </div>
                <StockRuler current={item.current} minimum={item.minimum} />
              </li>
            ))}
          </ul>
        </Block>

        <Block
          title="A ficha de estoque, como no papel"
          text="Data, motivo, entrada, saída e saldo. Nada é apagado nem editado."
        >
          <div className="panel p-3">
            <table className="w-full text-left text-sm tabular-nums">
              <thead>
                <tr className="border-b border-ink/20">
                  <th scope="col" className="p-1.5 font-medium">Data</th>
                  <th scope="col" className="p-1.5 font-medium">Justificativa</th>
                  <th scope="col" className="p-1.5 text-right font-medium">Entrada</th>
                  <th scope="col" className="p-1.5 text-right font-medium">Saída</th>
                  <th scope="col" className="p-1.5 text-right font-medium">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {SHEET.map((row) => (
                  <tr key={row.day}>
                    <td className="p-1.5">{row.day}</td>
                    <td className="p-1.5">{row.reason}</td>
                    <td className="p-1.5 text-right">{row.entry}</td>
                    <td className="p-1.5 text-right">{row.exit}</td>
                    <td className="p-1.5 text-right font-semibold">{row.balance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>

        <Block
          title="Dois perfis, permissões claras"
          text="As permissões são conferidas no servidor, e cada empresa só enxerga os próprios dados."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="panel p-5">
              <h3 className="condensed text-2xl font-semibold">Operador</h3>
              <p className="mt-2 text-ink/75">Consulta o estoque e registra entradas e saídas.</p>
            </div>
            <div className="panel p-5">
              <h3 className="condensed text-2xl font-semibold">Administrador</h3>
              <p className="mt-2 text-ink/75">
                Faz tudo, incluindo ajuste, cadastros, usuários e auditoria.
              </p>
            </div>
          </div>
        </Block>

        <Block
          title="Auditoria de quem fez o quê"
          text="O registro é gravado junto com a operação. Se um falhar, o outro também não acontece."
        >
          <ul className="panel divide-y divide-ink/10 px-5">
            {[
              ['Bruno Lima', 'Registrou uma saída', '31/12. Saldo: 18 → 6'],
              ['Ana Souza', 'Criou um produto', '02/12. SKU BUC-8'],
            ].map(([who, what, detail]) => (
              <li key={what} className="py-3">
                <p>
                  <strong>{who}</strong>: {what}
                </p>
                <p className="text-sm text-ink/70">{detail}</p>
              </li>
            ))}
          </ul>
        </Block>

        <section className="panel mt-8 flex flex-col items-center gap-4 px-5 py-12 text-center">
          <h2 className="condensed text-4xl font-semibold">Comece pelo primeiro produto.</h2>
          <div className="flex flex-wrap justify-center gap-3">
            {canRegister && (
              <Link className={PRIMARY} to="/cadastro">
                Cadastrar empresa
              </Link>
            )}
            <Link className={SECONDARY} to="/entrar">
              Entrar
            </Link>
          </div>
        </section>
      </main>

      <footer className="flex flex-wrap justify-between gap-2 py-8 text-sm text-ink/70">
        <p>StockPulse é um projeto de portfólio, não um produto comercial.</p>
        <p>FastAPI, PostgreSQL e React</p>
      </footer>
    </div>
  )
}
