const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const formatMoney = (value: string) => reais.format(Number(value))

/** "1.234,50" e "1234.50" viram "1234.50". Quem valida o número é a API. */
export function parseMoney(text: string): string {
  const value = text.trim()
  if (!value) return '0'
  return value.includes(',') ? value.replaceAll('.', '').replace(',', '.') : value
}

export const toMoneyInput = (value: string) => value.replace('.', ',')
