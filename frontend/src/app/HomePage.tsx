import { Link } from 'react-router'

export function HomePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="condensed text-4xl font-semibold">Seu estoque</h1>
      <p className="mt-2">
        Cadastre e consulte os itens em{' '}
        <Link className="font-medium text-structure underline" to="/produtos">
          Produtos
        </Link>
        . As movimentações ainda estão em construção.
      </p>
    </main>
  )
}
