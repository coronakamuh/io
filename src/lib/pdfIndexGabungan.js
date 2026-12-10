import { PDFDocument } from 'pdf-lib'
import { buatPdfSheet, NAMA_SHEET_PDF } from './pdfSheet.js'

// Gabungan PDF INDEX F4 + INDEX2 F4 + INDEX3 F4 menjadi satu file (judul kolom 1 sampai 255 berurutan).
// Tiap sheet dibuat dengan fungsi yang sama seperti tombol PDF per sheet, lalu halamannya disalin berurutan,
// jadi tampilan dan ukurannya tidak berubah.
// Margin cermin jilid: tiap sheet memakai nomor halaman ganjil = sisi depan. Jumlah halaman tiap sheet genap
// (36, 36, 18), jadi halaman pertama sheet berikutnya tetap jatuh di sisi depan lembar dan cermin tetap sinkron.
export const NAMA_PDF_INDEX_GABUNGAN = 'INDEX Semua (1-255)'
export const KUNCI_PDF_INDEX_GABUNGAN = 'index-gabungan'

export async function buatPdfIndexGabungan(templateBytes, daftar) {
  const indeks = NAMA_SHEET_PDF.map((nama, i) => (/^INDEX/.test(nama) ? i : -1)).filter((i) => i >= 0)
  const gabungan = await PDFDocument.create()
  gabungan.setTitle('INDEX Semua')
  gabungan.setCreator('Lot Undian')
  for (const i of indeks) {
    const { bytes } = await buatPdfSheet(templateBytes, daftar, i)
    const sumber = await PDFDocument.load(bytes)
    if (sumber.getPageCount() % 2 !== 0) throw new Error('Jumlah halaman sheet INDEX harus genap supaya margin cermin sinkron.')
    const halaman = await gabungan.copyPages(sumber, sumber.getPageIndices())
    halaman.forEach((h) => gabungan.addPage(h))
  }
  return { bytes: await gabungan.save(), nama: 'INDEX Semua' }
}

export async function unduhPdfIndexGabungan(daftar) {
  const url = `${import.meta.env.BASE_URL}template-lot-index.xlsx`
  const res = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Template Excel tidak ditemukan.')
  const { bytes, nama } = await buatPdfIndexGabungan(await res.arrayBuffer(), daftar)
  const href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
  const a = document.createElement('a')
  a.href = href
  a.download = `${nama}.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}
