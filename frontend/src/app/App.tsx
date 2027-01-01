import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { ServerUnavailable } from '../components/ServerUnavailable'
import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { useSession } from '../features/auth/session'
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
