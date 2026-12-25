import { useState } from 'react'
import { Download, X } from 'lucide-react'
import { usePasang } from '../lib/pasang.js'

const KUNCI = 'lot-pasang-ditutup'
const sudahDitutup = () => {
  try {
    return localStorage.getItem(KUNCI) === '1'
  } catch {
    return false
  }
}

// Kartu ajakan "Pasang aplikasi" yang muncul di bawah layar saat browser mengizinkan pemasangan.
export default function BannerPasang() {
  const [bisa, pasang] = usePasang()
  const [tutup, setTutup] = useState(sudahDitutup)
  if (!bisa || tutup) return null
  const nanti = () => {
    try {
      localStorage.setItem(KUNCI, '1')
    } catch {
      /* penyimpanan tidak tersedia */
    }
    setTutup(true)
  }
  return (
    <div className="fixed inset-x-3 bottom-4 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-[var(--bg)] p-3 text-sm text-[var(--text)] shadow-[var(--neo-out)]">
      <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="h-10 w-10 object-contain" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-tight">Pasang aplikasi</p>
        <p className="text-xs text-[var(--muted)]">Buka langsung dari layar utama.</p>
      </div>
      <button type="button" onClick={pasang} className="flex h-9 items-center gap-1.5 rounded-xl bg-[var(--navy)] px-3 text-sm font-semibold text-white">
        <Download size={15} /> Pasang
      </button>
      <button type="button" onClick={nanti} aria-label="Nanti saja" className="grid h-8 w-8 place-items-center text-[var(--muted)]">
        <X size={16} />
      </button>
    </div>
  )
}
