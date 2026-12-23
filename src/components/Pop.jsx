import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

// Kotak melayang yang menempel pada pemicu. Dirender di body agar tidak terpotong tabel.
export default function Pop({ jangkar, buka, onTutup, lebar, tinggiMaks = 320, children, label }) {
  const kotak = useRef(null)
  const [gaya, setGaya] = useState(null)

  const hitung = () => {
    const a = jangkar.current?.getBoundingClientRect()
    if (!a) return
    const w = Math.min(lebar || a.width, window.innerWidth - 16)
    const kiri = Math.max(8, Math.min(a.left, window.innerWidth - w - 8))
    const bawah = window.innerHeight - a.bottom - 8
    const atas = a.top - 8
    const h = kotak.current?.offsetHeight || tinggiMaks
    const diAtas = bawah < Math.min(h, tinggiMaks) && atas > bawah
    setGaya({
      position: 'fixed',
      left: kiri,
      width: w,
      maxHeight: Math.max(160, Math.min(tinggiMaks, diAtas ? atas : bawah)),
      ...(diAtas ? { bottom: window.innerHeight - a.top + 4 } : { top: a.bottom + 4 }),
    })
  }

  useLayoutEffect(() => {
    if (buka) hitung()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buka])

  useEffect(() => {
    if (!buka) return
    const luar = (e) => {
      if (kotak.current?.contains(e.target) || jangkar.current?.contains(e.target)) return
      // klik di kotak melayang lain (misalnya pilihan bulan di dalam kalender) bukan klik luar
      if (e.target.closest?.('.menu-pop') && !kotak.current?.closest?.('.menu-pop')) return
      onTutup()
    }
    const key = (e) => e.key === 'Escape' && onTutup()
    const ulang = (e) => {
      if (kotak.current?.contains(e.target)) return
      hitung()
    }
    document.addEventListener('mousedown', luar)
    document.addEventListener('touchstart', luar)
    window.addEventListener('keydown', key)
    window.addEventListener('resize', ulang)
    window.addEventListener('scroll', ulang, true)
    return () => {
      document.removeEventListener('mousedown', luar)
      document.removeEventListener('touchstart', luar)
      window.removeEventListener('keydown', key)
      window.removeEventListener('resize', ulang)
      window.removeEventListener('scroll', ulang, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buka])

  if (!buka) return null
  return createPortal(
    <div ref={kotak} role="dialog" aria-label={label} style={{ zIndex: 60, ...(gaya || { visibility: 'hidden', position: 'fixed' }) }} className="menu-pop overflow-auto">
      {children}
    </div>,
    document.body,
  )
}
