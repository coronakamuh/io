import { useEffect, useState } from 'react'

// Menangkap kejadian "beforeinstallprompt" (Chrome/Edge/Android) sejak aplikasi dimuat.
let tunda = null
const pendengar = new Set()
const kabari = () => pendengar.forEach((f) => f(Boolean(tunda)))

export function mulaiPasang() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    tunda = e
    kabari()
  })
  window.addEventListener('appinstalled', () => {
    tunda = null
    kabari()
  })
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
    })
  }
}

export function usePasang() {
  const [bisa, setBisa] = useState(Boolean(tunda))
  useEffect(() => {
    pendengar.add(setBisa)
    setBisa(Boolean(tunda))
    return () => pendengar.delete(setBisa)
  }, [])
  const pasang = async () => {
    if (!tunda) return
    tunda.prompt()
    try {
      await tunda.userChoice
    } catch {
      /* diabaikan */
    }
    tunda = null
    kabari()
  }
  return [bisa, pasang]
}
