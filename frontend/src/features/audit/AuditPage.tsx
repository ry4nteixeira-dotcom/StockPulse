import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'

import { LoadError, Loading } from '../../components/Feedback'
import { Field, SelectField } from '../../components/Field'
import { Page } from '../../components/Page'
import { Pagination } from '../../components/Pagination'
import type { components } from '../../lib/api-schema'
import { ACTION_OPTIONS, actionLabel, describeChanges } from '../../lib/audit'
import { formatDateTime } from '../../lib/date'
import { api } from '../../lib/http'
import { toQuery } from '../../lib/query'

type Logs = components['schemas']['Page_AuditOut_']
type Log = components['schemas']['AuditOut']

function productOf(log: Log): string | null {
  if (log.entity_type === 'product') return log.entity_id
  const id = log.after?.product_id
  return typeof id === 'string' ? id : null
}

export function AuditPage() {
  const [filters, setFilters] = useState({ action: '', date_from: '', date_to: '', page: 1 })
  const set = (name: string, value: string) =>
    setFilters((current) => ({ ...current, [name]: value, page: 1 }))
  const logs = useQuery({
    queryKey: ['audit', filters],
    queryFn: () => api<Logs>(`/audit-logs${toQuery({ ...filters })}`),
    placeholderData: keepPreviousData,
  })

  return (
    <Page title="Auditoria">
      <p>Quem fez o quê e quando. Os registros não podem ser alterados nem apagados.</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
        <SelectField
          label="Ação"
          value={filters.action}
          onChange={(event) => set('action', event.target.value)}
        >
          <option value="">Todas</option>
          {ACTION_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <Field
          label="De"
          type="date"
          required={false}
          value={filters.date_from}
          onChange={(event) => set('date_from', event.target.value)}
        />
        <Field
          label="Até"
          type="date"
          required={false}
          value={filters.date_to}
          onChange={(event) => set('date_to', event.target.value)}
        />
      </div>

      {logs.isPending && <Loading />}
      {logs.isError && <LoadError error={logs.error} onRetry={() => void logs.refetch()} />}
      {logs.data?.total === 0 && (
        <p className="bg-sheet px-4 py-6">Nenhum registro com esses filtros.</p>
      )}
      {logs.data && logs.data.total > 0 && (
        <>
          <ul className="divide-y divide-ink/15 bg-sheet">
            {logs.data.items.map((log) => {
              const product = productOf(log)
              return (
                <li key={log.id} className="grid gap-x-4 px-4 py-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
                  <p className="tabular-nums text-ink/75">{formatDateTime(log.created_at)}</p>
                  <div className="min-w-0 wrap-anywhere">
                    <p>
                      <span className="font-medium">{log.actor_name ?? 'Sistema'}</span>:{' '}
                      {actionLabel(log.action)}
                    </p>
                    {describeChanges(log.before, log.after).map((line) => (
                      <p key={line} className="text-sm text-ink/75">
                        {line}
                      </p>
                    ))}
                    {product && (
                      <Link
                        className="inline-block py-1 text-sm text-structure underline"
                        to={`/produtos/${product}`}
                      >
                        Ver produto
                      </Link>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          <Pagination
            page={filters.page}
            pageSize={logs.data.page_size}
            total={logs.data.total}
            onChange={(page) => setFilters((current) => ({ ...current, page }))}
          />
        </>
      )}
    </Page>
  )
}
