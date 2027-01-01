import { LogOut } from 'lucide-react'
import { Outlet } from 'react-router'

import { useLogout, type Me } from '../features/auth/session'

const ROLE_LABELS: Record<string, string> = { admin: 'Administrador', operator: 'Operador' }

export function Layout({ me }: { me: Me }) {
  const logout = useLogout()
  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-ink px-6 py-3 text-sheet">
        <div className="flex items-baseline gap-4">
          <p className="condensed text-2xl font-bold">StockPulse</p>
          <p className="text-sheet/80">{me.company.name}</p>
        </div>
        <div className="flex items-center gap-4">
          <p className="text-sm">
            {me.user.name}, {ROLE_LABELS[me.user.role] ?? me.user.role}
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
