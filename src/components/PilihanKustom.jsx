import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import Pop from './Pop.jsx'

// Pilihan (pengganti <select> bawaan browser). opsi: [{ nilai, label, catatan? }]
export default function PilihanKustom({ nilai, opsi, onUbah, placeholder = 'Pilih', cari = false, ringkas = false, lebar }) {
  const [buka, setBuka] = useState(false)
  const [kata, setKata] = useState('')
  const tombol = useRef(null)
  const terpilih = useRef(null)
  const dipilih = opsi.find((o) => o.nilai === nilai)

  const tampil = useMemo(() => {
    const k = kata.trim().toLowerCase()
    return k ? opsi.filter((o) => o.label.toLowerCase().includes(k)) : opsi
  }, [opsi, kata])

  useEffect(() => {
    if (buka) {
      setKata('')
      setTimeout(() => terpilih.current?.scrollIntoView({ block: 'center' }), 0)
    }
  }, [buka])

  return (
    <>
      <button
        ref={tombol}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={buka}
        onClick={() => setBuka((b) => !b)}
        className={`kotak-pilih ${ringkas ? 'ringkas' : ''}`}
      >
        <span className={`min-w-0 flex-1 truncate text-left ${dipilih ? '' : 'text-[var(--muted)]'}`}>{dipilih ? dipilih.label : placeholder}</span>
        <ChevronDown size={16} className="shrink-0 text-[var(--muted)]" />
      </button>
      <Pop jangkar={tombol} buka={buka} onTutup={() => setBuka(false)} lebar={lebar} label={placeholder}>
        {cari && (
          <div className="sticky top-0 border-b border-black/10 bg-white p-2">
            <div className="flex items-center gap-2 rounded-lg border border-black/15 px-2.5">
              <Search size={14} className="text-[var(--muted)]" />
              <input
                autoFocus
                value={kata}
                onChange={(e) => setKata(e.target.value)}
                placeholder="Cari nama…"
                className="h-9 w-full bg-transparent text-sm outline-none"
              />
            </div>
          </div>
        )}
        <ul role="listbox" className="py-1">
          {tampil.length === 0 && <li className="px-3 py-3 text-sm text-[var(--muted)]">Tidak ada yang cocok.</li>}
          {tampil.map((o) => {
            const aktif = o.nilai === nilai
            return (
              <li key={o.nilai} role="option" aria-selected={aktif} ref={aktif ? terpilih : null}>
                <button
                  type="button"
                  onClick={() => {
                    onUbah(o.nilai)
                    setBuka(false)
                  }}
                  className={`opsi-pop ${aktif ? 'aktif' : ''}`}
                >
                  <span className="flex-1 truncate text-left">{o.label}</span>
                  {o.catatan && <span className="text-xs text-[var(--muted)]">{o.catatan}</span>}
                  {aktif && <Check size={15} className="shrink-0" />}
                </button>
              </li>
            )
          })}
        </ul>
      </Pop>
    </>
  )
}
