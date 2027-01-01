import { useQuery } from '@tanstack/react-query'

import type { components } from '../../lib/api-schema'
import { api } from '../../lib/http'

export type PublicConfig = components['schemas']['PublicConfigOut']

/** Opções da instalação: demonstração, cadastro aberto e prazo de retenção. */
export const usePublicConfig = () =>
  useQuery({
    queryKey: ['public-config'],
    queryFn: () => api<PublicConfig>('/public-config'),
    staleTime: Infinity,
  })
