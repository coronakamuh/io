import { useEffect } from 'react'
import { History, Download, LogOut } from 'lucide-react'
import { usePasang } from '../lib/pasang.js'

// Menu titik tiga: riwayat perubahan, nomor versi.
export default function MenuLainnya({ buka, onTutup, versi, onRiwayat, onKeluar }) {
  const [bisaPasang, pasang] = usePasang()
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
        {bisaPasang && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onTutup()
              pasang()
            }}
            className="flex h-11 w-full items-center gap-3 px-3.5 text-left hover:bg-[var(--navy-soft)]"
          >
            <Download size={18} /> Pasang aplikasi
          </button>
        )}
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onTutup()
            onKeluar()
          }}
          className="flex h-11 w-full items-center gap-3 px-3.5 text-left hover:bg-[var(--navy-soft)]"
        >
          <LogOut size={18} /> Keluar
        </button>
        <div className="my-1 h-px bg-[var(--line)]" />
        <p className="px-3.5 pb-1.5 pt-1.5 text-xs text-[var(--muted)]">Lot Undian {versi}</p>
      </div>
    </>
  )
}
