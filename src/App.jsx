import { useState } from 'react'
import { Wallet, Users, Download } from 'lucide-react'
import Nama from './pages/Nama.jsx'
import Kas from './pages/Kas.jsx'
import Unduh from './pages/Unduh.jsx'
import MenuLainnya from './components/MenuLainnya.jsx'
import RiwayatPanel from './components/RiwayatPanel.jsx'
import { useTema } from './lib/theme.js'

const VERSI = 'v2.26'

const TAB = [
  { id: 'kas', label: 'Kas', Ikon: Wallet },
  { id: 'nama', label: 'Nama', Ikon: Users },
  { id: 'unduh', label: 'Unduh', Ikon: Download },
]

export default function App() {
  useTema()
  const [tab, setTab] = useState('kas')
  const [menu, setMenu] = useState(false)
  const [riwayat, setRiwayat] = useState(false)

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
              className={`flex items-center gap-1.5 rounded-t-xl px-3.5 text-sm ${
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
        <span className="ml-auto self-center text-[11px] font-medium text-[var(--muted)]">{VERSI}</span>
        <button
          type="button"
          onClick={() => setMenu(true)}
          aria-label="Menu lainnya"
          aria-haspopup="menu"
          className="flex h-[34px] w-10 items-center justify-center text-[var(--muted)] hover:text-[var(--text)]"
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="5" cy="12" r="1.7" />
            <circle cx="12" cy="12" r="1.7" />
            <circle cx="19" cy="12" r="1.7" />
          </svg>
        </button>
      </div>
      <div hidden={tab !== 'kas'}>
        <Kas aktif={tab === 'kas'} />
      </div>
      <div hidden={tab !== 'nama'} className="tab-nama">
        <Nama />
      </div>
      <div hidden={tab !== 'unduh'}>
        <Unduh aktif={tab === 'unduh'} />
      </div>
      <MenuLainnya buka={menu} onTutup={() => setMenu(false)} versi={VERSI} onRiwayat={() => setRiwayat(true)} />
      <RiwayatPanel buka={riwayat} onTutup={() => setRiwayat(false)} />
    </div>
  )
}
