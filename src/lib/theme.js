import { useEffect } from 'react'

// Hanya satu tema: Neo putih.
export function useTema() {
  useEffect(() => {
    const root = document.documentElement
    root.classList.remove('dark', 'neo-hitam')
    root.classList.add('neo', 'neo-putih')
    try {
      localStorage.removeItem('lot-undian-tema')
    } catch {
      /* penyimpanan tidak tersedia */
    }
  }, [])
  return ['neo-putih', () => {}]
}
