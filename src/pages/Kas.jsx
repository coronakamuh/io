import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Loader2, FileText, Check, X, Trash2 } from 'lucide-react'
import { ambilNama } from '../lib/namaApi.js'
import {
  ambilKas, ambilKeluar, tambahKas, ubahKas, hapusKas, pesanKas, formatTanggal, formatRupiah, hariIni, tambahHari, NOMINAL_BAWAAN, rapikanKetikTanggal, teksKeIso,
} from '../lib/kasApi.js'
import { unduhPdfKas } from '../lib/pdfKas.js'
import KasKeluar from './KasKeluar.jsx'

const kartu = 'rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm'
const isian =
  'w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm text-[var(--text)] outline-none focus:border-[var(--navy)]'

export default function Kas({ aktif }) {
  const [baris, setBaris] = useState([])
  const [keluar, setKeluar] = useState([])
  const [tab, setTab] = useState('setoran') // 'setoran' | 'keluar'
  const [nama, setNama] = useState([])
  const [memuat, setMemuat] = useState(true)
  const [gagal, setGagal] = useState('')
  const [editor, setEditor] = useState(null) // { id|null, tanggal (dd/mm/yyyy), penerima, nominal }
  const [yakinHapus, setYakinHapus] = useState(false)
  const [menyimpan, setMenyimpan] = useState(false)
  const [mengunduh, setMengunduh] = useState(false)

  const muat = useCallback(async () => {
    setGagal('')
    try {
      const [k, n, kl] = await Promise.all([ambilKas(), ambilNama(), ambilKeluar()])
      setBaris(k)
      setKeluar(kl)
      setNama(n.map((d) => d.nama))
    } catch (e) {
      setGagal(pesanKas(e))
    } finally {
      setMemuat(false)
    }
  }, [])

  // Muat saat pertama dibuka, dan muat ulang daftar nama tiap kali tab Kas dibuka kembali.
  useEffect(() => {
    if (aktif) muat()
  }, [aktif, muat])

  const total = useMemo(() => baris.reduce((s, b) => s + (Number(b.nominal) || 0), 0), [baris])

  const totalKeluar = useMemo(() => keluar.reduce((s, b) => s + (Number(b.nominal) || 0), 0), [keluar])
  const saldo = total - totalKeluar

  const bukaBaru = () => {
    const akhir = baris.length ? baris[baris.length - 1].tanggal : null
    setYakinHapus(false)
    setEditor({ id: null, tanggal: formatTanggal(akhir ? tambahHari(akhir, 7) : hariIni()), penerima: '', nominal: String(NOMINAL_BAWAAN) })
  }

  const bukaUbah = (b) => {
    setYakinHapus(false)
    if (editor?.id === b.id) {
      setEditor(null)
      return
    }
    setEditor({ id: b.id, tanggal: formatTanggal(b.tanggal), penerima: b.penerima, nominal: String(b.nominal) })
  }

  // Pilihan penerima: semua nama di SUMBER; kalau nama baris ini sudah tidak ada, tetap ditampilkan.
  const pilihan = useMemo(() => {
    if (!editor) return []
    return editor.penerima && !nama.includes(editor.penerima) ? [editor.penerima, ...nama] : nama
  }, [editor, nama])

  const sudahDapat = useMemo(() => new Set(baris.filter((b) => b.id !== editor?.id).map((b) => b.penerima)), [baris, editor])

  const nominalAngka = editor ? Number(String(editor.nominal).replace(/\D/g, '')) : 0
  const tanggalIso = editor ? teksKeIso(editor.tanggal) : null
  const bisaSimpan = editor && tanggalIso && editor.penerima && String(editor.nominal).trim() !== '' && !menyimpan

  const simpan = async () => {
    if (!bisaSimpan) return
    setMenyimpan(true)
    setGagal('')
    const isi = { tanggal: tanggalIso, penerima: editor.penerima, nominal: nominalAngka }
    try {
      const hasil = editor.id ? await ubahKas(editor.id, isi) : await tambahKas(isi)
      setBaris((lama) => {
        const baru = editor.id ? lama.map((b) => (b.id === hasil.id ? hasil : b)) : [...lama, hasil]
        return baru.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.dibuat.localeCompare(b.dibuat))
      })
      setEditor(null)
    } catch (e) {
      setGagal(pesanKas(e))
    } finally {
      setMenyimpan(false)
    }
  }

  const hapus = async () => {
    setMenyimpan(true)
    setGagal('')
    try {
      await hapusKas(editor.id)
      setBaris((lama) => lama.filter((b) => b.id !== editor.id))
      setEditor(null)
    } catch (e) {
      setGagal(pesanKas(e))
    } finally {
      setMenyimpan(false)
      setYakinHapus(false)
    }
  }

  const unduh = async () => {
    setMengunduh(true)
    try {
      await unduhPdfKas(baris, keluar)
    } catch (e) {
      console.error(e)
      setGagal('PDF Kas gagal dibuat.')
    } finally {
      setMengunduh(false)
    }
  }

  const panelEditor = (
    <div className="grid gap-3 bg-[var(--navy-soft)] p-3 sm:grid-cols-3">
      <label className="block text-xs text-[var(--muted)]">
        Penerima arisan (dari daftar nama)
        <select
          value={editor?.penerima || ''}
          onChange={(e) => setEditor({ ...editor, penerima: e.target.value })}
          className={`${isian} mt-1`}
        >
          <option value="">Pilih penerima</option>
          {pilihan.map((n) => (
            <option key={n} value={n}>
              {sudahDapat.has(n) ? `${n} (sudah dapat)` : n}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs text-[var(--muted)]">
        Tanggal
        <input
          type="text"
          inputMode="numeric"
          placeholder="dd/mm/yyyy"
          maxLength={10}
          value={editor?.tanggal || ''}
          onChange={(e) => setEditor({ ...editor, tanggal: rapikanKetikTanggal(e.target.value) })}
          className={`${isian} mt-1 ${editor?.tanggal && !tanggalIso ? 'border-red-400' : ''}`}
        />
        {editor?.tanggal && !tanggalIso && <span className="text-red-600">Tulis tanggal lengkap, contoh 05/10/2026</span>}
      </label>
      <label className="block text-xs text-[var(--muted)]">
        Nominal (Rp)
        <input
          type="text"
          inputMode="numeric"
          value={editor?.nominal ? formatRupiah(editor.nominal) : ''}
          onChange={(e) => setEditor({ ...editor, nominal: e.target.value.replace(/\D/g, '') })}
          className={`${isian} mt-1 text-right`}
        />
      </label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
        <button
          type="button"
          onClick={simpan}
          disabled={!bisaSimpan}
          className="flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-4 py-2.5 text-sm font-semibold text-[var(--on-navy)] disabled:opacity-50"
        >
          {menyimpan ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          Simpan
        </button>
        <button
          type="button"
          onClick={() => setEditor(null)}
          disabled={menyimpan}
          className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 py-2.5 text-sm text-[var(--text)]"
        >
          <X size={16} /> Batal
        </button>
        {editor?.id &&
          (yakinHapus ? (
            <span className="ml-auto flex items-center gap-2 text-sm text-[var(--text)]">
              Hapus baris ini?
              <button type="button" onClick={hapus} disabled={menyimpan} className="rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white">
                Ya, hapus
              </button>
              <button type="button" onClick={() => setYakinHapus(false)} className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm">
                Tidak
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setYakinHapus(true)}
              className="ml-auto flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm text-red-600"
            >
              <Trash2 size={16} /> Hapus baris
            </button>
          ))}
      </div>
    </div>
  )

  return (
    <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6">
      <div className="mb-3 flex items-center gap-2">
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="text-lg font-bold text-[var(--text)]">Kas</h2>
          <p className="text-xs text-[var(--muted)]">{baris.length} setoran · {keluar.length} pengeluaran</p>
        </div>
        <button
          type="button"
          onClick={unduh}
          disabled={mengunduh || (baris.length === 0 && keluar.length === 0)}
          className="flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-4 py-2.5 text-sm font-semibold text-[var(--on-navy)] disabled:opacity-50"
        >
          {mengunduh ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
          Unduh PDF
        </button>
      </div>

      {gagal && <p className="mb-3 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{gagal}</p>}

      <div className="mb-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-[var(--line)] bg-emerald-50 px-2.5 py-2 text-xs text-slate-600 dark:bg-emerald-950 dark:text-emerald-200">
          Setoran
          <b className="mt-0.5 block text-sm tabular-nums text-slate-900 dark:text-white">Rp {formatRupiah(total)}</b>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-rose-50 px-2.5 py-2 text-xs text-slate-600 dark:bg-rose-950 dark:text-rose-200">
          Pengeluaran
          <b className="mt-0.5 block text-sm tabular-nums text-slate-900 dark:text-white">Rp {formatRupiah(totalKeluar)}</b>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-blue-50 px-2.5 py-2 text-xs text-slate-600 dark:bg-blue-950 dark:text-blue-200">
          Saldo
          <b className={`mt-0.5 block text-sm tabular-nums ${saldo < 0 ? 'text-red-600' : 'text-slate-900 dark:text-white'}`}>
            Rp {saldo < 0 ? '-' : ''}{formatRupiah(Math.abs(saldo))}
          </b>
        </div>
      </div>

      <div className="mb-3 flex rounded-xl bg-[var(--navy-soft)] p-1 text-sm" role="tablist">
        {[['setoran', 'Setoran'], ['keluar', 'Pengeluaran']].map(([k, t]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`flex-1 rounded-lg px-3 py-2 ${tab === k ? 'bg-[var(--card)] font-semibold text-[var(--text)] shadow-sm' : 'text-[var(--muted)]'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'keluar' && <KasKeluar baris={keluar} setBaris={setKeluar} memuat={memuat} setGagal={setGagal} />}

      <div className={`${kartu} overflow-hidden ${tab === 'keluar' ? 'hidden' : ''}`}>
        {memuat ? (
          <div className="flex items-center justify-center gap-2 p-8 text-sm text-[var(--muted)]">
            <Loader2 size={16} className="animate-spin" /> Memuat…
          </div>
        ) : (
          <table className="w-full border-collapse text-sm text-[var(--text)]">
            <thead>
              <tr className="bg-[var(--navy-soft)] text-xs text-[var(--muted)]">
                <th className="w-12 px-2 py-2.5 text-center font-semibold">No.</th>
                <th className="px-2 py-2.5 text-left font-semibold">Penerima</th>
                <th className="px-2 py-2.5 text-right font-semibold">Tanggal</th>
                <th className="px-2 py-2.5 text-right font-semibold">Nominal</th>
              </tr>
            </thead>
            <tbody>
              {baris.map((b, i) => (
                <FragmenBaris key={b.id}>
                  <tr
                    onClick={() => bukaUbah(b)}
                    className="h-11 cursor-pointer border-t border-[var(--line)] hover:bg-[var(--navy-soft)]"
                    title="Ketuk untuk mengubah"
                  >
                    <td className="px-2 text-center tabular-nums text-[var(--muted)]">{i + 1}</td>
                    <td className="px-2 font-medium">{b.penerima}</td>
                    <td className="px-2 text-right tabular-nums">{formatTanggal(b.tanggal)}</td>
                    <td className="px-2 text-right tabular-nums">{formatRupiah(b.nominal)}</td>
                  </tr>
                  {editor?.id === b.id && (
                    <tr>
                      <td colSpan={4} className="p-0">{panelEditor}</td>
                    </tr>
                  )}
                </FragmenBaris>
              ))}
              {editor && !editor.id && (
                <tr>
                  <td colSpan={4} className="border-t border-[var(--line)] p-0">{panelEditor}</td>
                </tr>
              )}
              <tr className="border-t border-[var(--line)]">
                <td className="px-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={bukaBaru}
                    disabled={Boolean(editor)}
                    aria-label="Tambah baris"
                    title="Tambah baris"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-[var(--navy)] text-[var(--navy)] hover:bg-[var(--navy-soft)] disabled:opacity-40"
                  >
                    <Plus size={18} />
                  </button>
                </td>
                <td colSpan={3} className="px-2 text-xs text-[var(--muted)]">
                  {baris.length === 0 ? 'Tabel masih kosong. Ketuk + untuk menambah baris.' : 'Ketuk baris untuk mengubah atau menghapus.'}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t border-[var(--line)] bg-[var(--navy-soft)] font-bold">
                <td className="h-11" />
                <td className="px-2">Total kas</td>
                <td />
                <td className="px-2 text-right tabular-nums">{formatRupiah(total)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </div>
  )
}

function FragmenBaris({ children }) {
  return <>{children}</>
}
