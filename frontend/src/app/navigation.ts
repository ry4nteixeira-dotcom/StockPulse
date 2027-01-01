interface Item {
  to: string
  label: string
  /** Rótulo em telas estreitas. */
  short?: string
  /** Aparece na barra inferior do celular. As outras telas ficam em "Conta". */
  tab?: boolean
}

/** Só organiza o menu. Quem autoriza é a API. */
export function navigationFor(role: string): Item[] {
  return [
    { to: '/', label: 'Início', tab: true },
    { to: '/produtos', label: 'Produtos', tab: true },
    { to: '/movimentacoes', label: 'Movimentações', short: 'Histórico', tab: true },
    { to: '/relatorios', label: 'Relatórios', tab: true },
    ...(role === 'admin'
      ? [
          { to: '/usuarios', label: 'Usuários' },
          { to: '/auditoria', label: 'Auditoria' },
        ]
      : []),
    { to: '/conta', label: 'Minha conta', short: 'Conta', tab: true },
  ]
}

/** Aba do celular que corresponde ao endereço atual. */
export function tabFor(pathname: string) {
  const section = `/${pathname.split('/')[1] ?? ''}`
  return section === '/usuarios' || section === '/auditoria' ? '/conta' : section
}
