import { useCallback, useEffect, useState } from 'react'
import { Download, FileText, Loader2 } from 'lucide-react'
import { ambilNama } from '../lib/namaApi.js'
import { tandaGrupPdf } from '../lib/grup.js'
import { ambilKas, ambilKeluar, ambilPinjaman } from '../lib/kasApi.js'
import { unduhPdfKas } from '../lib/pdfKas.js'
import { unduhExcel, MAKS_NAMA } from '../lib/excelExport.js'
import { unduhPdfSheet, NAMA_SHEET_PDF } from '../lib/pdfSheet.js'
import { unduhPdfIndexGabungan, NAMA_PDF_INDEX_GABUNGAN, KUNCI_PDF_INDEX_GABUNGAN } from '../lib/pdfIndexGabungan.js'

const kartu = 'overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm'

const KETERANGAN = {
  'LOT A4': 'Kotak lot undian',
  SUMBER: 'Daftar nama',
  'print folio': '1 halaman Legal',
  'Laporan Kas A4': 'Dari template',
}

// Daftar PDF lot dan index: INDEX F4, INDEX2 F4, INDEX3 F4 digabung jadi satu tombol "INDEX".
function daftarPdfLot() {
  const hasil = []
  const awalIndex = NAMA_SHEET_PDF.findIndex((n) => /^INDEX/.test(n))
  NAMA_SHEET_PDF.forEach((nama, i) => {
    if (/^INDEX/.test(nama)) {
      if (i === awalIndex) hasil.push({ kunci: KUNCI_PDF_INDEX_GABUNGAN, judul: NAMA_PDF_INDEX_GABUNGAN, ket: 'Gabungan 90 halaman, judul 1-255' })
    } else {
      hasil.push({ kunci: i, judul: nama, ket: KETERANGAN[nama] || '' })
    }
  })
  return hasil
}

export default function Unduh({ aktif }) {
  const [nama, setNama] = useState([])
  const [tanda, setTanda] = useState([]) // warna tanda grup per nama (untuk PDF print folio)
  const [jumlahKas, setJumlahKas] = useState(0) // setoran + pengeluaran
  const [memuat, setMemuat] = useState(true)
  const [sedang, setSedang] = useState(null) // kunci unduhan yang sedang dibuat
  const [galat, setGalat] = useState('')

  const muat = useCallback(async () => {
    try {
      const [n, k, kl] = await Promise.all([ambilNama(), ambilKas(), ambilKeluar()])
      setNama(n.map((d) => d.nama))
      setTanda(tandaGrupPdf(n))
      setJumlahKas(k.length + kl.length)
    } catch {
      setGalat('Gagal memuat data. Coba lagi.')
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    if (aktif) muat()
  }, [aktif, muat])

  const jalankan = async (kunci, kerja) => {
    setSedang(kunci)
    setGalat('')
    try {
      await kerja()
    } catch (e) {
      setGalat(e?.message || 'Gagal membuat file. Coba lagi.')
    } finally {
      setSedang(null)
    }
  }

  const kelebihan = nama.length > MAKS_NAMA
  const tanpaNama = nama.length === 0
  const sibuk = sedang !== null || memuat

  const baris = (kunci, Ikon, judul, ket, kerja, { mati = false, utama = false } = {}) => (
    <div key={kunci} className="flex items-center gap-3 border-b border-[var(--line)] px-3.5 py-3 last:border-b-0 [&:nth-child(even)]:bg-black/[0.045]">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--navy-soft)] text-[var(--navy)]">
        <Ikon size={20} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--text)]">{judul}</p>
        <p className="mt-0.5 text-xs text-[var(--muted)]">{ket}</p>
      </div>
      <button
        type="button"
        aria-label={`Unduh ${judul}`}
        disabled={sibuk || mati}
        onClick={() => jalankan(kunci, kerja)}
        className={
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl disabled:opacity-40 ' +
          (utama ? 'bg-[var(--navy)] text-[var(--on-navy)]' : 'border border-[var(--line)] bg-[var(--card)] text-[var(--text)]')
        }
      >
        {sedang === kunci ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />}
      </button>
    </div>
  )

  const label = (t) => <p className="mb-1.5 mt-5 px-1 text-xs font-semibold uppercase text-[var(--muted)]">{t}</p>

  return (
    <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6">
      <div className="mb-1 leading-tight">
        <h2 className="text-lg font-bold text-[var(--text)]">Unduh</h2>
        <p className="text-xs text-[var(--muted)]">Semua file di satu tempat</p>
      </div>

      {galat && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{galat}</p>}
      {kelebihan && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          File Excel dan PDF lot hanya mendukung sampai {MAKS_NAMA} nama (sekarang {nama.length}). Hapus beberapa nama dulu.
        </p>
      )}

      {label('Kas')}
      <div className={kartu}>
        {baris('kas', FileText, 'Kas (PDF)', `A4 tegak · huruf 14 · setoran, pengeluaran, saldo · ${jumlahKas} baris`, async () => unduhPdfKas(...(await Promise.all([ambilKas(), ambilKeluar(), ambilPinjaman()]))), { mati: jumlahKas === 0 })}
      </div>

      {label('Buku lot dan index (PDF)')}
      <div className={kartu}>
        {daftarPdfLot().map(({ kunci, judul, ket }) =>
          baris(
            kunci,
            FileText,
            judul,
            ket,
            () => (kunci === KUNCI_PDF_INDEX_GABUNGAN ? unduhPdfIndexGabungan(nama) : unduhPdfSheet(nama, kunci, { tandaGrup: tanda })),
            { mati: tanpaNama || kelebihan },
          ),
        )}
      </div>

      {label('Excel')}
      <div className={kartu}>
        {baris('excel', FileText, 'Excel lengkap (.xlsx)', `Semua sheet dari template · maks. ${MAKS_NAMA} nama`, () => unduhExcel(nama), { mati: tanpaNama || kelebihan, utama: true })}
      </div>
    </div>
  )
}
