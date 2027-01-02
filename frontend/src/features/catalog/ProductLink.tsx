import { Link } from 'react-router'

/** Nome do produto nas listas. A área de toque passa do texto sem afastar as linhas. */
export function ProductLink({ id, name }: { id: string; name: string }) {
  return (
    <Link
      className="hit font-semibold wrap-anywhere underline decoration-structure/70 underline-offset-4 hover:decoration-structure"
      to={`/produtos/${id}`}
    >
      {name}
    </Link>
  )
}
