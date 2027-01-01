const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const formatMoney = (value: string) => reais.format(Number(value))

/** "1.234,50" e "1234.50" viram "1234.50"; "1.500" são mil e quinhentos. A API valida o número. */
export function parseMoney(text: string): string {
  const value = text.trim()
  if (!value) return '0'
  if (value.includes(',')) return value.replaceAll('.', '').replace(',', '.')
  return /^\d{1,3}(\.\d{3})+$/.test(value) ? value.replaceAll('.', '') : value
}

export const toMoneyInput = (value: string) => value.replace('.', ',')
