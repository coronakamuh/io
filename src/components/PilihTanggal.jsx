import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatTanggal, hariIni, teksKeIso } from '../lib/kasApi.js'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const p2 = (x) => String(x).padStart(2, '0')

// Pemilih tanggal buatan sendiri (tanpa pustaka luar). Nilai: teks "dd/mm/yyyy" (sama seperti sebelumnya).
export default function PilihTanggal({ nilai, onUbah }) {
  const [buka, setBuka] = useState(false)
  const iso = teksKeIso(nilai || '')
  const awal = iso || hariIni()
  const [tahun, setTahun] = useState(Number(awal.slice(0, 4)))
  const [bulan, setBulan] = useState(Number(awal.slice(5, 7)) - 1)
  const kotak = useRef(null)

  useEffect(() => {
    if (!buka) return
    const [y, m] = (teksKeIso(nilai || '') || hariIni()).split('-').map(Number)
    setTahun(y)
    setBulan(m - 1)
    const klikLuar = (e) => kotak.current && !kotak.current.contains(e.target) && setBuka(false)
    const onKey = (e) => e.key === 'Escape' && setBuka(false)
    document.addEventListener('mousedown', klikLuar)
    document.addEventListener('touchstart', klikLuar)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', klikLuar)
      document.removeEventListener('touchstart', klikLuar)
      window.removeEventListener('keydown', onKey)
    }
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
  const tombolPanah = 'grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--navy-soft)]'
  const selek = 'rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1 text-sm text-[var(--text)] outline-none'
  const tahunMin = Math.min(2020, tahun)
  const tahunMaks = Math.max(new Date().getFullYear() + 5, tahun)

  return (
    <div ref={kotak} className="relative mt-1">
      <button
        type="button"
        onClick={() => setBuka((b) => !b)}
        aria-haspopup="dialog"
        aria-expanded={buka}
        className="flex w-full items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-left text-sm text-[var(--text)] outline-none focus:border-[var(--navy)]"
      >
        <span className={iso ? '' : 'text-[var(--muted)]'}>{iso ? nilai : 'Pilih tanggal'}</span>
        <CalendarDays size={16} className="text-[var(--muted)]" />
      </button>
      {buka && (
        <div
          role="dialog"
          aria-label="Pilih tanggal"
          className="absolute left-0 top-full z-30 mt-1 w-[19rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 text-[var(--text)] shadow-xl"
        >
          <div className="mb-2 flex items-center gap-1">
            <button type="button" onClick={() => geserBulan(-1)} className={tombolPanah} aria-label="Bulan sebelumnya">
              <ChevronLeft size={18} />
            </button>
            <div className="flex flex-1 justify-center gap-1">
              <select value={bulan} onChange={(e) => setBulan(Number(e.target.value))} className={selek} aria-label="Bulan">
                {BULAN.map((n, i) => (
                  <option key={n} value={i}>
                    {n}
                  </option>
                ))}
              </select>
              <select value={tahun} onChange={(e) => setTahun(Number(e.target.value))} className={selek} aria-label="Tahun">
                {Array.from({ length: tahunMaks - tahunMin + 1 }, (_, i) => tahunMin + i).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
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
      )}
    </div>
  )
}
