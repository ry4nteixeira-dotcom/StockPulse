import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'uma-senha-bem-longa'
const OWN_PASSWORD = 'a-senha-que-eu-escolhi'

const nav = (page: Page) => page.getByRole('navigation', { name: 'Principal' })
const open = (page: Page, name: string) => nav(page).getByRole('link', { name, exact: true }).click()
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

async function move(page: Page, kind: 'Entrada' | 'Saída' | 'Ajuste', quantity: string) {
  await page.getByRole('button', { name: 'Movimentar' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: kind }).check()
  await dialog.getByLabel(kind === 'Ajuste' ? 'Quantidade contada' : 'Quantidade').fill(quantity)
  await dialog.getByLabel('Justificativa').fill(`Conferência de ${kind.toLowerCase()}`)
  return dialog
}

test('a company registers, moves stock and brings in an operator', async ({ page }) => {
  const stamp = Date.now()
  const admin = `dona${stamp}@example.com`
  const operator = `op${stamp}@example.com`

  await page.goto('/cadastro')
  await page.getByLabel('Nome da empresa').fill('Mercearia Alfa')
  await page.getByLabel('Seu nome').fill('Ana Souza')
  await page.getByLabel('E-mail').fill(admin)
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(title(page, 'Seu estoque')).toBeVisible()

  await open(page, 'Usuários')
  await page.getByRole('button', { name: 'Novo usuário' }).click()
  await page.getByLabel('Nome').fill('Bruno Lima')
  await page.getByLabel('E-mail').fill(operator)
  await page.getByLabel('Senha inicial').fill(PASSWORD)
  await page.getByRole('button', { name: 'Criar usuário' }).click()
  await expect(page.getByText('Bruno Lima já pode entrar.')).toBeVisible()

  await open(page, 'Produtos')
  await page.getByRole('button', { name: 'Novo produto' }).click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Nome').fill('Fita isolante 20 m')
  await form.getByLabel('SKU').fill('fit-20')
  await form.getByLabel('Estoque mínimo').fill('10')
  await form.getByLabel('Custo (R$)').fill('1.500')
  await form.getByRole('button', { name: 'Cadastrar produto' }).click()
  await page.getByRole('link', { name: 'Fita isolante 20 m' }).click()
  await expect(page.getByText('R$ 1.500,00')).toBeVisible()

  await (await move(page, 'Entrada', '30')).getByRole('button', { name: 'Registrar entrada' }).click()
  await expect(page.getByText('Saldo: 30.')).toBeVisible()
  await (await move(page, 'Saída', '25')).getByRole('button', { name: 'Registrar saída' }).click()
  await expect(page.getByText('Saldo: 5.')).toBeVisible()
  await expect(page.getByText('Repor 5')).toBeVisible()

  // Saída maior que o saldo: a tela não deixa enviar.
  const tooMuch = await move(page, 'Saída', '10')
  await expect(tooMuch.getByText('A saída é maior que o saldo.')).toBeVisible()
  await expect(tooMuch.getByRole('button', { name: 'Registrar saída' })).toBeDisabled()
  await tooMuch.getByRole('button', { name: 'Fechar' }).click()

  await (await move(page, 'Ajuste', '8')).getByRole('button', { name: 'Registrar ajuste' }).click()
  await expect(page.getByText('Saldo: 8.')).toBeVisible()

  // 8 unidades a R$ 1.500,00 cada.
  await open(page, 'Início')
  await expect(page.getByText(/R\$\s12\.000,00 em estoque/)).toBeVisible()

  // O mesmo pedido enviado duas vezes registra uma movimentação só.
  const [product] = (await (await page.request.get('/api/v1/products')).json()).items
  const key = crypto.randomUUID()
  const send = () =>
    page.request.post('/api/v1/movements/in', {
      headers: { Origin: new URL(page.url()).origin, 'Idempotency-Key': key },
      data: { product_id: product.id, quantity: 1, reason: 'Envio repetido' },
    })
  const copies = await Promise.all([send(), send()])
  const ids = await Promise.all(copies.map(async (copy) => (await copy.json()).id))
  expect(ids[0]).toBe(ids[1])

  await open(page, 'Auditoria')
  await expect(page.getByRole('listitem').filter({ hasText: 'Ajustou o estoque' })).toBeVisible()

  // O operador troca a senha inicial e não vê o que é de administrador.
  await page.getByRole('button', { name: 'Sair' }).click()
  await signIn(page, operator, PASSWORD)
  await expect(title(page, 'Escolha a sua senha')).toBeVisible()
  expect((await page.request.get('/api/v1/products')).status()).toBe(403)
  await page.getByLabel('Senha recebida').fill(PASSWORD)
  await page.getByLabel('Nova senha').fill(OWN_PASSWORD)
  await page.getByRole('button', { name: 'Trocar senha' }).click()
  await expect(title(page, 'Seu estoque')).toBeVisible()
  await expect(nav(page).getByRole('link', { name: 'Usuários' })).toHaveCount(0)
  expect((await page.request.get('/api/v1/users')).status()).toBe(403)
})
