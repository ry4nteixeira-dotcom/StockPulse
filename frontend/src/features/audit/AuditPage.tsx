import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'

import { LoadError, Loading } from '../../components/Feedback'
import { Filters } from '../../components/Filters'
import { Field, SelectField } from '../../components/Field'
import { Page } from '../../components/Page'
import { Pagination } from '../../components/Pagination'
import type { components } from '../../lib/api-schema'
import { ACTION_OPTIONS, actionLabel, describeChanges, groupByDay } from '../../lib/audit'
import { dayLabel, formatTime } from '../../lib/date'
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
      <div>
        <Filters
          active={[filters.action, filters.date_from, filters.date_to].filter(Boolean).length}
          onClear={() => setFilters({ action: '', date_from: '', date_to: '', page: 1 })}
          className="sm:grid-cols-[minmax(0,1fr)_10rem_10rem]"
        >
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
        </Filters>
      </div>

      {logs.isPending && <Loading />}
      {logs.isError && <LoadError error={logs.error} onRetry={() => void logs.refetch()} />}
      {logs.data?.total === 0 && (
        <p className="panel px-4 py-6">Nenhum registro com esses filtros.</p>
      )}
      {logs.data && logs.data.total > 0 && (
        <>
          {groupByDay(logs.data.items).map(({ day, entries }) => (
            <section key={day} className="space-y-2">
              <h2 className="condensed text-2xl font-semibold">{dayLabel(day)}</h2>
              <ul className="divide-y divide-ink/15 panel">
                {entries.map((entry) => (
                  <Entry key={entry[0]!.id} logs={entry} />
                ))}
              </ul>
            </section>
          ))}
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

/** Um registro, ou vários iguais em sequência. */
function Entry({ logs }: { logs: Log[] }) {
  const [log] = logs as [Log]
  const product = productOf(log)
  return (
    <li className="grid grid-cols-[3.25rem_minmax(0,1fr)] items-baseline gap-x-3 px-4 py-3">
      <p className="tabular-nums text-ink/75">{formatTime(log.created_at)}</p>
      <div className="min-w-0 wrap-anywhere">
        <p>
          <span className="font-semibold">{log.actor_name ?? 'Sistema'}</span>:{' '}
          {actionLabel(log.action)}
          {logs.length > 1 && ` ${logs.length} vezes`}
        </p>
        {logs.length > 1 && (
          <details className="text-sm text-ink/85">
            <summary className="hit w-fit cursor-pointer">Ver os {logs.length} horários</summary>
            <p className="mt-2 text-ink tabular-nums">
              {logs.map((item) => formatTime(item.created_at)).join(', ')}
            </p>
          </details>
        )}
        {describeChanges(log.before, log.after).map((line) => (
          <p key={line} className="text-sm text-ink/75">
            {line}
          </p>
        ))}
        {product && (
          <Link className="hit text-sm text-structure underline" to={`/produtos/${product}`}>
            Ver produto
          </Link>
        )}
      </div>
    </li>
  )
}
