import { useEffect, useRef, useState } from 'react'

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let loading: Promise<TurnstileApi> | null = null

/** O script da Cloudflare só é pedido quando o cadastro usa o Turnstile. */
function loadTurnstile(): Promise<TurnstileApi> {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => {
      loading = null // a próxima visita tenta de novo
      script.remove()
      reject(new Error('turnstile did not load'))
    }
    script.src = SCRIPT
    script.async = true
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail())
    script.onerror = fail
    document.head.append(script)
  })
  return loading
}

interface Props {
  siteKey: string
  /** Recebe o token, ou vazio quando ele deixa de valer. Precisa ser estável. */
  onToken: (token: string) => void
}

export function Turnstile({ siteKey, onToken }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let widget: string | undefined
    let gone = false
    loadTurnstile()
      .then((turnstile) => {
        if (gone || !box.current) return
        widget = turnstile.render(box.current, {
          sitekey: siteKey,
          language: 'pt-br',
          theme: 'light',
          size: 'flexible',
          // O token segue pelo estado; um campo oculto seria recusado pela API.
          'response-field': false,
          callback: onToken,
          'expired-callback': () => onToken(''),
          'error-callback': () => onToken(''),
        })
      })
      .catch(() => setFailed(true))
    return () => {
      gone = true
      if (widget) window.turnstile?.remove(widget)
    }
  }, [siteKey, onToken])

  if (failed) {
    return (
      <p role="alert" className="text-danger">
        A verificação anti-robô não carregou. Recarregue a página.
      </p>
    )
  }
  return <div ref={box} />
}
