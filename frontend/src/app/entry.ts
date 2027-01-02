const SIGNED = 'stockpulse:signed-in'
const PUBLIC = ['/', '/entrar', '/cadastro']

/**
 * Só diz se este navegador já entrou antes, para escolher a primeira tela sem esperar o servidor.
 * Quem decide o acesso é a API, pela sessão.
 */
export function hadSession() {
  try {
    return localStorage.getItem(SIGNED) !== null
  } catch {
    return false
  }
}

export function rememberSession(signed: boolean) {
  try {
    if (signed) localStorage.setItem(SIGNED, '1')
    else localStorage.removeItem(SIGNED)
  } catch {
    // Armazenamento bloqueado: a tela só espera a resposta do servidor.
  }
}

/** Visitante numa página pública vê a tela na hora, mesmo com o servidor ainda acordando. */
export const opensWithoutSession = (path: string, signed: boolean) =>
  !signed && PUBLIC.includes(path)
