const dateTime = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** A API guarda em UTC; a pessoa vê o horário de São Paulo. */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso)).replace(',', '')

/** "2027-03-01" vira "01/03". É um dia do calendário, não um instante. */
export const formatDay = (day: string) => day.slice(5).split('-').reverse().join('/')
