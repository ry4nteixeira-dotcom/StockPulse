const WINDOW = 12
/** Abaixo de uns 45 quadros por segundo o olho já percebe. */
const LATE = 0.022
const VERY_LATE = 0.045

/**
 * Mede o intervalo entre quadros e reduz a qualidade do desenho quando eles atrasam, para a
 * página não perder fluidez. Só desce: subir de novo faria a imagem oscilar.
 */
export function createPace(floor = 0.5) {
  let total = 0
  let count = 0
  const pace = {
    quality: 1,
    /** Recebe a duração do quadro, em segundos, e diz se a qualidade mudou. */
    tick(seconds: number) {
      // Aba que estava em segundo plano não é lentidão.
      if (seconds > 0.3 || pace.quality <= floor) return false
      total += seconds
      if (++count < WINDOW) return false
      const average = total / count
      total = count = 0
      if (average < LATE) return false
      pace.quality = Math.max(floor, pace.quality * (average > VERY_LATE ? 0.6 : 0.8))
      return true
    },
  }
  return pace
}
