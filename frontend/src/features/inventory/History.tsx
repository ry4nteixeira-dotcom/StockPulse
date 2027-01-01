import { LoadError, Loading } from '../../components/Feedback'
import { Pagination } from '../../components/Pagination'
import { useMovements, type MovementFilters } from './api'
import { MovementTable } from './MovementTable'

interface HistoryProps {
  filters: MovementFilters
  onPage: (page: number) => void
  empty: string
  showProduct?: boolean
}

export function History({ filters, onPage, empty, showProduct }: HistoryProps) {
  const movements = useMovements(filters)
  if (movements.isPending) return <Loading />
  if (movements.isError) {
    return <LoadError error={movements.error} onRetry={() => void movements.refetch()} />
  }
  if (movements.data.total === 0) return <p className="bg-sheet px-4 py-6">{empty}</p>
  return (
    <>
      <MovementTable items={movements.data.items} showProduct={showProduct} />
      <Pagination
        page={filters.page}
        pageSize={movements.data.page_size}
        total={movements.data.total}
        onChange={onPage}
      />
    </>
  )
}
