import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import type { components } from '../../lib/api-schema'
import { api } from '../../lib/http'
import { toQuery } from '../../lib/query'

export type Product = components['schemas']['ProductOut']
export type Category = components['schemas']['CategoryOut']
export type NewProduct = components['schemas']['ProductCreateIn']
export type ProductChanges = components['schemas']['ProductUpdateIn']
type Products = components['schemas']['Page_ProductOut_']
type Categories = components['schemas']['Page_CategoryOut_']

export interface ProductFilters {
  search: string
  category_id: string
  status: string
  page: number
}

export const productsQuery = (filters: ProductFilters) =>
  queryOptions({
    queryKey: ['products', 'list', filters],
    queryFn: () => api<Products>(`/products${toQuery({ ...filters })}`),
  })

export const useProducts = (filters: ProductFilters) =>
  useQuery({ ...productsQuery(filters), placeholderData: keepPreviousData })

export function useProduct(id: string) {
  return useQuery({
    queryKey: ['products', 'one', id],
    queryFn: () => api<Product>(`/products/${id}`),
  })
}

export const categoriesQuery = () =>
  queryOptions({
    queryKey: ['categories'],
    // O seletor precisa de todas; a API entrega no máximo 100 por vez.
    queryFn: async () => {
      const all: Category[] = []
      for (let page = 1; ; page += 1) {
        const result = await api<Categories>(`/categories${toQuery({ page })}`)
        all.push(...result.items)
        if (all.length >= result.total || result.items.length === 0) return all
      }
    },
  })

export const useCategories = () => useQuery(categoriesQuery())

function useCatalogMutation<T, R>(request: (data: T) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: request,
    // Nome de categoria e saldo aparecem nas duas listas.
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['products'] }),
        client.invalidateQueries({ queryKey: ['categories'] }),
      ]),
  })
}

const send = <R>(path: string, method: string, body?: unknown) =>
  api<R>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })

export const useCreateProduct = () =>
  useCatalogMutation((data: NewProduct) => send<Product>('/products', 'POST', data))

export const useUpdateProduct = (id: string) =>
  useCatalogMutation((data: ProductChanges) => send<Product>(`/products/${id}`, 'PATCH', data))

export const useSetProductActive = (id: string) =>
  useCatalogMutation((active: boolean) =>
    send<Product>(`/products/${id}/${active ? 'activate' : 'deactivate'}`, 'POST'),
  )

export const useCreateCategory = () =>
  useCatalogMutation((name: string) => send<Category>('/categories', 'POST', { name }))

export const useRenameCategory = () =>
  useCatalogMutation(({ id, name }: Category) =>
    send<Category>(`/categories/${id}`, 'PATCH', { name }),
  )

export const useDeleteCategory = () =>
  useCatalogMutation((id: string) => send<void>(`/categories/${id}`, 'DELETE'))

/** Todos os produtos de uma situação, juntando as páginas. */
export const allProductsQuery = (status: 'active' | 'all') =>
  queryOptions({
    queryKey: ['products', 'every', status],
    queryFn: async () => {
      const all: Products['items'] = []
      for (let page = 1; ; page += 1) {
        const result = await api<Products>(`/products${toQuery({ status, page, page_size: 100 })}`)
        all.push(...result.items)
        if (all.length >= result.total || result.items.length === 0) return all
      }
    },
  })

export const useAllProducts = (status: 'active' | 'all') => useQuery(allProductsQuery(status))
