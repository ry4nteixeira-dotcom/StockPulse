export interface Spring {
  value: number
  velocity: number
}

export interface SpringFeel {
  /** Segundos para chegar perto do alvo. */
  response: number
  /** 1 chega sem passar; menos que 1 passa um pouco e volta. */
  damping: number
}

const STEP = 1 / 120

/** Avança a mola. O alvo pode mudar a qualquer momento: ela segue da velocidade em que está. */
export function springStep(
  spring: Spring,
  target: number,
  dt: number,
  { response, damping }: SpringFeel,
) {
  const omega = (2 * Math.PI) / response
  // Quadro longo vira vários passos curtos; aba parada não acumula tempo.
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= STEP) {
    const step = Math.min(left, STEP)
    const pull = omega * omega * (target - spring.value) - 2 * damping * omega * spring.velocity
    spring.velocity += pull * step
    spring.value += spring.velocity * step
  }
  if (Math.abs(target - spring.value) < 0.01 && Math.abs(spring.velocity) < 0.05) {
    spring.value = target
    spring.velocity = 0
  }
}

export const atRest = (spring: Spring, target: number) =>
  spring.value === target && spring.velocity === 0
