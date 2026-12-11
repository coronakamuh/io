import { useEffect, useMemo, useState } from 'react'
import { X, Loader2, RefreshCw, History } from 'lucide-react'
import { ambilRiwayat } from '../lib/riwayatApi.js'

const LABEL = { tambah: 'Tambah', ubah: 'Ubah', hapus: 'Hapus', pindah: 'Pindah', urungkan: 'Urungkan', ulangi: 'Ulangi' }
const WARNA = {
  tambah: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  ubah: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  hapus: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  pindah: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  urungkan: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  ulangi: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
}
const FILTER = ['semua', 'tambah', 'ubah', 'hapus', 'pindah']

const tanggal = (iso) => {
  const t = new Date(iso)
  const p = (x) => String(x).padStart(2, '0')
  return `${p(t.getDate())}/${p(t.getMonth() + 1)}/${t.getFullYear()}`
}
const jam = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

export default function RiwayatPanel({ buka, onTutup }) {
  const [data, setData] = useState([])
  const [memuat, setMemuat] = useState(false)
  const [gagal, setGagal] = useState('')
  const [filter, setFilter] = useState('semua')

  const muat = async () => {
    setMemuat(true)
    setGagal('')
    try {
      setData(await ambilRiwayat())
    } catch (e) {
      setGagal(e?.message || 'Gagal memuat riwayat.')
    } finally {
      setMemuat(false)
    }
  }

  useEffect(() => {
    if (buka) muat()
  }, [buka])

  useEffect(() => {
    if (!buka) return
    const onKey = (e) => e.key === 'Escape' && onTutup()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [buka, onTutup])

  const kelompok = useMemo(() => {
    const tampil = data.filter((d) => filter === 'semua' || d.aksi === filter)
    const hasil = []
    for (const d of tampil) {
      const t = tanggal(d.waktu)
      if (!hasil.length || hasil[hasil.length - 1].t !== t) hasil.push({ t, isi: [] })
      hasil[hasil.length - 1].isi.push(d)
    }
    return hasil
  }, [data, filter])

  if (!buka) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Riwayat perubahan">
      <div className="absolute inset-0 bg-black/40" onClick={onTutup} />
      <div className="relative flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-2xl border border-[var(--line)] bg-[var(--card)] shadow-xl sm:rounded-2xl">
        <div className="flex items-center gap-2 border-b border-[var(--line)] px-4 py-3">
          <History size={18} className="text-[var(--navy)]" />
          <h2 className="flex-1 text-base font-semibold text-[var(--text)]">Riwayat perubahan</h2>
          <button type="button" onClick={muat} aria-label="Muat ulang" className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--navy-soft)]">
            <RefreshCw size={16} className={memuat ? 'animate-spin' : ''} />
          </button>
          <button type="button" onClick={onTutup} aria-label="Tutup" className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--navy-soft)]">
            <X size={18} />
          </button>
        </div>
        <div className="flex gap-1.5 overflow-x-auto border-b border-[var(--line)] px-3 py-2">
          {FILTER.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={
                'shrink-0 rounded-full px-3 py-1 text-xs font-medium ' +
                (filter === f ? 'bg-[var(--navy)] text-[var(--on-navy)]' : 'bg-[var(--navy-soft)] text-[var(--text)]')
              }
            >
              {f === 'semua' ? 'Semua' : LABEL[f]}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          {memuat && data.length === 0 ? (
            <p className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--muted)]">
              <Loader2 size={16} className="animate-spin" /> Memuat…
            </p>
          ) : gagal ? (
            <p className="py-10 text-center text-sm text-red-600 dark:text-red-400">{gagal}</p>
          ) : kelompok.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--muted)]">Belum ada catatan perubahan.</p>
          ) : (
            kelompok.map((k) => (
              <section key={k.t}>
                <h3 className="sticky top-0 bg-[var(--card)] py-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{k.t}</h3>
                <ul className="space-y-1.5">
                  {k.isi.map((d) => (
                    <li key={d.id} className="flex items-start gap-2 text-sm">
                      <span className="w-[4.6rem] shrink-0 pt-0.5 text-xs tabular-nums text-[var(--muted)]">{jam(d.waktu)}</span>
                      <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${WARNA[d.aksi] || ''}`}>{LABEL[d.aksi] || d.aksi}</span>
                      <span className="min-w-0 flex-1 text-[var(--text)]">
                        {d.nama && <span className="font-medium">{d.nama}</span>}
                        {d.nomor ? <span className="text-[var(--muted)]"> · no. {d.nomor}</span> : null}
                        {d.keterangan && <span className="block text-xs text-[var(--muted)]">{d.keterangan}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
