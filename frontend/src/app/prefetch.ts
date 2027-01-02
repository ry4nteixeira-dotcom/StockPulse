import type { QueryClient } from '@tanstack/react-query'

import { allProductsQuery, categoriesQuery, productsQuery } from '../features/catalog/api'
import { movementsQuery } from '../features/inventory/api'
import { dashboardQuery, lowStockQuery, summaryQuery } from '../features/reports/api'

const DAYS = { date_from: '', date_to: '' }
/** Tempo em que um dado recém-buscado não é pedido de novo só por antecipação. */
const FRESH = { staleTime: 15_000 }

/** O que cada tela pede ao abrir, com os filtros iniciais dela. */
const SCREENS: Record<string, (client: QueryClient) => Promise<unknown>[]> = {
  '/': (client) => [
    client.prefetchQuery({ ...dashboardQuery(), ...FRESH }),
    client.prefetchQuery({ ...allProductsQuery('active'), ...FRESH }),
  ],
  '/produtos': (client) => [
    client.prefetchQuery({
      ...productsQuery({ search: '', category_id: '', status: 'active', page: 1 }),
      ...FRESH,
    }),
    client.prefetchQuery({ ...categoriesQuery(), ...FRESH }),
  ],
  '/movimentacoes': (client) => [
    client.prefetchQuery({ ...movementsQuery({ type: '', ...DAYS, page: 1 }), ...FRESH }),
  ],
  '/relatorios': (client) => [
    client.prefetchQuery({ ...lowStockQuery(1), ...FRESH }),
    client.prefetchQuery({ ...allProductsQuery('all'), ...FRESH }),
    client.prefetchQuery({ ...summaryQuery({ ...DAYS, product_id: '', page: 1 }), ...FRESH }),
  ],
}

/** Telas da barra, buscadas uma vez quando o navegador fica livre depois de entrar. */
export const WARM_SCREENS = ['/produtos', '/movimentacoes', '/relatorios']

/** Busca os dados de uma tela antes de ela abrir. Falha aqui é ignorada: a tela tenta e avisa. */
export const prefetchScreen = (client: QueryClient, path: string) =>
  Promise.all(SCREENS[path]?.(client) ?? [])
