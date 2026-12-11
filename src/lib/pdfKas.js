import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { formatTanggal, formatRupiah } from './kasApi.js'

// PDF Kas: A4 tegak, huruf 14, judul kolom diulang di tiap halaman.
const A4 = [595.28, 841.89]
const MARGIN = 36
const HURUF = 14
const TINGGI_BARIS = 30
const NAVY = rgb(0x1f / 255, 0x38 / 255, 0x64 / 255)
const ZEBRA = rgb(0xed / 255, 0xed / 255, 0xed / 255)
const GARIS = rgb(0.75, 0.75, 0.75)

// Huruf standar PDF hanya mengenal Latin-1; karakter lain diganti agar tidak error.
const aman = (s) => String(s).replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')

export async function buatPdfKas(baris) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold)

  const lebarTabel = A4[0] - MARGIN * 2
  const kolom = [
    { judul: 'No.', lebar: 44, rata: 'tengah' },
    { judul: 'Tanggal', lebar: 150, rata: 'kanan' },
    { judul: 'Penerima', lebar: lebarTabel - 44 - 150 - 110, rata: 'kiri' },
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

  const barisTabel = (hal, y, isi, { f = font, latar = null, warna } = {}) => {
    if (latar) hal.drawRectangle({ x: MARGIN, y, width: lebarTabel, height: TINGGI_BARIS, color: latar })
    let x = MARGIN
    kolom.forEach((k, i) => {
      tulis(hal, isi[i], k, x, y, f, warna)
      x += k.lebar
    })
    hal.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + lebarTabel, y }, thickness: 0.5, color: GARIS })
  }

  const judulHal = (hal) => {
    hal.drawText('Kas', { x: MARGIN, y: A4[1] - MARGIN - 18, size: 20, font: tebal, color: NAVY })
    return A4[1] - MARGIN - 36 - TINGGI_BARIS
  }

  let hal = doc.addPage(A4)
  let y = judulHal(hal)
  const kepala = (h, yy) => barisTabel(h, yy, kolom.map((k) => k.judul), { f: tebal, latar: NAVY, warna: rgb(1, 1, 1) })
  kepala(hal, y)
  y -= TINGGI_BARIS

  let total = 0
  baris.forEach((b, i) => {
    if (y < MARGIN + TINGGI_BARIS * 2) {
      hal = doc.addPage(A4)
      y = A4[1] - MARGIN - TINGGI_BARIS
      kepala(hal, y)
      y -= TINGGI_BARIS
    }
    total += Number(b.nominal) || 0
    barisTabel(hal, y, [String(i + 1), formatTanggal(b.tanggal), b.penerima, formatRupiah(b.nominal)], {
      latar: i % 2 === 1 ? ZEBRA : null,
    })
    y -= TINGGI_BARIS
  })

  if (y < MARGIN) {
    hal = doc.addPage(A4)
    y = A4[1] - MARGIN - TINGGI_BARIS
  }
  barisTabel(hal, y, ['', '', 'Total kas', formatRupiah(total)], { f: tebal, latar: rgb(0xd6 / 255, 0xe4 / 255, 0xf5 / 255) })

  return doc.save()
}

export async function unduhPdfKas(baris) {
  const bytes = await buatPdfKas(baris)
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'Kas.pdf'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
