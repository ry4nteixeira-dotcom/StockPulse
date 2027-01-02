import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter } from 'react-router'

import { ServerUnavailable } from '../components/ServerUnavailable'
import { Smoke } from '../components/Smoke'
import { NewPasswordPage } from '../features/auth/NewPasswordPage'
import { useSession } from '../features/auth/session'
import { hadSession, opensWithoutSession, rememberSession } from './entry'

const loadSignedIn = () => import('./SignedIn')
const loadSignedOut = () => import('./SignedOut')
const SignedIn = lazy(() => loadSignedIn().catch(outdated))
const SignedOut = lazy(() => loadSignedOut().catch(outdated))

/** Saiu versão nova com esta página aberta: o arquivo antigo sumiu, e recarregar pega o novo. */
function outdated(error: unknown): never | Promise<never> {
  const key = 'stockpulse:reloaded'
  const last = Number(sessionStorage.getItem(key))
  if (Date.now() - last < 60_000) throw error
  sessionStorage.setItem(key, String(Date.now()))
  location.reload()
  return new Promise(() => {})
}

// A parte provável começa a baixar já, junto com a pergunta sobre a sessão.
void (hadSession() ? loadSignedIn() : loadSignedOut()).catch(() => {})

export function App() {
  return (
    <>
      <Smoke />
      <Screens />
    </>
  )
}

const Connecting = () => (
  <p role="status" className="late px-6 py-16">
    Conectando ao servidor…
  </p>
)

function Screens() {
  const session = useSession()
  const me = session.data
  const [early] = useState(() => opensWithoutSession(location.pathname, hadSession()))

  useEffect(() => {
    if (me === undefined) return
    rememberSession(me !== null)
    // Quem está na página pública provavelmente vai entrar: deixa o sistema pronto.
    if (me === null) void loadSignedIn().catch(() => {})
  }, [me])

  if (me === undefined && !early) {
    // Só quando não há nada a mostrar: uma falha ao reconferir a sessão não pode
    // trocar a tela e apagar o que a pessoa está digitando.
    if (session.isLoadingError) {
      return <ServerUnavailable onRetry={() => void session.refetch()} />
    }
    return <Connecting />
  }
  if (me?.user.must_change_password) return <NewPasswordPage me={me} />
  return (
    <BrowserRouter>
      <Suspense fallback={<Connecting />}>{me ? <SignedIn me={me} /> : <SignedOut />}</Suspense>
    </BrowserRouter>
  )
}
