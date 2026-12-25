import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Loader2, Download, Check, X, Trash2, TrendingUp, TrendingDown, Wallet, HandCoins } from 'lucide-react'
import { ambilNama } from '../lib/namaApi.js'
import {
  ambilKas, ambilKeluar, ambilPinjaman, tambahKas, ubahKas, hapusKas, pesanKas, formatTanggal, formatTanggalPendek, formatRupiah, hariIni, tambahHari, NOMINAL_BAWAAN, teksKeIso,
} from '../lib/kasApi.js'
import { unduhPdfKas } from '../lib/pdfKas.js'
import PilihTanggal from '../components/PilihTanggal.jsx'
import KasKeluar from './KasKeluar.jsx'
import KasPinjaman from './KasPinjaman.jsx'
import BarisGeser from '../components/BarisGeser.jsx'
import InputPenerima from '../components/InputPenerima.jsx'

const kartu = 'rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm'
const isian =
  'w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm text-[var(--text)] outline-none focus:border-[var(--navy)]'

export default function Kas({ aktif }) {
  const [baris, setBaris] = useState([])
  const [keluar, setKeluar] = useState([])
  const [pinjaman, setPinjaman] = useState([])
  const [nama, setNama] = useState([])
  const [memuat, setMemuat] = useState(true)
  const [gagal, setGagal] = useState('')
  const [editor, setEditor] = useState(null) // { id|null, tanggal (dd-mm-yyyy), penerima, nominal }
  const [yakinHapus, setYakinHapus] = useState(false)
  const [menyimpan, setMenyimpan] = useState(false)
  const [mengunduh, setMengunduh] = useState(false)

  const muat = useCallback(async () => {
    setGagal('')
    try {
      const [k, n, kl, pj] = await Promise.all([ambilKas(), ambilNama(), ambilKeluar(), ambilPinjaman()])
      setBaris(k)
      setKeluar(kl)
      setPinjaman(pj)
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
  const belumLunas = useMemo(() => pinjaman.filter((p) => !p.lunas), [pinjaman])
  const totalPinjam = useMemo(() => belumLunas.reduce((s, p) => s + (Number(p.nominal) || 0), 0), [belumLunas])
  const saldo = total - totalKeluar - totalPinjam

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
    const asal = baris.find((b) => b.id === editor?.id)?.penerima
    return asal && !nama.includes(asal) ? [asal, ...nama] : nama
  }, [baris, editor?.id, nama])

  const sudahDapat = useMemo(() => new Set(baris.filter((b) => b.id !== editor?.id).map((b) => b.penerima)), [baris, editor])

  const nominalAngka = editor ? Number(String(editor.nominal).replace(/\D/g, '')) : 0
  const tanggalIso = editor ? teksKeIso(editor.tanggal) : null
  const bisaSimpan = editor && tanggalIso && pilihan.includes(editor.penerima) && String(editor.nominal).trim() !== '' && !menyimpan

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
      await unduhPdfKas(baris, keluar, pinjaman)
    } catch (e) {
      console.error(e)
      setGagal('PDF Kas gagal dibuat.')
    } finally {
      setMengunduh(false)
    }
  }

  const panelEditor = (gelap) => (
    <div style={{ alignItems: 'start' }} className={`panel-edit grid gap-3 ${gelap ? 'bg-black/[0.045]' : 'bg-white'} p-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3`}>
      <div className="block text-xs text-[var(--muted)]">
        Penerima arisan
        <InputPenerima
          nilai={editor?.penerima || ''}
          pilihan={pilihan}
          sudahDapat={sudahDapat}
          onUbah={(n) => setEditor((lama) => ({ ...lama, penerima: n }))}
          className={`${isian} mt-1`}
        />
      </div>
      <div className="block text-xs text-[var(--muted)]">
        Tanggal
        <PilihTanggal nilai={editor?.tanggal || ''} onUbah={(t) => setEditor({ ...editor, tanggal: t })} />
      </div>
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
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6">
      <div className="mb-3 flex items-center gap-2">
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="text-lg font-bold text-[var(--text)]">Kas</h2>
          <p className="text-xs text-[var(--muted)]">
            {baris.length ? `Setoran terakhir ${formatTanggal(baris[baris.length - 1].tanggal)}` : 'Belum ada setoran'}
          </p>
        </div>
        <button
          type="button"
          onClick={unduh}
          disabled={mengunduh || (baris.length === 0 && keluar.length === 0)}
          aria-label="Unduh PDF"
          title="Unduh PDF"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--card)] text-[var(--text)] disabled:opacity-50"
        >
          {mengunduh ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />}
        </button>
      </div>

      {gagal && <p className="mb-3 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{gagal}</p>}

      {belumLunas.length > 0 && (
        <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-xs text-amber-900">
          <HandCoins size={18} className="mt-0.5 shrink-0 text-amber-600" />
          <div className="min-w-0">
            <b className="block text-sm">Ada pinjaman belum lunas: Rp. {formatRupiah(totalPinjam)}</b>
            <span className="block">
              {Object.entries(belumLunas.reduce((m, p) => ({ ...m, [p.peminjam]: (m[p.peminjam] || 0) + (Number(p.nominal) || 0) }), {}))
                .map(([n, v]) => `${n} (Rp. ${formatRupiah(v)})`)
                .join(', ')}
            </span>
          </div>
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="kartu-ringkas col-span-2 rounded-xl border border-[var(--line)] bg-blue-50 px-3.5 py-3 text-xs text-slate-600 dark:bg-blue-950 dark:text-blue-200">
          <span className="flex items-center gap-1"><Wallet size={14} className="text-blue-600" /> Saldo</span>
          <b className={`mt-0.5 block text-2xl tabular-nums ${saldo < 0 ? 'text-red-600' : 'text-slate-900 dark:text-white'}`}>
            Rp. {saldo < 0 ? '-' : ''}{formatRupiah(Math.abs(saldo))}
          </b>
        </div>
        <div className="kartu-ringkas rounded-xl border border-[var(--line)] bg-emerald-50 px-3 py-2.5 text-xs text-slate-600 dark:bg-emerald-950 dark:text-emerald-200">
          <span className="flex items-center gap-1"><TrendingUp size={13} className="text-emerald-600" /> Setoran</span>
          <b className={`mt-0.5 block text-lg tabular-nums ${total === 0 ? 'text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-white'}`}>Rp. {formatRupiah(total)}</b>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{baris.length} setoran</span>
        </div>
        <div className="kartu-ringkas rounded-xl border border-[var(--line)] bg-rose-50 px-3 py-2.5 text-xs text-slate-600 dark:bg-rose-950 dark:text-rose-200">
          <span className="flex items-center gap-1"><TrendingDown size={13} className="text-rose-600" /> Pengeluaran</span>
          <b className={`mt-0.5 block text-lg tabular-nums ${totalKeluar === 0 ? 'text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-white'}`}>Rp. {formatRupiah(totalKeluar)}</b>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{keluar.length} pengeluaran</span>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="sec-kas">
      <h2 className="judul-tabel judul-masuk"><TrendingUp size={16} /> Setoran <span className="tot">Rp. {formatRupiah(total)}</span></h2>
      <div className={`${kartu} tabel-kas overflow-hidden`}>
        {memuat ? (
          <div className="flex items-center justify-center gap-2 p-8 text-sm text-[var(--muted)]">
            <Loader2 size={16} className="animate-spin" /> Memuat…
          </div>
        ) : (
          <table className="w-full border-collapse text-[11px] text-[var(--text)]">
            <thead>
              <tr className="bg-[var(--navy-soft)] text-xs text-[var(--muted)]">
                <th className="w-12 px-2 py-2.5 text-center font-semibold">No.</th>
                <th className="px-2 py-2.5 text-left font-semibold">Penerima</th>
                <th className="whitespace-nowrap px-2 py-2.5 text-left font-semibold">Tanggal</th>
                <th className="whitespace-nowrap px-2 py-2.5 text-right font-semibold">Nominal</th>
              </tr>
            </thead>
            <tbody>
              {baris.map((b, i) => (
                <FragmenBaris key={b.id}>
                  <tr
                    onClick={() => bukaUbah(b)}
                    className={`h-10 cursor-pointer border-t border-[var(--line)] hover:bg-[var(--navy-soft)] ${i % 2 ? 'bg-black/[0.045]' : ''} ${editor?.id === b.id ? 'baris-aktif' : ''}`}
                    title="Ketuk untuk mengubah"
                  >
                    <td className="px-2 text-center tabular-nums text-[var(--muted)]">{i + 1}</td>
                    <td className="w-full max-w-0 px-2 font-medium"><div className="teks-pudar">{b.penerima}</div></td>
                    <td className="whitespace-nowrap px-2 text-left tabular-nums">{formatTanggalPendek(b.tanggal)}</td>
                    <td className="whitespace-nowrap px-2 text-right tabular-nums">Rp. {formatRupiah(b.nominal)}</td>
                  </tr>
                  <BarisGeser buka={editor?.id === b.id} kolom={4}>
                    {panelEditor(i % 2 === 1)}
                  </BarisGeser>
                </FragmenBaris>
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
                <td className="h-10" />
                <td className="px-2">Total kas</td>
                <td />
                <td className="whitespace-nowrap px-2 text-right tabular-nums">Rp. {formatRupiah(total)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
      </section>

      <section className="sec-kas">
      <h2 className="judul-tabel judul-keluar"><TrendingDown size={16} /> Pengeluaran <span className="tot">Rp. {formatRupiah(totalKeluar)}</span></h2>
      <KasKeluar baris={keluar} setBaris={setKeluar} memuat={memuat} setGagal={setGagal} />
      </section>
      </div>

      <section className="sec-kas mt-5">
      <h2 className="judul-tabel judul-keluar"><HandCoins size={16} /> Pinjaman <span className="tot">Rp. {formatRupiah(totalPinjam)}</span></h2>
      <KasPinjaman baris={pinjaman} setBaris={setPinjaman} memuat={memuat} setGagal={setGagal} />
      </section>
    </div>
  )
}

function FragmenBaris({ children }) {
  return <>{children}</>
}
