import { LogOut } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'

import { usePublicConfig } from '../features/auth/publicConfig'
import { useLogout, type Me } from '../features/auth/session'
import { ROLE_LABELS } from '../features/users/api'
import { navigationFor } from './navigation'

export function Layout({ me }: { me: Me }) {
  const logout = useLogout()
  const retention = usePublicConfig().data?.retention_days
  const content = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const previous = useRef(pathname)

  // Ao trocar de tela, o foco vai para o conteúdo, como numa navegação comum.
  useEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    content.current?.focus()
  }, [pathname])
  return (
    <div className="min-h-screen">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:block focus:bg-sheet focus:px-4 focus:py-3"
      >
        Pular para o conteúdo
      </a>
      <header className="bg-ink text-sheet">
        <div className="flex items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
            <p className="condensed text-2xl font-bold">StockPulse</p>
            <p className="line-clamp-2 min-w-0 text-sm wrap-anywhere text-sheet/80 sm:text-base">
              {me.company.name}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <p className="hidden max-w-64 truncate text-sm sm:block">
              {me.user.name}, {ROLE_LABELS[me.user.role]}
            </p>
            <button
              type="button"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="flex min-h-11 items-center gap-2 rounded border border-sheet/40 px-3"
            >
              <LogOut aria-hidden size={16} /> Sair
            </button>
          </div>
        </div>
        <nav aria-label="Principal" className="flex flex-wrap px-2 text-sm sm:px-4 sm:text-base">
          {navigationFor(me.user.role).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `whitespace-nowrap border-b-4 px-1.5 py-2.5 sm:px-2 ${
                  isActive ? 'border-sheet font-medium' : 'border-transparent text-sheet/80'
                }`
              }
            >
              {item.short ? (
                <>
                  <span className="sm:hidden">{item.short}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </>
              ) : (
                item.label
              )}
            </NavLink>
          ))}
        </nav>
      </header>
      {(me.company.is_demo || retention) && (
        <p className="border-b border-ink/25 bg-sheet px-4 py-2 text-sm sm:px-6">
          {me.company.is_demo
            ? 'Demonstração: os dados são restaurados periodicamente. Usuários e senhas não mudam.'
            : `Empresa de teste: será apagada ${retention} dias após o cadastro.`}
        </p>
      )}
      {logout.isError && (
        <p role="alert" className="bg-sheet px-6 py-2 text-danger">
          Não foi possível sair. Tente novamente.
        </p>
      )}
      <div id="conteudo" ref={content} tabIndex={-1} className="outline-none">
        <Outlet />
      </div>
    </div>
  )
}
