import { useState } from 'react'

// Kolom ketik nama penerima dengan saran nama yang awalannya sama. Nama tetap harus ada di daftar.
export default function InputPenerima({ nilai, pilihan, sudahDapat, onUbah, className }) {
  const [buka, setBuka] = useState(false)
  const cari = nilai.trim().toLowerCase()
  const saran = pilihan.filter((n) => n.toLowerCase().startsWith(cari))

  const pilih = (n) => {
    onUbah(n)
    setBuka(false)
  }
  const ketik = (teks) => {
    // Ketikan yang sama persis dengan satu nama (beda huruf besar/kecil) langsung dianggap terpilih.
    const pas = pilihan.find((n) => n.toLowerCase() === teks.trim().toLowerCase())
    onUbah(pas && !teks.endsWith(' ') ? pas : teks)
    setBuka(true)
  }

  return (
    <div>
      <input
        type="text"
        aria-label="Penerima arisan"
        autoComplete="off"
        placeholder="Ketik nama"
        value={nilai}
        onChange={(e) => ketik(e.target.value)}
        onFocus={(e) => {
          e.target.select()
          setBuka(true)
        }}
        onClick={() => setBuka(true)}
        onBlur={() => setBuka(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setBuka(false)
          if (e.key === 'Enter' && buka && saran.length) {
            e.preventDefault()
            pilih(saran.includes(nilai) ? nilai : saran[0])
          }
        }}
        className={className}
      />
      {buka && (
        <ul className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-[var(--line)] bg-[var(--card)] text-sm text-[var(--text)]">
          {saran.map((n) => (
            <li key={n}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pilih(n)}
                className="block w-full px-3 py-2 text-left hover:bg-[var(--navy-soft)]"
              >
                {sudahDapat.has(n) ? `${n} (sudah dapat)` : n}
              </button>
            </li>
          ))}
          {saran.length === 0 && <li className="px-3 py-2 text-[var(--muted)]">Nama tidak ada di daftar</li>}
        </ul>
      )}
    </div>
  )
}
