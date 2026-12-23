import { useMemo, useState } from 'react'
import { Plus, Loader2, Check, X, Trash2 } from 'lucide-react'
import {
  tambahKeluar, ubahKeluar, hapusKeluar, pesanKas, formatTanggal, formatRupiah, hariIni, NOMINAL_KELUAR_BAWAAN, rapikanKetikTanggal, teksKeIso,
} from '../lib/kasApi.js'

const kartu = 'rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm'
const isian =
  'w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm text-[var(--text)] outline-none focus:border-[var(--navy)]'

// Tabel pengeluaran kas: No., Keterangan (bebas diketik), Tanggal, Nominal. Baris bisa diketuk untuk diubah atau dihapus.
export default function KasKeluar({ baris, setBaris, memuat, setGagal }) {
  const [editor, setEditor] = useState(null) // { id|null, tanggal (dd/mm/yyyy), keterangan, nominal }
  const [yakinHapus, setYakinHapus] = useState(false)
  const [menyimpan, setMenyimpan] = useState(false)

  const total = useMemo(() => baris.reduce((s, b) => s + (Number(b.nominal) || 0), 0), [baris])

  const bukaBaru = () => {
    setYakinHapus(false)
    setEditor({ id: null, tanggal: formatTanggal(hariIni()), keterangan: '', nominal: String(NOMINAL_KELUAR_BAWAAN) })
  }
  const bukaUbah = (b) => {
    setYakinHapus(false)
    if (editor?.id === b.id) {
      setEditor(null)
      return
    }
    setEditor({ id: b.id, tanggal: formatTanggal(b.tanggal), keterangan: b.keterangan, nominal: String(b.nominal) })
  }

  const nominalAngka = editor ? Number(String(editor.nominal).replace(/\D/g, '')) : 0
  const tanggalIso = editor ? teksKeIso(editor.tanggal) : null
  const bisaSimpan = editor && tanggalIso && editor.keterangan.trim() && String(editor.nominal).trim() !== '' && !menyimpan

  const simpan = async () => {
    if (!bisaSimpan) return
    setMenyimpan(true)
    setGagal('')
    const isi = { tanggal: tanggalIso, keterangan: editor.keterangan.trim(), nominal: nominalAngka }
    try {
      const hasil = editor.id ? await ubahKeluar(editor.id, isi) : await tambahKeluar(isi)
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
      await hapusKeluar(editor.id)
      setBaris((lama) => lama.filter((b) => b.id !== editor.id))
      setEditor(null)
    } catch (e) {
      setGagal(pesanKas(e))
    } finally {
      setMenyimpan(false)
      setYakinHapus(false)
    }
  }

  const panelEditor = (
    <div className="grid gap-3 bg-[var(--navy-soft)] p-3 sm:grid-cols-3">
      <label className="block text-xs text-[var(--muted)]">
        Keterangan
        <input
          type="text"
          maxLength={100}
          placeholder="Contoh: Listrik musholla"
          value={editor?.keterangan || ''}
          onChange={(e) => setEditor({ ...editor, keterangan: e.target.value })}
          className={`${isian} mt-1`}
        />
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
          value={editor?.nominal !== '' && editor?.nominal != null ? formatRupiah(editor.nominal) : ''}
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
    <div className={`${kartu} overflow-hidden`}>
      {memuat ? (
        <div className="flex items-center justify-center gap-2 p-8 text-sm text-[var(--muted)]">
          <Loader2 size={16} className="animate-spin" /> Memuat…
        </div>
      ) : (
        <table className="w-full border-collapse text-sm text-[var(--text)]">
          <thead>
            <tr className="bg-[var(--navy-soft)] text-xs text-[var(--muted)]">
              <th className="w-12 px-2 py-2.5 text-center font-semibold">No.</th>
              <th className="px-2 py-2.5 text-left font-semibold">Keterangan</th>
              <th className="px-2 py-2.5 text-right font-semibold">Tanggal</th>
              <th className="px-2 py-2.5 text-right font-semibold">Nominal</th>
            </tr>
          </thead>
          <tbody>
            {baris.map((b, i) => (
              <Fragmen key={b.id}>
                <tr
                  onClick={() => bukaUbah(b)}
                  className="h-11 cursor-pointer border-t border-[var(--line)] hover:bg-[var(--navy-soft)]"
                  title="Ketuk untuk mengubah"
                >
                  <td className="px-2 text-center tabular-nums text-[var(--muted)]">{i + 1}</td>
                  <td className="px-2 font-medium">{b.keterangan}</td>
                  <td className="px-2 text-right tabular-nums">{formatTanggal(b.tanggal)}</td>
                  <td className="px-2 text-right tabular-nums">{formatRupiah(b.nominal)}</td>
                </tr>
                {editor?.id === b.id && (
                  <tr>
                    <td colSpan={4} className="p-0">{panelEditor}</td>
                  </tr>
                )}
              </Fragmen>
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
                  aria-label="Tambah pengeluaran"
                  title="Tambah pengeluaran"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-[var(--navy)] text-[var(--navy)] hover:bg-[var(--navy-soft)] disabled:opacity-40"
                >
                  <Plus size={18} />
                </button>
              </td>
              <td colSpan={3} className="px-2 text-xs text-[var(--muted)]">
                {baris.length === 0 ? 'Belum ada pengeluaran. Ketuk + untuk menambah.' : 'Ketuk baris untuk mengubah atau menghapus.'}
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="border-t border-[var(--line)] bg-[var(--navy-soft)] font-bold">
              <td className="h-11" />
              <td className="px-2">Total pengeluaran</td>
              <td />
              <td className="px-2 text-right tabular-nums">{formatRupiah(total)}</td>
            </tr>
          </tfoot>
        </table>
      )}
    </div>
  )
}

function Fragmen({ children }) {
  return <>{children}</>
}
