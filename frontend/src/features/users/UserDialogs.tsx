import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { ErrorNotice } from '../../components/Feedback'
import { Field, SelectField } from '../../components/Field'
import { formValues } from '../../lib/form'
import {
  ROLE_LABELS,
  useCreateUser,
  useResetPassword,
  useUpdateUser,
  type Account,
  type NewUser,
  type UserChanges,
} from './api'

interface DialogProps {
  onClose: () => void
  onDone: (message: string) => void
}

function RoleField({ defaultValue }: { defaultValue: string }) {
  return (
    <SelectField
      label="Papel"
      name="role"
      defaultValue={defaultValue}
      hint="Operador consulta e registra entradas e saídas. Administrador faz tudo."
    >
      {Object.entries(ROLE_LABELS).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </SelectField>
  )
}

export function NewUserDialog({ onClose, onDone }: DialogProps) {
  const create = useCreateUser()
  return (
    <Dialog title="Novo usuário" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          const values = formValues(event) as NewUser
          create.mutate(values, { onSuccess: () => onDone(`${values.name} já pode entrar.`) })
        }}
      >
        <Field label="Nome" name="name" minLength={2} maxLength={100} autoComplete="off" />
        <Field label="E-mail" name="email" type="email" autoComplete="off" />
        <Field
          label="Senha inicial"
          name="password"
          type="password"
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          hint="De 12 a 128 caracteres. Entregue por um canal seguro; a pessoa troca no primeiro acesso."
        />
        <RoleField defaultValue="operator" />
        <ErrorNotice error={create.error} />
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? 'Criando…' : 'Criar usuário'}
        </Button>
      </form>
    </Dialog>
  )
}

export function EditUserDialog({ user, onClose, onDone }: DialogProps & { user: Account }) {
  const update = useUpdateUser(user.id)
  return (
    <Dialog title={`Editar ${user.name}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          const values = formValues(event)
          const changes = {
            name: values.name,
            role: values.role,
            is_active: values.status === 'active',
          } as UserChanges
          update.mutate(changes, { onSuccess: () => onDone('Alterações salvas.') })
        }}
      >
        <Field label="Nome" name="name" defaultValue={user.name} minLength={2} maxLength={100} />
        <RoleField defaultValue={user.role} />
        <SelectField
          label="Situação"
          name="status"
          defaultValue={user.is_active ? 'active' : 'inactive'}
          hint="Desativar encerra as sessões abertas dessa pessoa."
        >
          <option value="active">Ativo</option>
          <option value="inactive">Desativado</option>
        </SelectField>
        <ErrorNotice error={update.error} />
        <Button type="submit" disabled={update.isPending}>
          {update.isPending ? 'Salvando…' : 'Salvar alterações'}
        </Button>
      </form>
    </Dialog>
  )
}

export function ResetPasswordDialog({ user, onClose, onDone }: DialogProps & { user: Account }) {
  const reset = useResetPassword(user.id)
  return (
    <Dialog title={`Redefinir a senha de ${user.name}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          reset.mutate(formValues(event).password ?? '', {
            onSuccess: () => onDone(`Senha de ${user.name} redefinida.`),
          })
        }}
      >
        <Field
          label="Nova senha"
          name="password"
          type="password"
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          hint="De 12 a 128 caracteres. As sessões abertas são encerradas e a pessoa troca ao entrar."
        />
        <ErrorNotice error={reset.error} />
        <Button type="submit" disabled={reset.isPending}>
          {reset.isPending ? 'Redefinindo…' : 'Redefinir senha'}
        </Button>
      </form>
    </Dialog>
  )
}
