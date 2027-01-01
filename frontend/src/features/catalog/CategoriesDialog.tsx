import { useState } from 'react'

import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { ErrorNotice, Loading, Success } from '../../components/Feedback'
import { Field } from '../../components/Field'
import { formValues } from '../../lib/form'
import { useCategories, useCreateCategory, useDeleteCategory, useRenameCategory } from './api'

export function CategoriesDialog({ onClose }: { onClose: () => void }) {
  const categories = useCategories()
  const create = useCreateCategory()
  const rename = useRenameCategory()
  const remove = useDeleteCategory()
  const [editing, setEditing] = useState<string | null>(null)

  // Só o erro da última ação fica na tela.
  const clear = () => {
    create.reset()
    rename.reset()
    remove.reset()
  }

  return (
    <Dialog title="Categorias" onClose={onClose}>
      <div className="space-y-4">
        {categories.isPending && <Loading />}
        <ErrorNotice error={categories.error ?? create.error ?? rename.error ?? remove.error} />
        <Success message={remove.isSuccess ? 'Categoria excluída.' : ''} />
        {categories.data?.length === 0 && <p>Nenhuma categoria ainda.</p>}
        <ul className="max-h-64 divide-y divide-ink/15 overflow-y-auto">
          {categories.data?.map((category) => (
            <li key={category.id} className="py-2">
              {editing === category.id ? (
                <form
                  className="flex items-end gap-2"
                  onSubmit={(event) => {
                    const name = formValues(event).name ?? ''
                    clear()
                    rename.mutate(
                      { id: category.id, name },
                      { onSuccess: () => setEditing(null) },
                    )
                  }}
                >
                  <Field
                    label={`Novo nome de ${category.name}`}
                    name="name"
                    defaultValue={category.name}
                    minLength={2}
                    maxLength={60}
                    autoFocus
                  />
                  <Button type="submit" disabled={rename.isPending}>
                    Salvar
                  </Button>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 wrap-anywhere">{category.name}</span>
                  <span className="flex">
                    <Button variant="quiet" onClick={() => setEditing(category.id)}>
                      Renomear<span className="sr-only"> {category.name}</span>
                    </Button>
                    <Button
                      variant="quiet"
                      disabled={remove.isPending}
                      onClick={() => {
                        clear()
                        remove.mutate(category.id)
                      }}
                    >
                      Excluir<span className="sr-only"> {category.name}</span>
                    </Button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            const form = event.currentTarget
            const name = formValues(event).name ?? ''
            clear()
            create.mutate(name, { onSuccess: () => form.reset() })
          }}
        >
          <div className="grow">
            <Field label="Nova categoria" name="name" minLength={2} maxLength={60} />
          </div>
          <Button type="submit" disabled={create.isPending}>
            Adicionar
          </Button>
        </form>
      </div>
    </Dialog>
  )
}
