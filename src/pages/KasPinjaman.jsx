import { useMemo, useState } from 'react'
import { Plus, Loader2, Check, X, Trash2 } from 'lucide-react'
import {
  tambahPinjaman, ubahPinjaman, hapusPinjaman, pesanKas, formatTanggal, formatTanggalPendek, formatRupiah, hariIni,  teksKeIso,
} from '../lib/kasApi.js'

import PilihTanggal from '../components/PilihTanggal.jsx'
import BarisGeser from '../components/BarisGeser.jsx'
import { KerangkaTabel } from '../components/Kerangka.jsx'
import BarisLama, { MAKS_BARIS } from '../components/BarisLama.jsx'
const kartu = 'rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm'
const isian =
  'w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm text-[var(--text)] outline-none focus:border-[var(--navy)]'

// Tabel keperluan internal: Status, Tanggal, Nominal. Pinjaman belum lunas mengurangi saldo; "Tandai lunas" sekaligus.
export default function KasPinjaman({ baris, setBaris, memuat, setGagal }) {
  const [editor, setEditor] = useState(null) // { id|null, tanggal (dd-mm-yyyy), nominal }
  const [yakinHapus, setYakinHapus] = useState(false)
  const [semua, setSemua] = useState(false)
  const [menyimpan, setMenyimpan] = useState(false)

  const total = useMemo(() => baris.filter((b) => !b.lunas).reduce((s, b) => s + (Number(b.nominal) || 0), 0), [baris])

  const bukaBaru = () => {
    setYakinHapus(false)
    setEditor({ id: null, tanggal: formatTanggal(hariIni()), keterangan: '', nominal: '' })
  }
  const bukaUbah = (b) => {
    setYakinHapus(false)
    if (editor?.id === b.id) {
      setEditor(null)
      return
    }
    setEditor({ id: b.id, tanggal: formatTanggal(b.tanggal), keterangan: b.keterangan || '', nominal: String(b.nominal) })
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
      const hasil = editor.id ? await ubahPinjaman(editor.id, isi) : await tambahPinjaman(isi)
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
      await hapusPinjaman(editor.id)
      setBaris((lama) => lama.filter((b) => b.id !== editor.id))
      setEditor(null)
    } catch (e) {
      setGagal(pesanKas(e))
    } finally {
      setMenyimpan(false)
      setYakinHapus(false)
    }
  }

  const ubahLunas = async (lunas) => {
    setMenyimpan(true)
    setGagal('')
    try {
      const hasil = await ubahPinjaman(editor.id, { lunas, tanggal_lunas: lunas ? hariIni() : null })
      setBaris((lama) => lama.map((b) => (b.id === hasil.id ? hasil : b)))
      setEditor(null)
    } catch (e) {
      setGagal(pesanKas(e))
    } finally {
      setMenyimpan(false)
    }
  }

  const sedangLunas = editor?.id ? baris.find((b) => b.id === editor.id)?.lunas : false

  const panelEditor = (gelap) => (
    <div className={`panel-edit grid gap-3 ${gelap ? 'bg-black/[0.045]' : 'bg-white'} p-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2`}>
      <label className="block text-xs text-[var(--muted)] sm:col-span-2 lg:col-span-1 xl:col-span-2">
        Keperluan
        <input
          type="text"
          maxLength={100}
          placeholder="Contoh: Beli perlengkapan"
          value={editor?.keterangan || ''}
          onChange={(e) => setEditor({ ...editor, keterangan: e.target.value })}
          className={`${isian} mt-1`}
        />
      </label>
      <div className="block text-xs text-[var(--muted)]">
        Tanggal
        <PilihTanggal nilai={editor?.tanggal || ''} onUbah={(t) => setEditor({ ...editor, tanggal: t })} />
      </div>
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
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-1 xl:col-span-2">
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
        {editor?.id && (
          <button
            type="button"
            onClick={() => ubahLunas(!sedangLunas)}
            disabled={menyimpan}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold ${sedangLunas ? 'border border-[var(--line)] bg-[var(--card)] text-[var(--text)]' : 'bg-emerald-600 text-white'}`}
          >
            <Check size={16} /> {sedangLunas ? 'Batalkan lunas' : 'Tandai lunas'}
          </button>
        )}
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
    <div className={`${kartu} tabel-kas overflow-hidden`}>
      {memuat ? (
        <KerangkaTabel />
      ) : (
        <table className="w-full border-collapse text-[11px] text-[var(--text)]">
          <thead>
            <tr className="bg-[var(--navy-soft)] text-xs text-[var(--muted)]">
              <th className="w-12 px-2 py-2.5 text-center font-semibold">No.</th>
              <th className="px-2 py-2.5 text-left font-semibold">Keperluan</th>
              <th className="whitespace-nowrap px-2 py-2.5 text-left font-semibold">Tanggal</th>
              <th className="whitespace-nowrap px-2 py-2.5 text-right font-semibold">Nominal</th>
            </tr>
          </thead>
          <tbody>
            <BarisLama jumlah={baris.length} semua={semua} setSemua={setSemua} kolom={4} />
            {baris.map((b, i) => i < (semua ? 0 : baris.length - MAKS_BARIS) ? null : (
              <Fragmen key={b.id}>
                <tr
                  onClick={() => bukaUbah(b)}
                  className={`h-10 cursor-pointer border-t border-[var(--line)] hover:bg-[var(--navy-soft)] ${i % 2 ? 'bg-black/[0.045]' : ''} ${editor?.id === b.id ? 'baris-aktif' : ''}`}
                  title="Ketuk untuk mengubah"
                >
                  <td className="px-2 text-center tabular-nums text-[var(--muted)]">{i + 1}</td>
                  <td className="w-full max-w-0 px-2 font-medium"><div className="teks-pudar">{b.keterangan}</div></td>
                  <td className="whitespace-nowrap px-2 text-left tabular-nums">{formatTanggalPendek(b.tanggal)}</td>
                  <td className="whitespace-nowrap px-2 text-right tabular-nums">
                    {b.lunas ? <span className="mr-1.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">Lunas</span> : null}
                    <span className={b.lunas ? 'text-[var(--muted)] line-through' : 'font-semibold'}>Rp. {formatRupiah(b.nominal)}</span>
                  </td>
                </tr>
                <BarisGeser buka={editor?.id === b.id} kolom={4}>
                  {panelEditor(i % 2 === 1)}
                </BarisGeser>
              </Fragmen>
            ))}
            <BarisGeser buka={Boolean(editor && !editor.id)} kolom={4} className="border-t border-[var(--line)]">
              {panelEditor(baris.length % 2 === 1)}
            </BarisGeser>
            <tr className="border-t border-[var(--line)]">
              <td className="px-2 py-2 text-center">
                <button
                  type="button"
                  onClick={bukaBaru}
                  disabled={Boolean(editor)}
                  aria-label="Tambah keperluan internal"
                  title="Tambah keperluan internal"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-[var(--navy)] text-[var(--navy)] hover:bg-[var(--navy-soft)] disabled:opacity-40"
                >
                  <Plus size={18} />
                </button>
              </td>
              <td colSpan={3} className="px-2 text-xs text-[var(--muted)]">
                {baris.length === 0 ? 'Belum ada keperluan internal.' : 'Ketuk baris untuk mengubah atau menghapus.'}
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="border-t border-[var(--line)] bg-[var(--navy-soft)] font-bold">
              <td className="h-10" />
              <td className="px-2">Belum lunas</td>
              <td />
              <td className="whitespace-nowrap px-2 text-right tabular-nums">Rp. {formatRupiah(total)}</td>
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
