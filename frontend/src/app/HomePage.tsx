import { Link } from 'react-router'

import { Page } from '../components/Page'

export function HomePage() {
  return (
    <Page title="Seu estoque">
      <p className="max-w-prose">
        Cadastre itens e registre entradas e saídas em{' '}
        <Link className="font-medium text-structure underline" to="/produtos">
          Produtos
        </Link>
        . O histórico completo fica em{' '}
        <Link className="font-medium text-structure underline" to="/movimentacoes">
          Movimentações
        </Link>
        .
      </p>
    </Page>
  )
}
