import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { ErrorNotice } from '../../components/Feedback'
import { Field, SelectField } from '../../components/Field'
import { formValues } from '../../lib/form'
import { parseMoney, toMoneyInput } from '../../lib/money'
import {
  useCategories,
  useCreateProduct,
  useUpdateProduct,
  type NewProduct,
  type Product,
} from './api'

interface ProductDialogProps {
  /** Sem produto, o formulário cria um novo. */
  product?: Product
  onClose: () => void
  onDone: (message: string) => void
}

export function ProductDialog({ product, onClose, onDone }: ProductDialogProps) {
  const categories = useCategories()
  const create = useCreateProduct()
  const update = useUpdateProduct(product?.id ?? '')
  const pending = create.isPending || update.isPending

  const submit = (values: Record<string, string>) => {
    const data = {
      sku: values.sku,
      name: values.name,
      description: values.description,
      category_id: values.category_id || null,
      cost_price: parseMoney(values.cost_price ?? ''),
      min_stock: Number(values.min_stock || 0),
    } as NewProduct
    if (product) update.mutate(data, { onSuccess: () => onDone('Alterações salvas.') })
    else create.mutate(data, { onSuccess: () => onDone(`${data.name} cadastrado, com saldo 0.`) })
  }

  return (
    <Dialog title={product ? 'Editar produto' : 'Novo produto'} onClose={onClose}>
      {/* O seletor só é montado depois das categorias, para o valor atual não se perder. */}
      {categories.isPending ? (
        <p role="status">Carregando…</p>
      ) : (
        <form className="space-y-4" onSubmit={(event) => submit(formValues(event))}>
          <Field label="Nome" name="name" defaultValue={product?.name} minLength={2} maxLength={120} />
          <Field
            label="SKU"
            name="sku"
            defaultValue={product?.sku}
            maxLength={40}
            autoComplete="off"
            hint="Código do produto. Não pode repetir."
          />
          <SelectField label="Categoria" name="category_id" defaultValue={product?.category_id ?? ''}>
            <option value="">Sem categoria</option>
            {categories.data?.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Estoque mínimo"
              name="min_stock"
              type="number"
              inputMode="numeric"
              min={0}
              max={1_000_000_000}
              step={1}
              defaultValue={product?.min_stock ?? 0}
            />
            <Field
              label="Custo (R$)"
              name="cost_price"
              inputMode="decimal"
              required={false}
              maxLength={16}
              pattern="[0-9.]{1,13}(,[0-9]{1,2})?"
              defaultValue={product ? toMoneyInput(product.cost_price) : ''}
              placeholder="0,00"
            />
          </div>
          <Field
            label="Descrição (opcional)"
            name="description"
            required={false}
            maxLength={500}
            defaultValue={product?.description}
          />
          <ErrorNotice error={create.error ?? update.error} />
          <Button type="submit" disabled={pending}>
            {pending ? 'Salvando…' : product ? 'Salvar alterações' : 'Cadastrar produto'}
          </Button>
        </form>
      )}
    </Dialog>
  )
}
