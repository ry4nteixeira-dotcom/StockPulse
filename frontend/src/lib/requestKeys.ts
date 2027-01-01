/** A mesma chave para o mesmo pedido: reenviar depois de uma falha não repete a operação. */
export function requestKeys(create: () => string = () => crypto.randomUUID()) {
  let last: { signature: string; key: string } | null = null
  return (request: unknown): string => {
    const signature = JSON.stringify(request)
    if (last?.signature !== signature) last = { signature, key: create() }
    return last.key
  }
}
