import { Navigate, Route, Routes } from 'react-router'

import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { LandingPage } from '../features/landing/LandingPage'

export default function SignedOut() {
  return (
    <Routes>
      <Route index element={<LandingPage />} />
      <Route path="/entrar" element={<LoginPage />} />
      <Route path="/cadastro" element={<RegisterPage />} />
      <Route path="*" element={<Navigate to="/entrar" replace />} />
    </Routes>
  )
}
