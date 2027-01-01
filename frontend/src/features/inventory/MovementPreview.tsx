import { StockLabel, StockRuler } from '../../components/StockRuler'

interface MovementPreviewProps {
  balance: number
  /** Saldo depois da movimentação, ou null enquanto o número não serve. */
  preview: number | null
  minimum: number
}

export function MovementPreview({ balance, preview, minimum }: MovementPreviewProps) {
  const short = preview !== null && preview < 0
  const next = short ? null : preview
  return (
    <div aria-live="polite" className="rounded-xl bg-floor/70 p-3">
      <p>
        Saldo atual <strong className="tabular-nums">{balance}</strong>
        {next !== null && (
          <>
            , passa a <strong className="tabular-nums">{next}</strong>
          </>
        )}
      </p>
      <div className="mt-2">
        <StockRuler current={next ?? balance} minimum={minimum} />
      </div>
      {next !== null && (
        <p className="mt-2 text-sm">
          <StockLabel current={next} minimum={minimum} />
        </p>
      )}
      {short && <p className="mt-2 text-danger">A saída é maior que o saldo.</p>}
    </div>
  )
}
