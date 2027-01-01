/** Só organiza o menu. Quem autoriza é a API. `short` é o rótulo em telas estreitas. */
export function navigationFor(role: string) {
  return [
    { to: '/', label: 'Início' },
    { to: '/produtos', label: 'Produtos' },
    { to: '/movimentacoes', label: 'Movimentações', short: 'Histórico' },
    ...(role === 'admin' ? [{ to: '/usuarios', label: 'Usuários' }] : []),
    { to: '/conta', label: 'Minha conta', short: 'Conta' },
  ]
}
