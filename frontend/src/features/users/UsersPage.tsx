import { useState } from 'react'

import { Button } from '../../components/Button'
import { LoadError, Loading, Success } from '../../components/Feedback'
import { Page } from '../../components/Page'
import { Pagination } from '../../components/Pagination'
import { ROLE_LABELS, useUsers, type Account } from './api'
import { EditUserDialog, NewUserDialog, ResetPasswordDialog } from './UserDialogs'

type Open = { kind: 'new' } | { kind: 'edit' | 'password'; user: Account } | null

export function UsersPage({ currentUserId }: { currentUserId: string }) {
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<Open>(null)
  const [message, setMessage] = useState('')
  const users = useUsers(page)

  const show = (next: Open) => {
    setMessage('')
    setOpen(next)
  }
  const close = () => setOpen(null)
  const done = (text: string) => {
    close()
    setMessage(text)
  }

  return (
    <Page title="Usuários" actions={<Button onClick={() => show({ kind: 'new' })}>Novo usuário</Button>}>
      <Success message={message} />
      {users.isPending && <Loading />}
      {users.isError && <LoadError error={users.error} onRetry={() => void users.refetch()} />}
      {users.data && (
        <>
          <ul className="divide-y divide-ink/15 bg-sheet">
            {users.data.items.map((user) => (
              <li
                key={user.id}
                className="grid gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_9rem_15rem] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-medium wrap-anywhere">
                    {user.name}
                    {user.id === currentUserId && <span className="font-normal"> (você)</span>}
                  </p>
                  <p className="truncate text-sm text-ink/75">{user.email}</p>
                </div>
                <p>
                  {ROLE_LABELS[user.role]}
                  {!user.is_active && <span className="block text-danger">Desativado</span>}
                </p>
                <div className="flex flex-wrap gap-1">
                  <Button variant="quiet" onClick={() => show({ kind: 'edit', user })}>
                    Editar<span className="sr-only"> {user.name}</span>
                  </Button>
                  {user.id !== currentUserId && (
                    <Button variant="quiet" onClick={() => show({ kind: 'password', user })}>
                      Redefinir senha<span className="sr-only"> de {user.name}</span>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <Pagination
            page={page}
            pageSize={users.data.page_size}
            total={users.data.total}
            onChange={setPage}
          />
        </>
      )}
      {open?.kind === 'new' && <NewUserDialog onClose={close} onDone={done} />}
      {open?.kind === 'edit' && <EditUserDialog user={open.user} onClose={close} onDone={done} />}
      {open?.kind === 'password' && (
        <ResetPasswordDialog user={open.user} onClose={close} onDone={done} />
      )}
    </Page>
  )
}
