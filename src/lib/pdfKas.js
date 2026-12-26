import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { formatTanggal, formatRupiah } from './kasApi.js'
import { simpanBerkas } from './simpanBerkas.js'

// PDF Kas: A4 tegak, huruf 14, judul kolom diulang di tiap halaman. Setoran, lalu pengeluaran (kalau ada), lalu saldo kas.
const A4 = [595.28, 841.89]
const MARGIN = 36
const HURUF = 14
const TINGGI_BARIS = 30
const NAVY = rgb(0x1f / 255, 0x38 / 255, 0x64 / 255)
const ZEBRA = rgb(0xed / 255, 0xed / 255, 0xed / 255)
const GARIS = rgb(0.75, 0.75, 0.75)
const MAROON = rgb(0x80 / 255, 0, 0)

// Huruf standar PDF hanya mengenal Latin-1; karakter lain diganti agar tidak error.
const aman = (s) => String(s).replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')

export async function buatPdfKas(setoran, keluar = [], pinjaman = []) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold)

  const lebarTabel = A4[0] - MARGIN * 2
  const kolomDari = (namaKolom) => [
    { judul: 'No.', lebar: 44, rata: 'tengah' },
    { judul: namaKolom, lebar: lebarTabel - 44 - 150 - 110, rata: 'kiri' },
    { judul: 'Tanggal', lebar: 150, rata: 'kanan' },
    { judul: 'Nominal (Rp)', lebar: 110, rata: 'kanan' },
  ]

  const tulis = (hal, teks, k, x, y, f, warna = rgb(0, 0, 0)) => {
    let t = aman(teks)
    const maks = k.lebar - 12
    while (t.length > 1 && f.widthOfTextAtSize(t, HURUF) > maks) t = t.slice(0, -1)
    const w = f.widthOfTextAtSize(t, HURUF)
    const tx = k.rata === 'tengah' ? x + (k.lebar - w) / 2 : k.rata === 'kanan' ? x + k.lebar - 6 - w : x + 6
    hal.drawText(t, { x: tx, y: y + (TINGGI_BARIS - HURUF) / 2 + 2, size: HURUF, font: f, color: warna })
  }

  const barisTabel = (hal, kolom, y, isi, { f = font, latar = null, warna } = {}) => {
    if (latar) hal.drawRectangle({ x: MARGIN, y, width: lebarTabel, height: TINGGI_BARIS, color: latar })
    let x = MARGIN
    kolom.forEach((k, i) => {
      tulis(hal, isi[i], k, x, y, f, warna)
      x += k.lebar
    })
    hal.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + lebarTabel, y }, thickness: 0.5, color: GARIS })
  }

  let hal = doc.addPage(A4)
  hal.drawText('Kas', { x: MARGIN, y: A4[1] - MARGIN - 18, size: 20, font: tebal, color: NAVY })
  let y = A4[1] - MARGIN - 36 - TINGGI_BARIS

  const halamanBaru = () => {
    hal = doc.addPage(A4)
    y = A4[1] - MARGIN - TINGGI_BARIS
  }

  // Satu bagian: (judul bagian), judul kolom, baris data, baris total. Judul kolom diulang di tiap halaman.
  const bagian = ({ judul, namaKolom, warnaKepala, data, isi, labelTotal, hitung = () => true }) => {
    const kolom = kolomDari(namaKolom)
    const kepala = () => barisTabel(hal, kolom, y, kolom.map((k) => k.judul), { f: tebal, latar: warnaKepala, warna: rgb(1, 1, 1) })
    if (judul) {
      if (y < MARGIN + TINGGI_BARIS * 4) halamanBaru()
      else y -= 8
      hal.drawText(judul, { x: MARGIN, y: y + 8, size: HURUF, font: tebal, color: warnaKepala })
    }
    kepala()
    y -= TINGGI_BARIS
    let total = 0
    data.forEach((b, i) => {
      if (y < MARGIN + TINGGI_BARIS * 2) {
        halamanBaru()
        kepala()
        y -= TINGGI_BARIS
      }
      if (hitung(b)) total += Number(b.nominal) || 0
      barisTabel(hal, kolom, y, [String(i + 1), isi(b), formatTanggal(b.tanggal), formatRupiah(b.nominal)], { latar: i % 2 === 1 ? ZEBRA : null })
      y -= TINGGI_BARIS
    })
    if (y < MARGIN) halamanBaru()
    barisTabel(hal, kolom, y, ['', labelTotal, '', formatRupiah(total)], { f: tebal, latar: rgb(0xd6 / 255, 0xe4 / 255, 0xf5 / 255) })
    y -= TINGGI_BARIS
    return total
  }

  const adaPinjam = pinjaman.length > 0
  const adaKeluar = keluar.length > 0 || adaPinjam
  const totalSetoran = bagian({
    judul: adaKeluar ? 'SETORAN' : null,
    namaKolom: 'Penerima',
    warnaKepala: NAVY,
    data: setoran,
    isi: (b) => b.penerima,
    labelTotal: adaKeluar ? 'Total setoran' : 'Total kas',
  })

  if (adaKeluar) {
    const totalKeluar = keluar.length === 0 ? 0 : bagian({
      judul: 'PENGELUARAN',
      namaKolom: 'Keterangan',
      warnaKepala: MAROON,
      data: keluar,
      isi: (b) => b.keterangan,
      labelTotal: 'Total pengeluaran',
    })
    const totalPinjam = !adaPinjam ? 0 : bagian({
      judul: 'KEPERLUAN INTERNAL (belum lunas mengurangi saldo)',
      namaKolom: 'Keperluan',
      warnaKepala: rgb(0x9a / 255, 0x5b / 255, 0),
      data: pinjaman,
      isi: (b) => `${b.keterangan || ''}${b.lunas ? ' (lunas)' : ''}`,
      labelTotal: 'Total belum lunas',
      hitung: (b) => !b.lunas,
    })
    // Kotak saldo kas = setoran dikurangi pengeluaran dan pinjaman belum lunas
    if (y < MARGIN + TINGGI_BARIS * 2) halamanBaru()
    y -= 14
    const saldo = totalSetoran - totalKeluar - totalPinjam
    hal.drawRectangle({ x: MARGIN, y: y - 6, width: lebarTabel, height: TINGGI_BARIS + 6, borderColor: NAVY, borderWidth: 1.5, color: rgb(1, 1, 1) })
    hal.drawText('SALDO KAS', { x: MARGIN + 10, y: y + 5, size: HURUF, font: tebal, color: NAVY })
    const teksSaldo = `Rp ${saldo < 0 ? '-' : ''}${formatRupiah(Math.abs(saldo))}`
    hal.drawText(teksSaldo, { x: MARGIN + lebarTabel - 10 - tebal.widthOfTextAtSize(teksSaldo, HURUF), y: y + 5, size: HURUF, font: tebal, color: saldo < 0 ? rgb(0.75, 0.1, 0.1) : NAVY })
  }

  return doc.save()
}

export async function unduhPdfKas(baris, keluar = [], pinjaman = []) {
  const bytes = await buatPdfKas(baris, keluar, pinjaman)
  await simpanBerkas(new Blob([bytes], { type: 'application/pdf' }), 'Kas.pdf')
}
