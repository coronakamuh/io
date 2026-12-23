import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import Pop from './Pop.jsx'
import PilihanKustom from './PilihanKustom.jsx'
import { formatTanggal, hariIni, teksKeIso } from '../lib/kasApi.js'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const p2 = (x) => String(x).padStart(2, '0')

// Pemilih tanggal buatan sendiri (tanpa pustaka luar). Nilai: teks "dd-mm-yyyy" (sama seperti sebelumnya).
export default function PilihTanggal({ nilai, onUbah }) {
  const [buka, setBuka] = useState(false)
  const iso = teksKeIso(nilai || '')
  const awal = iso || hariIni()
  const [tahun, setTahun] = useState(Number(awal.slice(0, 4)))
  const [bulan, setBulan] = useState(Number(awal.slice(5, 7)) - 1)
  const tombol = useRef(null)

  useEffect(() => {
    if (!buka) return
    const [y, m] = (teksKeIso(nilai || '') || hariIni()).split('-').map(Number)
    setTahun(y)
    setBulan(m - 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buka])

  const sel = useMemo(() => {
    const geser = (new Date(Date.UTC(tahun, bulan, 1)).getUTCDay() + 6) % 7 // Senin = 0
    const jml = new Date(Date.UTC(tahun, bulan + 1, 0)).getUTCDate()
    return [...Array(geser).fill(null), ...Array.from({ length: jml }, (_, i) => i + 1)]
  }, [tahun, bulan])

  const geserBulan = (n) => {
    const t = new Date(Date.UTC(tahun, bulan + n, 1))
    setTahun(t.getUTCFullYear())
    setBulan(t.getUTCMonth())
  }
  const pilih = (d) => {
    onUbah(formatTanggal(`${tahun}-${p2(bulan + 1)}-${p2(d)}`))
    setBuka(false)
  }
  const sekarang = hariIni()
  const tombolPanah = 'panah-kal'
  const selek = 'select-kal'
  const tahunMin = Math.min(2020, tahun)
  const tahunMaks = Math.max(new Date().getFullYear() + 5, tahun)

  return (
    <div className="mt-1">
      <button
        ref={tombol}
        type="button"
        onClick={() => setBuka((b) => !b)}
        aria-haspopup="dialog"
        aria-expanded={buka}
        className="kotak-pilih"
      >
        <span className={`flex-1 text-left ${iso ? '' : 'text-[var(--muted)]'}`}>{iso ? nilai : 'Pilih tanggal'}</span>
        <CalendarDays size={16} className="text-[var(--muted)]" />
      </button>
      <Pop jangkar={tombol} buka={buka} onTutup={() => setBuka(false)} lebar={304} tinggiMaks={460} label="Pilih tanggal">
        <div className="p-3">
          <div className="mb-2 flex items-center gap-1">
            <button type="button" onClick={() => geserBulan(-1)} className={tombolPanah} aria-label="Bulan sebelumnya">
              <ChevronLeft size={18} />
            </button>
            <div className="flex flex-1 justify-center gap-1">
              <div className="w-[8.5rem]">
                <PilihanKustom ringkas nilai={bulan} opsi={BULAN.map((n, i) => ({ nilai: i, label: n }))} onUbah={setBulan} />
              </div>
              <div className="w-[5.5rem]">
                <PilihanKustom ringkas nilai={tahun} opsi={Array.from({ length: tahunMaks - tahunMin + 1 }, (_, i) => ({ nilai: tahunMin + i, label: String(tahunMin + i) }))} onUbah={setTahun} />
              </div>
            </div>
            <button type="button" onClick={() => geserBulan(1)} className={tombolPanah} aria-label="Bulan berikutnya">
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
            {HARI.map((h) => (
              <div key={h} className="py-1 font-medium text-[var(--muted)]">
                {h}
              </div>
            ))}
            {sel.map((d, i) => {
              if (!d) return <div key={`k${i}`} />
              const k = `${tahun}-${p2(bulan + 1)}-${p2(d)}`
              const terpilih = k === iso
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => pilih(d)}
                  className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm ${
                    terpilih
                      ? 'bg-[var(--navy)] font-semibold text-white'
                      : k === sekarang
                        ? 'border border-[var(--navy)] text-[var(--navy)] hover:bg-[var(--navy-soft)]'
                        : 'hover:bg-[var(--navy-soft)]'
                  }`}
                >
                  {d}
                </button>
              )
            })}
          </div>
          <div className="mt-2 flex justify-between border-t border-[var(--line)] pt-2 text-xs">
            <button type="button" onClick={() => onUbah(formatTanggal(sekarang)) || setBuka(false)} className="font-medium text-[var(--navy)]">
              Hari ini
            </button>
            <button type="button" onClick={() => setBuka(false)} className="text-[var(--muted)]">
              Tutup
            </button>
          </div>
        </div>
      </Pop>
    </div>
  )
}
