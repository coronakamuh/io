import { useEffect, useRef, useState } from 'react'

const LAMA = 250 // milidetik, samakan dengan .geser di index.css

// Baris tabel yang isinya meluncur turun saat dibuka dan naik saat ditutup.
export default function BarisGeser({ buka, kolom, className = '', children }) {
  const [ada, setAda] = useState(false)
  const [turun, setTurun] = useState(false)
  const [selesai, setSelesai] = useState(false)
  const isi = useRef(children)
  if (buka) isi.current = children // saat menutup, tampilkan isi terakhir

  useEffect(() => {
    let bingkai
    let waktu
    setSelesai(false)
    if (buka) {
      setAda(true)
      bingkai = requestAnimationFrame(() => {
        bingkai = requestAnimationFrame(() => setTurun(true))
      })
      waktu = setTimeout(() => setSelesai(true), LAMA + 50)
    } else {
      setTurun(false)
      waktu = setTimeout(() => setAda(false), LAMA)
    }
    return () => {
      cancelAnimationFrame(bingkai)
      clearTimeout(waktu)
    }
  }, [buka])

  if (!buka && !ada) return null

  return (
    <tr>
      <td colSpan={kolom} className={`p-0 ${className}`}>
        <div className={`geser ${turun ? 'geser-turun' : ''} ${buka ? '' : 'pointer-events-none'}`}>
          {/* overflow dibuka setelah animasi selesai supaya kalender tidak terpotong */}
          <div className={selesai ? '' : 'overflow-hidden'}>{isi.current}</div>
        </div>
      </td>
    </tr>
  )
}
