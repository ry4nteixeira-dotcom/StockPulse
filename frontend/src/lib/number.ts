const number = new Intl.NumberFormat('pt-BR')

export const formatNumber = (value: number) => number.format(value)
