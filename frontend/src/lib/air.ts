/** Um empurrão no ar, em pixels da janela e pixels por segundo. `smoke` é fumaça nova, de 0 a 1. */
export interface Gust {
  x: number
  y: number
  dx: number
  dy: number
  radius: number
  smoke: number
}

interface Air {
  /** Dentro do sistema: a fumaça assenta sozinha quando ninguém mexe. */
  calm: boolean
  paused: boolean
}

/** Empurrões por quadro que a simulação aceita. */
export const MAX_GUSTS = 16

let air: Air = { calm: true, paused: false }
let gusts: Gust[] = []
const watchers = new Set<() => void>()
const tell = () => watchers.forEach((watcher) => watcher())

/** Objetos e ponteiro chamam aqui; a fumaça, se existir, recolhe no próximo quadro. */
export function pushAir(gust: Gust) {
  if (air.paused) return
  gusts.push(gust)
  if (gusts.length > MAX_GUSTS) gusts.shift()
  tell()
}

export function drainAir() {
  const taken = gusts
  gusts = []
  return taken
}

export function configureAir(change: Partial<Air>) {
  air = { ...air, ...change }
  tell()
}

export const readAir = () => air

export function watchAir(watcher: () => void) {
  watchers.add(watcher)
  return () => {
    watchers.delete(watcher)
  }
}
