import { Navigate, Route, Routes } from 'react-router'

import { AuditPage } from '../features/audit/AuditPage'
import { AccountPage } from '../features/auth/AccountPage'
import type { Me } from '../features/auth/session'
import { ProductPage } from '../features/catalog/ProductPage'
import { ProductsPage } from '../features/catalog/ProductsPage'
import { MovementsPage } from '../features/inventory/MovementsPage'
import { DashboardPage } from '../features/reports/DashboardPage'
import { ReportsPage } from '../features/reports/ReportsPage'
import { UsersPage } from '../features/users/UsersPage'
import { Layout } from './Layout'

/** Um arquivo só para o sistema inteiro: trocar de tela nunca espera código. */
export default function SignedIn({ me }: { me: Me }) {
  const isAdmin = me.user.role === 'admin'
  return (
    <Routes>
      <Route element={<Layout me={me} />}>
        <Route index element={<DashboardPage isAdmin={isAdmin} />} />
        <Route path="produtos" element={<ProductsPage isAdmin={isAdmin} />} />
        <Route path="produtos/:id" element={<ProductPage isAdmin={isAdmin} />} />
        <Route path="movimentacoes" element={<MovementsPage />} />
        <Route path="relatorios" element={<ReportsPage isAdmin={isAdmin} />} />
        {isAdmin && <Route path="auditoria" element={<AuditPage />} />}
        <Route path="conta" element={<AccountPage me={me} />} />
        {isAdmin && <Route path="usuarios" element={<UsersPage currentUserId={me.user.id} />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
