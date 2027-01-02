import { Button } from '../../components/Button'

/** O mesmo botão em toda lista de produtos. */
export function MoveButton({ product, onClick }: { product: string; onClick: () => void }) {
  return (
    <Button variant="secondary" className="px-3! text-sm" onClick={onClick}>
      Movimentar<span className="sr-only"> {product}</span>
    </Button>
  )
}
