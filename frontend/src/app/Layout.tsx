import { ArrowLeftRight, ChartColumn, House, LogOut, Package, User, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'

import { usePublicConfig } from '../features/auth/publicConfig'
import { useLogout, type Me } from '../features/auth/session'
import { ROLE_LABELS } from '../features/users/api'
import { navigationFor, tabFor } from './navigation'

const ICONS: Record<string, LucideIcon> = {
  '/': House,
  '/produtos': Package,
  '/movimentacoes': ArrowLeftRight,
  '/relatorios': ChartColumn,
  '/conta': User,
}

export function Layout({ me }: { me: Me }) {
  const logout = useLogout()
  const retention = usePublicConfig().data?.retention_days
  const content = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const previous = useRef(pathname)
  const items = navigationFor(me.user.role)

  // Ao trocar de tela, o foco vai para o conteúdo, como numa navegação comum.
  useEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    content.current?.focus()
  }, [pathname])
  return (
    <div className="min-h-screen pb-24 md:pb-0">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:block focus:bg-sheet focus:px-4 focus:py-3"
      >
        Pular para o conteúdo
      </a>
      <header className="px-3 pt-3 sm:px-6">
        <div className="panel mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
          <div className="min-w-0 flex-1 md:flex-none">
            <p className="condensed text-2xl leading-tight font-bold">StockPulse</p>
            <p className="line-clamp-2 max-w-40 text-xs wrap-anywhere text-ink/70">{me.company.name}</p>
          </div>
          <nav aria-label="Principal" className="hidden flex-1 flex-wrap gap-1 md:flex">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold whitespace-nowrap ${
                    isActive ? 'bg-action text-white' : 'text-ink/75 hover:text-ink'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <p className="hidden text-right text-sm leading-tight xl:block">
            {me.user.name}
            <span className="block text-xs text-ink/70">{ROLE_LABELS[me.user.role]}</span>
          </p>
          <button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className="flex min-h-11 items-center gap-2 rounded-xl border border-ink/25 px-3"
          >
            <LogOut aria-hidden size={16} /> Sair
          </button>
        </div>
      </header>
      {(me.company.is_demo || retention) && (
        <p className="mx-auto max-w-6xl px-4 pt-3 text-sm text-ink/70 sm:px-6">
          {me.company.is_demo
            ? 'Demonstração: os dados são restaurados periodicamente. Usuários e senhas não mudam.'
            : `Empresa de teste: será apagada ${retention} dias após o cadastro.`}
        </p>
      )}
      {logout.isError && (
        <p role="alert" className="px-6 py-2 text-danger">
          Não foi possível sair. Tente novamente.
        </p>
      )}
      <div id="conteudo" ref={content} tabIndex={-1} className="outline-none">
        <Outlet />
      </div>
      <nav
        aria-label="Principal"
        className="panel-solid fixed inset-x-2.5 bottom-2.5 z-10 flex gap-1 rounded-2xl p-1.5 md:hidden"
      >
        {items
          .filter((item) => item.tab)
          .map((item) => {
            const Icon = ICONS[item.to] ?? House
            const active = tabFor(pathname) === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] ${
                  active ? 'bg-action font-semibold text-white' : 'text-ink/75'
                }`}
              >
                <Icon aria-hidden size={19} />
                {item.short ?? item.label}
              </Link>
            )
          })}
      </nav>
    </div>
  )
}
