import { useSearchParams } from 'react-router'

import { SelectField } from '../../components/Field'
import { Page } from '../../components/Page'
import { TYPE_LABELS } from './api'
import { History } from './History'

export function MovementsPage() {
  const [params, setParams] = useSearchParams()
  const type = params.get('tipo') ?? ''
  const page = Number(params.get('pagina')) || 1

  return (
    <Page title="Movimentações">
      <div className="max-w-56">
        <SelectField
          label="Tipo"
          value={type}
          onChange={(event) =>
            setParams(event.target.value ? { tipo: event.target.value } : {}, { replace: true })
          }
        >
          <option value="">Todos</option>
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
      </div>
      <History
        filters={{ type, page }}
        showProduct
        empty={
          type
            ? 'Nenhuma movimentação desse tipo.'
            : 'Nenhuma movimentação ainda. Registre uma em Produtos.'
        }
        onPage={(next) =>
          setParams(
            (current) => {
              current.set('pagina', String(next))
              return current
            },
            { replace: true },
          )
        }
      />
    </Page>
  )
}
