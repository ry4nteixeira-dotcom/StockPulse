import { LogOut } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'

import { useLogout, type Me } from '../features/auth/session'
import { ROLE_LABELS } from '../features/users/api'
import { navigationFor } from './navigation'

export function Layout({ me }: { me: Me }) {
  const logout = useLogout()
  return (
    <div className="min-h-screen">
      <header className="bg-ink text-sheet">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-baseline gap-4">
            <p className="condensed text-2xl font-bold">StockPulse</p>
            <p className="text-sheet/80">{me.company.name}</p>
          </div>
          <div className="flex items-center gap-4">
            <p className="text-sm">
              {me.user.name}, {ROLE_LABELS[me.user.role]}
            </p>
            <button
              type="button"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="flex items-center gap-2 rounded border border-sheet/40 px-3 py-1.5"
            >
              <LogOut aria-hidden size={16} /> Sair
            </button>
          </div>
        </div>
        <nav aria-label="Principal" className="flex overflow-x-auto px-2 sm:px-4">
          {navigationFor(me.user.role).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `whitespace-nowrap border-b-4 px-2 py-2 ${
                  isActive ? 'border-sheet font-medium' : 'border-transparent text-sheet/80'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      {logout.isError && (
        <p role="alert" className="bg-sheet px-6 py-2 text-danger">
          Não foi possível sair. Tente novamente.
        </p>
      )}
      <Outlet />
    </div>
  )
}
