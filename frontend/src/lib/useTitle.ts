import { useEffect } from 'react'

/** Título da aba por tela: ajuda a se localizar e é o que o leitor de tela anuncia. */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} - StockPulse`
  }, [title])
}
