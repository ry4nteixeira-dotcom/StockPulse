import { Check, Plus } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router'

import { Button } from '../../components/Button'
import { ErrorNotice } from '../../components/Feedback'
import { useTitle } from '../../lib/useTitle'
import { usePublicConfig } from '../auth/publicConfig'
import { useLogin } from '../auth/session'
import { MovementDemo } from './MovementDemo'
import { ProductPit } from './ProductPit'
import { RestockStack } from './RestockStack'
import { ShelfScene } from './ShelfScene'
import { useLandingMotion } from './useLandingMotion'

const BUTTON =
  'inline-flex min-h-11 items-center rounded-control px-5 font-semibold whitespace-nowrap transition-transform duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none'
const PRIMARY = `${BUTTON} raised bg-action text-white hover:bg-[#3d74e6]`
const TITLE = 'condensed text-5xl leading-[1.02] font-semibold sm:text-7xl'

// Cada linha com o seu recuo, como bilhetes deixados no balcão.
const DAY = [
  { text: 'Chegou caixa nova na segunda.', offset: 'sm:ml-[6%]' },
  { text: 'Saiu um rolo no balcão.', offset: 'sm:ml-[34%]' },
  { text: 'A contagem não bateu.', offset: 'sm:ml-[14%]' },
  { text: 'Cada mudança vira uma linha,', offset: 'sm:ml-[16%] mt-[0.6em]' },
  { text: 'com motivo e responsável.', offset: 'sm:ml-[28%]' },
]

const SHEET = [
  { day: '12/12', reason: 'Compra semanal', entry: '36', exit: '', balance: 36 },
  { day: '26/12', reason: 'Venda no balcão', entry: '', exit: '18', balance: 18 },
  { day: '31/12', reason: 'Pedido balcão', entry: '', exit: '12', balance: 6 },
]

const PERMISSIONS: [string, boolean][] = [
  ['Consultar o estoque e os relatórios', true],
  ['Registrar entradas e saídas', true],
  ['Ajustar o saldo pela contagem', false],
  ['Cadastrar produtos e categorias', false],
  ['Gerenciar usuários', false],
  ['Ver a auditoria', false],
]

export function LandingPage() {
  useTitle('Controle de estoque')
  // Quem entra com a página rolada começa a próxima tela pelo topo.
  useLayoutEffect(() => () => scrollTo(0, 0), [])
  const page = useRef<HTMLDivElement>(null)
  useLandingMotion(page)
  const publicConfig = usePublicConfig()
  const config = publicConfig.data
  const demo = config?.demo ?? []
  const login = useLogin()
  const canRegister = config?.registration_enabled !== false
  const retention = config?.retention_days

  const questions = [
    ...(demo.length > 0
      ? [
          {
            ask: 'Preciso me cadastrar para conhecer?',
            answer:
              'Não. Entre na demonstração como administrador ou operador. Os dados de exemplo são restaurados periodicamente.',
          },
        ]
      : []),
    {
      ask: 'O StockPulse é um produto comercial?',
      answer: 'Não. É um projeto de portfólio, feito com FastAPI, PostgreSQL e React.',
    },
    ...(canRegister && retention
      ? [
          {
            ask: 'O que acontece com a empresa que eu cadastrar?',
            answer: `É uma empresa de teste, apagada ${retention} dias após o cadastro.`,
          },
        ]
      : []),
    {
      ask: 'Dá para corrigir uma movimentação errada?',
      answer:
        'Movimentação não é editada nem apagada. Você registra outra, ou o administrador faz um ajuste, e as duas ficam no histórico.',
    },
    {
      ask: 'Funciona no celular?',
      answer: 'Sim. Todas as telas funcionam no navegador do celular, sem instalar nada.',
    },
  ]

  return (
    <div ref={page} className="overflow-x-clip">
      <header className="glass fixed inset-x-3 top-3 z-30 mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-surface py-1.5 pr-1.5 pl-5 sm:pl-7">
        <p className="condensed text-2xl font-bold">StockPulse</p>
        <nav aria-label="Acesso" className="flex items-center">
          <Link
            className="inline-flex min-h-11 items-center px-3 font-semibold hover:underline sm:px-5"
            to="/entrar"
          >
            Entrar
          </Link>
          {canRegister && (
            <Link className={`${PRIMARY} max-sm:px-4!`} to="/cadastro">
              Cadastrar<span className="max-sm:sr-only">&nbsp;empresa</span>
            </Link>
          )}
        </nav>
      </header>

      <main>
        <ShelfScene>
          <h1 className="condensed max-w-4xl text-[clamp(3.25rem,min(9.5vw,15svh),8.5rem)] leading-[0.96] font-semibold">
            Seu estoque, prateleira por prateleira.
          </h1>
          <p data-intro className="mt-6 max-w-md text-lg text-balance text-ink/80">
            Saiba o que tem, o que falta e quem mexeu. Para pequenas empresas.
          </p>
          {/* Guarda o lugar dos botões: o título não pula quando o servidor responde. */}
          {publicConfig.isPending && <div aria-hidden className="mt-7 h-38 sm:h-19" />}
          {demo.length > 0 && (
            <div className="page-in mt-7 space-y-3">
              <div className="flex flex-wrap justify-center gap-3">
                {demo.map((account, index) => (
                  <Button
                    key={account.email}
                    variant={index === 0 ? 'primary' : 'secondary'}
                    className={index === 0 ? '' : 'glass'}
                    disabled={login.isPending}
                    onClick={() =>
                      login.mutate({ email: account.email, password: account.password })
                    }
                  >
                    Entrar como {account.role === 'admin' ? 'administrador' : 'operador'}
                  </Button>
                ))}
              </div>
              <p className="text-sm text-ink/75">Demonstração sem cadastro.</p>
              <ErrorNotice error={login.error} />
            </div>
          )}
        </ShelfScene>

        <section className="mx-auto max-w-6xl px-4 py-28 sm:px-6 sm:py-44">
          <p data-statement className="condensed text-4xl leading-[1.12] font-medium sm:text-7xl">
            {DAY.map((line) => (
              <span key={line.text} className={`block ${line.offset}`}>
                {line.text}
              </span>
            ))}
          </p>
        </section>

        <section data-demo className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 sm:pb-40">
          <h2 data-title className={TITLE}>
            Movimente aqui mesmo.
          </h2>
          <p className="mt-4 mb-10 max-w-lg text-lg text-ink/80">
            Escolha o tipo, a quantidade e registre. Cada caixa é uma unidade; a linha tracejada é o
            mínimo.
          </p>
          <MovementDemo />
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-x-20 gap-y-14 px-4 py-16 sm:px-6 md:grid-cols-[3fr_4fr]">
          <div className="md:order-2">
            <h2 data-title className={TITLE}>
              O que falta vem primeiro.
            </h2>
            <p className="mt-5 max-w-md text-lg text-ink/80">
              O esgotado fica na frente, depois quem está mais longe do mínimo. Quanto repor vem
              escrito, não só colorido.
            </p>
          </div>
          <RestockStack />
        </section>

        <section className="mx-auto max-w-6xl overflow-x-clip px-4 py-28 sm:px-6 sm:py-44">
          <h2 className={`${TITLE} sm:text-8xl`}>
            <span data-slide="-1" className="block">
              Nada é apagado.
            </span>
            <span data-slide="1" className="block sm:text-right">
              Nem editado.
            </span>
          </h2>
          <div data-sheets className="relative mx-auto mt-14 max-w-3xl sm:mt-20">
            {/* Fichas de baixo, só volume. */}
            <div
              aria-hidden
              data-under="1"
              className="absolute inset-0 translate-y-3 rotate-[2.2deg] rounded-md bg-[#9aa8c6]"
            />
            <div
              aria-hidden
              data-under="-1"
              className="absolute inset-0 translate-y-1.5 -rotate-[1.3deg] rounded-md bg-[#bfcae0]"
            />
            <div
              data-sheet
              className="relative origin-bottom rounded-md bg-paper p-4 text-floor shadow-2xl sm:p-9"
            >
              <p className="condensed text-3xl font-semibold sm:text-4xl">Fita isolante 20 m</p>
              <table className="mt-4 w-full text-left tabular-nums max-sm:text-sm sm:text-lg">
                <thead>
                  <tr className="border-b-2 border-floor/70 text-sm">
                    <th scope="col" className="py-2 pr-2 font-semibold">
                      Data
                    </th>
                    <th scope="col" className="py-2 pr-2 font-semibold">
                      Justificativa
                    </th>
                    <th scope="col" className="py-2 pr-2 text-right font-semibold">
                      Entrada
                    </th>
                    <th scope="col" className="py-2 pr-2 text-right font-semibold">
                      Saída
                    </th>
                    <th scope="col" className="py-2 text-right font-semibold">
                      Saldo
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {SHEET.map((row) => (
                    <tr key={row.day} data-row className="border-b border-floor/25">
                      <td className="py-3 pr-2">{row.day}</td>
                      <td className="py-3 pr-2">{row.reason}</td>
                      <td className="py-3 pr-2 text-right">{row.entry}</td>
                      <td className="py-3 pr-2 text-right">{row.exit}</td>
                      <td className="condensed py-3 text-right text-2xl font-semibold">
                        {row.balance}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-5 text-sm text-floor/80">
                Ficha de exemplo, a mais recente embaixo.
              </p>
            </div>
          </div>
          <p className="mx-auto mt-16 max-w-2xl text-center text-xl text-ink/80">
            A auditoria é gravada junto com a operação. Se o registro falhar, a movimentação também
            não acontece.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 sm:pb-40">
          <h2 data-title className={`${TITLE} max-w-3xl`}>
            Quem opera não precisa ver tudo.
          </h2>
          <table data-permissions className="mt-10 w-full text-left sm:text-xl">
            <thead>
              <tr className="text-sm sm:text-base">
                <th scope="col" className="py-3 font-medium text-ink/75">
                  Permissão
                </th>
                <th scope="col" className="w-20 py-3 text-center font-semibold sm:w-44">
                  Operador
                </th>
                <th
                  scope="col"
                  className="w-26 rounded-t-surface bg-[rgb(150_185_255/0.12)] py-3 text-center font-semibold sm:w-44"
                >
                  Administrador
                </th>
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map(([text, operator]) => (
                <tr key={text}>
                  <th scope="row" className="border-t border-ink/12 py-4 pr-3 font-medium">
                    {text}
                  </th>
                  <td className="border-t border-ink/12 text-center">
                    {operator ? <Allowed /> : <span className="text-base text-ink/70">Não</span>}
                  </td>
                  <td className="border-t border-ink/12 bg-[rgb(150_185_255/0.12)] text-center">
                    <Allowed />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-6 max-w-xl text-ink/75">
            As permissões são conferidas no servidor, e cada empresa só enxerga os próprios dados.
          </p>
        </section>

        <section className="mx-auto grid max-w-6xl gap-x-16 gap-y-8 px-4 pb-28 sm:px-6 sm:pb-40 md:grid-cols-[1fr_2fr]">
          <h2 data-title className={TITLE}>
            Perguntas
          </h2>
          <div className="border-t border-ink/20">
            {questions.map((question) => (
              <details key={question.ask} className="faq group border-b border-ink/20">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {question.ask}
                  <Plus
                    aria-hidden
                    size={22}
                    className="shrink-0 transition-transform duration-250 ease-out group-open:rotate-45 motion-reduce:transition-none"
                  />
                </summary>
                <p className="max-w-xl pb-6 text-ink/80">{question.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section
          data-close
          className="relative mx-3 touch-pan-y overflow-clip panel rounded-[20px]! [--tint:rgb(40_88_196/0.5)] px-5 pt-20 text-center sm:mx-6 sm:pt-28"
        >
          <h2
            data-title
            className="condensed relative z-10 mx-auto max-w-4xl text-5xl leading-[1.02] font-semibold sm:text-8xl"
          >
            Comece pelo primeiro produto.
          </h2>
          <div className="relative z-10 mt-9 flex flex-wrap justify-center gap-3">
            {canRegister && (
              <Link className={`${BUTTON} raised bg-white text-floor`} to="/cadastro">
                Cadastrar empresa
              </Link>
            )}
            <Link className={`${BUTTON} border border-white/70`} to="/entrar">
              Entrar
            </Link>
          </div>
          <ProductPit />
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-10 text-sm text-ink/75 sm:px-6">
        <p>StockPulse é um projeto de portfólio, não um produto comercial.</p>
        <p>FastAPI, PostgreSQL e React</p>
      </footer>
    </div>
  )
}

function Allowed() {
  return (
    <>
      <Check aria-hidden data-check size={22} className="mx-auto text-structure" />
      <span className="sr-only">Sim</span>
    </>
  )
}
