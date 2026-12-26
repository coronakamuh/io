import { useState } from 'react'
import { Wallet, Users, Download } from 'lucide-react'
import Nama from './pages/Nama.jsx'
import Kas from './pages/Kas.jsx'
import Unduh from './pages/Unduh.jsx'
import MenuLainnya from './components/MenuLainnya.jsx'
import BannerPasang from './components/BannerPasang.jsx'
import RiwayatPanel from './components/RiwayatPanel.jsx'
import Login from './pages/Login.jsx'
import TarikMuat from './components/TarikMuat.jsx'
import { useTema } from './lib/theme.js'
import { useSesi, keluar } from './lib/sesi.js'

const VERSI = 'v2.69'

const TAB = [
  { id: 'kas', label: 'Kas', Ikon: Wallet },
  { id: 'nama', label: 'Nama', Ikon: Users },
  { id: 'unduh', label: 'Unduh', Ikon: Download },
]

export default function App() {
  useTema()
  const sesi = useSesi()
  if (sesi === undefined) return <div className="min-h-screen" />
  if (!sesi) return <Login versi={VERSI} />
  return (
    <>
      <TarikMuat />
      <Aplikasi />
    </>
  )
}

function Aplikasi() {
  const [tab, setTab] = useState('kas')
  const [menu, setMenu] = useState(false)
  const [riwayat, setRiwayat] = useState(false)

  return (
    <div className="min-h-screen">
      {/* Header halaman Nama menempel di bawah bilah tab (tinggi 3rem). */}
      <style>{'.tab-nama header.sticky{top:3rem}'}</style>
      {/* Batang gulir halaman disembunyikan; halaman tetap bisa digulir. */}
      <style>{'html{scrollbar-width:none}html::-webkit-scrollbar{display:none}'}</style>
      <div role="tablist" className="bilah-tab sticky top-0 z-30 flex h-12 items-center bg-[var(--bg)] px-2.5">
        <div className="wadah-tab">
        {TAB.map(({ id, label, Ikon }) => {
            const aktif = tab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={aktif}
                onClick={() => setTab(id)}
                className={`butir-tab ${aktif ? 'aktif' : ''}`}
              >
                <Ikon size={15} />
                {label}
              </button>
            )
          })}
        </div>
        <span className="ml-auto mr-1 self-center rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--muted)]">{VERSI}</span>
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
        <Kas aktif={tab === 'kas'} keUnduh={() => { setTab('unduh'); window.scrollTo(0, 0) }} />
      </div>
      <div hidden={tab !== 'nama'} className="tab-nama">
        <Nama />
      </div>
      <div hidden={tab !== 'unduh'}>
        <Unduh aktif={tab === 'unduh'} />
      </div>
      <BannerPasang />
      <MenuLainnya buka={menu} onTutup={() => setMenu(false)} versi={VERSI} onRiwayat={() => setRiwayat(true)} onKeluar={keluar} />
      <RiwayatPanel buka={riwayat} onTutup={() => setRiwayat(false)} />
    </div>
  )
}
