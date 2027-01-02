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

const TIME_ZONE = 'America/Sao_Paulo'
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE })
const time = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
})

/** Dia do calendário em São Paulo, "2027-03-01". */
export const dayOf = (instant: string | Date) => calendar.format(new Date(instant))

export const formatTime = (iso: string) => time.format(new Date(iso))

/** "Hoje", "Ontem" ou o dia por extenso; o ano só aparece quando não é o atual. */
export function dayLabel(day: string, now = new Date()): string {
  const today = dayOf(now)
  const midnight = (key: string) => Date.parse(`${key}T00:00:00Z`)
  const age = (midnight(today) - midnight(day)) / 86_400_000
  if (age === 0) return 'Hoje'
  if (age === 1) return 'Ontem'
  const text = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  }).format(midnight(day))
  return text[0]!.toUpperCase() + text.slice(1)
}
