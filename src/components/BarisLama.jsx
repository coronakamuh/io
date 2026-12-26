import { useEffect, useState } from 'react'
import { ChevronUp, ChevronDown } from 'lucide-react'

// Tabel hanya menampilkan 4 baris terbaru; tombol panah ini membuka/menutup baris yang lebih lama.
export const MAKS_BARIS = 4

// Mengatur baris lama: saat dibuka memudar masuk, saat ditutup memudar keluar lalu dilepas dari DOM.
export function useBarisLama(jumlah) {
  const [semua, setSemua] = useState(false)
  const [tampil, setTampil] = useState(false)
  useEffect(() => {
    if (semua) {
      setTampil(true)
      return undefined
    }
    const t = setTimeout(() => setTampil(false), 220)
    return () => clearTimeout(t)
  }, [semua])
  const awal = Math.max(0, jumlah - MAKS_BARIS)
  return {
    semua,
    setSemua,
    sembunyi: (i) => i < awal && !semua && !tampil,
    kelas: (i) => (i < awal ? (semua ? 'baris-masuk' : 'baris-keluar') : ''),
  }
}

export default function BarisLama({ jumlah, semua, setSemua, kolom }) {
  if (jumlah <= MAKS_BARIS) return null
  const label = semua ? 'Sembunyikan baris lama' : `Tampilkan ${jumlah - MAKS_BARIS} baris lama`
  return (
    <tr className="border-t border-[var(--line)]">
      <td colSpan={kolom} className="px-2 py-1 text-center">
        <button
          type="button"
          onClick={() => setSemua(!semua)}
          aria-label={label}
          aria-expanded={semua}
          title={label}
          className="tombol-lama inline-flex h-7 w-12 items-center justify-center rounded-full bg-black/[0.05] text-[var(--muted)] transition-colors hover:bg-black/[0.09] active:bg-black/[0.12]"
        >
          {semua ? <ChevronDown size={18} strokeWidth={2.25} /> : <ChevronUp size={18} strokeWidth={2.25} />}
        </button>
      </td>
    </tr>
  )
}
