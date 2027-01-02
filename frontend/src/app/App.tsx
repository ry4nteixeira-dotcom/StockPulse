import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { Smoke } from '../components/Smoke'
import { ServerUnavailable } from '../components/ServerUnavailable'
import { AuditPage } from '../features/audit/AuditPage'
import { AccountPage } from '../features/auth/AccountPage'
import { LoginPage } from '../features/auth/LoginPage'
import { NewPasswordPage } from '../features/auth/NewPasswordPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { useSession } from '../features/auth/session'
import { LandingPage } from '../features/landing/LandingPage'
import { ProductPage } from '../features/catalog/ProductPage'
import { ProductsPage } from '../features/catalog/ProductsPage'
import { MovementsPage } from '../features/inventory/MovementsPage'
import { DashboardPage } from '../features/reports/DashboardPage'
import { ReportsPage } from '../features/reports/ReportsPage'
import { UsersPage } from '../features/users/UsersPage'
import { Layout } from './Layout'

export function App() {
  return (
    <>
      <Smoke />
      <Screens />
    </>
  )
}

function Screens() {
  const session = useSession()

  if (session.isPending) {
    return <p role="status" className="px-6 py-16">Conectando ao servidor…</p>
  }
  // Só quando não há nada a mostrar: uma falha ao reconferir a sessão não pode
  // trocar a tela e apagar o que a pessoa está digitando.
  if (session.isLoadingError) {
    return <ServerUnavailable onRetry={() => void session.refetch()} />
  }

  const me = session.data
  if (me?.user.must_change_password) return <NewPasswordPage me={me} />
  return (
    <BrowserRouter>
      <Routes>
        {me ? (
          <Route element={<Layout me={me} />}>
            <Route index element={<DashboardPage isAdmin={me.user.role === 'admin'} />} />
            <Route path="produtos" element={<ProductsPage isAdmin={me.user.role === 'admin'} />} />
            <Route path="produtos/:id" element={<ProductPage isAdmin={me.user.role === 'admin'} />} />
            <Route path="movimentacoes" element={<MovementsPage />} />
            <Route path="relatorios" element={<ReportsPage isAdmin={me.user.role === 'admin'} />} />
            {me.user.role === 'admin' && <Route path="auditoria" element={<AuditPage />} />}
            <Route path="conta" element={<AccountPage me={me} />} />
            {me.user.role === 'admin' && (
              <Route path="usuarios" element={<UsersPage currentUserId={me.user.id} />} />
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        ) : (
          <>
            <Route index element={<LandingPage />} />
            <Route path="/entrar" element={<LoginPage />} />
            <Route path="/cadastro" element={<RegisterPage />} />
            <Route path="*" element={<Navigate to="/entrar" replace />} />
          </>
        )}
      </Routes>
    </BrowserRouter>
  )
}
