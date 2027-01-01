/** Só organiza o menu. Quem autoriza é a API. */
export function navigationFor(role: string) {
  return [
    { to: '/', label: 'Início' },
    { to: '/produtos', label: 'Produtos' },
    { to: '/movimentacoes', label: 'Movimentações' },
    ...(role === 'admin' ? [{ to: '/usuarios', label: 'Usuários' }] : []),
    { to: '/conta', label: 'Minha conta' },
  ]
}
