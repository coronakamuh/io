import { useState } from 'react'
import { Wallet, Users } from 'lucide-react'
import Nama from './pages/Nama.jsx'
import Kas from './pages/Kas.jsx'
import { useTema } from './lib/theme.js'

const VERSI = 'v1.2'

const TAB = [
  { id: 'kas', label: 'Kas', Ikon: Wallet },
  { id: 'nama', label: 'Nama', Ikon: Users },
]

export default function App() {
  const [tema, setTema] = useTema()
  const [tab, setTab] = useState('kas')

  return (
    <div className="min-h-screen">
      {/* Header halaman Nama menempel di bawah bilah tab (tinggi 2,5rem). */}
      <style>{'.tab-nama header.sticky{top:2.5rem}'}</style>
      <div role="tablist" className="sticky top-0 z-30 flex h-10 items-end gap-0.5 bg-[var(--navy-soft)] px-2 pt-1.5">
        {TAB.map(({ id, label, Ikon }) => {
          const aktif = tab === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={aktif}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 rounded-t-xl px-4 text-sm ${
                aktif
                  ? 'h-[34px] bg-[var(--bg)] font-bold text-[var(--navy)]'
                  : 'h-[30px] bg-[var(--card)]/40 font-medium text-[var(--muted)] hover:bg-[var(--card)]/70'
              }`}
            >
              <Ikon size={16} />
              {label}
            </button>
          )
        })}
        <span className="ml-auto self-center pr-2 text-xs text-[var(--muted)]">Lot Undian {VERSI}</span>
      </div>
      <div hidden={tab !== 'kas'}>
        <Kas aktif={tab === 'kas'} />
      </div>
      <div hidden={tab !== 'nama'} className="tab-nama">
        <Nama tema={tema} setTema={setTema} />
      </div>
    </div>
  )
}
