import { useEffect } from 'react'
import { History, Check } from 'lucide-react'

const URUT_TEMA = ['terang', 'gelap', 'neo-putih', 'neo-hitam', 'sistem']
const LABEL_TEMA = { terang: 'Terang', gelap: 'Gelap', 'neo-putih': 'Neo putih', 'neo-hitam': 'Neo hitam', sistem: 'Sistem' }

// Menu titik tiga: riwayat perubahan, pilihan tema, nomor versi.
export default function MenuLainnya({ buka, onTutup, tema, setTema, versi, onRiwayat }) {
  useEffect(() => {
    if (!buka) return
    const onKey = (e) => e.key === 'Escape' && onTutup()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [buka, onTutup])

  if (!buka) return null
  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/35" onClick={onTutup} />
      <div
        role="menu"
        className="fixed right-2.5 top-[50px] z-50 w-64 rounded-2xl border border-[var(--line)] bg-[var(--card)] py-1.5 text-sm text-[var(--text)] shadow-xl"
      >
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onTutup()
            onRiwayat()
          }}
          className="flex h-11 w-full items-center gap-3 px-3.5 text-left hover:bg-[var(--navy-soft)]"
        >
          <History size={18} /> Riwayat perubahan
        </button>
        <div className="my-1 h-px bg-[var(--line)]" />
        <p className="px-3.5 pb-1 pt-1.5 text-xs font-semibold uppercase text-[var(--muted)]">Tema</p>
        {URUT_TEMA.map((t) => (
          <button
            key={t}
            type="button"
            role="menuitemradio"
            aria-checked={tema === t}
            onClick={() => setTema(t)}
            className={`flex h-10 w-full items-center gap-3 px-3.5 text-left hover:bg-[var(--navy-soft)] ${tema === t ? 'font-semibold text-[var(--navy)]' : ''}`}
          >
            <span className="flex-1">{LABEL_TEMA[t]}</span>
            {tema === t && <Check size={16} />}
          </button>
        ))}
        <div className="my-1 h-px bg-[var(--line)]" />
        <p className="px-3.5 pb-1.5 pt-1.5 text-xs text-[var(--muted)]">Lot Undian {versi}</p>
      </div>
    </>
  )
}
