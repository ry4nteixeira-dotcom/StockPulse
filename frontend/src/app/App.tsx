import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { ServerUnavailable } from '../components/ServerUnavailable'
import { AccountPage } from '../features/auth/AccountPage'
import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { useSession } from '../features/auth/session'
import { ProductPage } from '../features/catalog/ProductPage'
import { ProductsPage } from '../features/catalog/ProductsPage'
import { MovementsPage } from '../features/inventory/MovementsPage'
import { UsersPage } from '../features/users/UsersPage'
import { HomePage } from './HomePage'
import { Layout } from './Layout'

export function App() {
  const session = useSession()

  if (session.isPending) {
    return <p role="status" className="px-6 py-16">Conectando ao servidor…</p>
  }
  if (session.isError) {
    return <ServerUnavailable onRetry={() => void session.refetch()} />
  }

  const me = session.data
  return (
    <BrowserRouter>
      <Routes>
        {me ? (
          <Route element={<Layout me={me} />}>
            <Route index element={<HomePage />} />
            <Route path="produtos" element={<ProductsPage isAdmin={me.user.role === 'admin'} />} />
            <Route path="produtos/:id" element={<ProductPage isAdmin={me.user.role === 'admin'} />} />
            <Route path="movimentacoes" element={<MovementsPage />} />
            <Route path="conta" element={<AccountPage me={me} />} />
            {me.user.role === 'admin' && (
              <Route path="usuarios" element={<UsersPage currentUserId={me.user.id} />} />
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        ) : (
          <>
            <Route path="/entrar" element={<LoginPage />} />
            <Route path="/cadastro" element={<RegisterPage />} />
            <Route path="*" element={<Navigate to="/entrar" replace />} />
          </>
        )}
      </Routes>
    </BrowserRouter>
  )
}
