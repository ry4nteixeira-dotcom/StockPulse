import { useSearchParams } from 'react-router'

import { Filters } from '../../components/Filters'
import { Field, SelectField } from '../../components/Field'
import { Page } from '../../components/Page'
import { TYPE_LABELS } from './api'
import { History } from './History'

export function MovementsPage() {
  const [params, setParams] = useSearchParams()
  const type = params.get('tipo') ?? ''
  const from = params.get('de') ?? ''
  const to = params.get('ate') ?? ''
  const page = Number(params.get('pagina')) || 1
  const set = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (name !== 'pagina') next.delete('pagina')
        if (value) next.set(name, value)
        else next.delete(name)
        return next
      },
      { replace: true },
    )

  return (
    <Page title="Histórico">
      <div>
        <Filters
          active={[type, from, to].filter(Boolean).length}
          onClear={() => setParams({}, { replace: true })}
          className="sm:grid-cols-[14rem_10rem_10rem]"
        >
          <SelectField label="Tipo" value={type} onChange={(event) => set('tipo', event.target.value)}>
            <option value="">Todos</option>
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
          <Field
            label="De"
            type="date"
            required={false}
            value={from}
            onChange={(event) => set('de', event.target.value)}
          />
          <Field
            label="Até"
            type="date"
            required={false}
            value={to}
            onChange={(event) => set('ate', event.target.value)}
          />
        </Filters>
      </div>
      <History
        filters={{ type, date_from: from, date_to: to, page }}
        showProduct
        empty={
          type || from || to
            ? 'Nenhuma movimentação com esses filtros.'
            : 'Nenhuma movimentação ainda. Registre uma em Produtos.'
        }
        onPage={(next) => set('pagina', String(next))}
      />
    </Page>
  )
}
