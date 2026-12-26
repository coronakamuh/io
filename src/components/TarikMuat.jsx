import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'

// Tarik layar ke bawah dari paling atas untuk memuat ulang (aplikasi terpasang/APK tidak punya ini bawaan).
const AMBANG = 90

export default function TarikMuat() {
  const [tarik, setTarik] = useState(0)
  const [muat, setMuat] = useState(false)
  const awal = useRef(null)
  const nilai = useRef(0)

  useEffect(() => {
    const mulai = (e) => {
      awal.current = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null
      nilai.current = 0
    }
    const gerak = (e) => {
      if (awal.current == null) return
      const dy = e.touches[0].clientY - awal.current
      if (dy <= 0 || window.scrollY > 0) {
        nilai.current = 0
        setTarik(0)
        return
      }
      nilai.current = Math.min(dy * 0.5, AMBANG + 20)
      setTarik(nilai.current)
    }
    const selesai = () => {
      if (awal.current == null) return
      awal.current = null
      if (nilai.current >= AMBANG * 0.75) {
        setMuat(true)
        setTimeout(() => window.location.reload(), 250)
      } else setTarik(0)
    }
    window.addEventListener('touchstart', mulai, { passive: true })
    window.addEventListener('touchmove', gerak, { passive: true })
    window.addEventListener('touchend', selesai)
    return () => {
      window.removeEventListener('touchstart', mulai)
      window.removeEventListener('touchmove', gerak)
      window.removeEventListener('touchend', selesai)
    }
  }, [])

  if (!tarik && !muat) return null
  const y = muat ? 50 : tarik
  return (
    <div className="pointer-events-none fixed left-0 right-0 top-0 z-[100] flex justify-center" style={{ transform: `translateY(${y - 40}px)` }}>
      <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] bg-white shadow-md">
        <RefreshCw size={16} className={muat ? 'animate-spin' : ''} style={{ transform: muat ? undefined : `rotate(${tarik * 4}deg)` }} />
      </div>
    </div>
  )
}
