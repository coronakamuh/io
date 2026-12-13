import JSZip from 'jszip'
import { proper } from './proper.js'

// Template = file Excel asli Anda (sheet LOT, SUMBER, INDEX, INDEX (2), print folio, Laporan Kas) tanpa isi nama.
// Hanya data yang diganti; gaya, ukuran sel, border, dan pengaturan cetak dibiarkan persis seperti aslinya.

export const MAKS_NAMA = 240 // print folio 4 blok x 60 = 240 (INDEX 240, LOT 252 kotak)
// INDEX: 240 nomor (baris 3-242). Template asli hanya sampai baris 230, jadi baris 231-242
// ditambahkan saat ekspor (salinan baris 230); huruf tidak berubah. Tinggi baris 18 pt (kelipatan 0,75 pt, jadi
// tidak dibulatkan Excel): 40 nomor + judul muat A4 dengan sisa 24 pt, halaman lain sisa sekitar 79 pt.
const INDEX_BARIS_TEMPLATE = 230
const INDEX_BARIS_AKHIR = 242
const TINGGI_INDEX = '18'
const KOLOM_NAMA_INDEX = ['B', 'U', 'AN', 'BG', 'BZ', 'CS']

// Salin satu baris XML ke nomor baris baru: nomor baris di semua alamat sel dan rumus ikut diganti.
function salinBaris(xmlBaris, dari, ke) {
  return xmlBaris
    .replace(new RegExp(`(<row r=")${dari}(")`), (m, a, z) => `${a}${ke}${z}`)
    .replace(new RegExp(`(\\br="[A-Z]{1,3})${dari}(")`, 'g'), (m, a, z) => `${a}${ke}${z}`)
    .replace(new RegExp(`(ref="[A-Z]{1,3})${dari}(")`, 'g'), (m, a, z) => `${a}${ke}${z}`)
    .replace(new RegExp(`\\b([A-Z]{1,3})${dari}\\b(?![^<]*>)`, 'g'), (m, k) => `${k}${ke}`)
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function sel(ref, gaya, formula, nilai) {
  const s = gaya ? ` s="${gaya}"` : ''
  if (typeof nilai === 'number') return `<c r="${ref}"${s}><f>${esc(formula)}</f><v>${nilai}</v></c>`
  return `<c r="${ref}"${s} t="str"><f>${esc(formula)}</f><v>${esc(nilai)}</v></c>`
}

// ---- SUMBER: daftar nama mentah di kolom A -------------------------------------------
function buatSumber(xml, daftar) {
  const baris = daftar
    .map(
      (nama, i) =>
        `<row r="${i + 1}" spans="1:2"><c r="A${i + 1}" s="1" t="inlineStr"><is><t>${esc(nama)}</t></is></c><c r="B${i + 1}" s="1"/></row>`,
    )
    .join('')
  const dim = `A1:B${Math.max(1, daftar.length)}`
  return xml
    .replace(/<dimension ref="[^"]*"\s*\/>/, `<dimension ref="${dim}"/>`)
    .replace(/<sheetData\s*\/>|<sheetData>[\s\S]*?<\/sheetData>/, `<sheetData>${baris}</sheetData>`)
}

// ---- LOT: 6 kotak per baris, satu sel nama per lot (tanpa sel nomor), tinggi 3 cm ----------
// Rumus di template: INDEX(SUMBER!$A:$A,(ROW()-1)*6+COLUMN()), satu kata per baris.
// Di sini nilai tersimpan nama diisi dan tinggi baris dipastikan 3 cm.
const LOT_PER_BARIS = 6
const LOT_BARIS_MAKS = 42 // 42 baris x 6 = 252 kotak (7 halaman penuh, kotak kosong ikut tercetak)
const TINGGI_LOT = '85.15' // 3 cm
const LOT_BARIS_PER_HALAMAN = 6 // 6 baris lot per halaman A4 landscape

// Gaya sel nama LOT dengan huruf 20 (untuk nama pendek). Template tidak selalu menyimpannya, jadi dibuat saat ekspor:
// salinan gaya sel LOT yang dipakai template, dengan font yang sama tetapi ukuran 20. Mengembalikan styles.xml baru
// dan nomor gayanya; kalau gagal, nomor gaya LOT asli dipakai (nama tetap tercetak, hanya hurufnya tidak diperbesar).
function tambahGayaLot20(stylesXml, lotXml) {
  const dasar = Number((lotXml.match(/<c r="[A-F]\d+" s="(\d+)"/) || [])[1])
  const blokXf = stylesXml.match(/<cellXfs count="(\d+)">([\s\S]*?)<\/cellXfs>/)
  const blokFont = stylesXml.match(/<fonts count="(\d+)"([^>]*)>([\s\S]*?)<\/fonts>/)
  if (!Number.isFinite(dasar) || !blokXf || !blokFont) return { xml: stylesXml, gaya: Number.isFinite(dasar) ? dasar : 0 }
  const xfs = blokXf[2].match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) || []
  const fonts = blokFont[3].match(/<font\b[^>]*?(?:\/>|>[\s\S]*?<\/font>)/g) || []
  const xfDasar = xfs[dasar]
  const fontId = Number((xfDasar && xfDasar.match(/fontId="(\d+)"/) || [])[1])
  if (!xfDasar || !Number.isFinite(fontId) || !fonts[fontId]) return { xml: stylesXml, gaya: dasar }
  const fontBaru = fonts[fontId].replace(/<sz val="[^"]*"/, '<sz val="20"')
  const xfBaru = xfDasar.replace(/fontId="\d+"/, `fontId="${fonts.length}"`)
  const xml = stylesXml
    .replace(blokFont[0], `<fonts count="${fonts.length + 1}"${blokFont[2]}>${blokFont[3]}${fontBaru}</fonts>`)
    .replace(blokXf[0], `<cellXfs count="${xfs.length + 1}">${blokXf[2]}${xfBaru}</cellXfs>`)
  return { xml, gaya: xfs.length }
}

// Judul kolom print folio: latar maroon, huruf putih tebal. Isi sel tabel print folio diratakan tengah (kiri-kanan dan atas-bawah), kecuali daftar nama dan sel "Rp." yang rata kiri. Garis KELILING tabel print folio diberi warna hijau (sama dengan bingkai header); garis dalam tetap seperti template.
// Jenis garis tidak diubah, hanya warna sisi terluar; salinan border dan gaya sel dibuat khusus sheet ini
// supaya sheet lain tidak ikut berubah.
const WARNA_GARIS_LEMBARAN = 'FF1B5E3A'
function hijaukanGarisLembaran(stylesXml, sheetXml) {
  const blokB = stylesXml.match(/<borders count="(\d+)">([\s\S]*?)<\/borders>/)
  const blokXf = stylesXml.match(/<cellXfs count="(\d+)">([\s\S]*?)<\/cellXfs>/)
  if (!blokB || !blokXf) return { styles: stylesXml, sheet: sheetXml }
  const borders = blokB[2].match(/<border\b[^>]*?(?:\/>|>[\s\S]*?<\/border>)/g) || []
  const xfs = blokXf[2].match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) || []
  const idBorder = (i) => Number(((xfs[i] || '').match(/borderId="(\d+)"/) || [])[1])
  const adaGaris = (i) => /style="/.test(borders[idBorder(i)] || '')
  const sel = [...sheetXml.matchAll(/<c\b[^>]*? r="([A-Z]+)(\d+)"[^>]*? s="(\d+)"/g)].map((m) => ({ k: m[1], r: Number(m[2]), s: Number(m[3]) }))
  const bergaris = sel.filter((c) => adaGaris(c.s))
  if (bergaris.length === 0) return { styles: stylesXml, sheet: sheetXml }
  // baris 1 = kop (gambar header sudah punya bingkai sendiri): tanpa garis sel. Tabel dimulai dari baris 2.
  const rKop = Math.min(...bergaris.map((c) => c.r))
  const rMin = rKop + 1
  const rMax = Math.max(...bergaris.map((c) => c.r))
  const kiri = 'A'
  const kanan = 'L'
  const blokFont = stylesXml.match(/<fonts count="(\d+)"([^>]*)>([\s\S]*?)<\/fonts>/)
  const blokFill = stylesXml.match(/<fills count="(\d+)">([\s\S]*?)<\/fills>/)
  const fonts = blokFont ? blokFont[3].match(/<font\b[^>]*?(?:\/>|>[\s\S]*?<\/font>)/g) || [] : []
  const fills = blokFill ? blokFill[2].match(/<fill\b[^>]*?(?:\/>|>[\s\S]*?<\/fill>)/g) || [] : []
  const fontBaru = []
  const petaFont = new Map()
  const fillBaru = []
  // judul kolom (baris kedua tabel): latar maroon, huruf putih tebal
  const JUDUL_FILL = '<fill><patternFill patternType="solid"><fgColor rgb="FF800000"/><bgColor indexed="64"/></patternFill></fill>'
  const idFill = (xml) => {
    let i = fillBaru.indexOf(xml)
    if (i < 0) i = fillBaru.push(xml) - 1
    return fills.length + i
  }
  // sel nomor (kolom A, D, G, J) di baris data: huruf maroon, tidak tebal
  const jadikanNomor = (x) => {
    const fid = Number((x.match(/fontId="(\d+)"/) || [])[1])
    if (!blokFont || !Number.isFinite(fid) || !fonts[fid]) return x
    const kunciF = `nomor${fid}`
    if (!petaFont.has(kunciF)) {
      let f = fonts[fid].replace(/<(b|color)\b[^>]*?\/>/g, '')
      f = f.replace(/^<font\b([^>]*?)\/>$/, '<font$1></font>')
      f = /<sz\b/.test(f) ? f.replace(/(<sz\b[^>]*?\/>)/, '$1<color rgb="FF666666"/>') : f.replace(/<\/font>$/, '<color rgb="FF666666"/></font>')
      petaFont.set(kunciF, fonts.length + fontBaru.length)
      fontBaru.push(f)
    }
    return x.replace(/fontId="\d+"/, `fontId="${petaFont.get(kunciF)}"`).replace(/ applyFont="[^"]*"/g, '').replace(/<xf\b/, '<xf applyFont="1"')
  }
  const jadikanJudul = (x) => {
    const fid = Number((x.match(/fontId="(\d+)"/) || [])[1])
    if (!blokFont || !blokFill || !Number.isFinite(fid) || !fonts[fid]) return x
    if (!petaFont.has(fid)) {
      let f = fonts[fid].replace(/<(b|color)\b[^>]*?\/>/g, '')
      f = f.replace(/^<font\b([^>]*?)\/>$/, '<font$1></font>').replace(/^(<font\b[^>]*?>)/, '$1<b/>')
      f = f.replace(/(<sz\b[^>]*?\/>)/, '$1<color rgb="FFFFFFFF"/>')
      if (!/<color/.test(f)) f = f.replace(/<\/font>$/, '<color rgb="FFFFFFFF"/></font>')
      petaFont.set(fid, fonts.length + fontBaru.length)
      fontBaru.push(f)
    }
    return x
      .replace(/fontId="\d+"/, `fontId="${petaFont.get(fid)}"`)
      .replace(/fillId="\d+"/, `fillId="${idFill(JUDUL_FILL)}"`)
      .replace(/ apply(Font|Fill)="[^"]*"/g, '')
      .replace(/<xf\b/, '<xf applyFont="1" applyFill="1"')
  }
  const borderBaru = []
  const petaBorder = new Map()
  const xfBaru = []
  const petaXf = new Map()
  // sel gabungan: ujung kanan dan bawahnya ditentukan oleh luas gabungan, dan gayanya dibaca dari sel kiri-atas
  const noKolom = (h) => [...h].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0)
  const gabungan = new Map()
  for (const m of sheetXml.matchAll(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g)) {
    gabungan.set(`${m[1]}${m[2]}`, { k2: m[3], r2: Number(m[4]) })
  }
  const sisiDari = (c) => {
    const g = gabungan.get(`${c.k}${c.r}`)
    const k2 = g ? g.k2 : c.k
    const r2 = g ? g.r2 : c.r
    return [c.k === kiri && 'left', noKolom(k2) >= noKolom(kanan) && 'right', c.r === rMin && 'top', r2 >= rMax && 'bottom'].filter(Boolean)
  }
  const hasil = new Map()
  const ratakan = (x, mode) => {
    const lama = (x.match(/<alignment\b([^>]*?)\/>/) || [])[1] || ''
    const jaga = ['wrapText', 'shrinkToFit'].map((n) => (new RegExp(`${n}="[^"]*"`).exec(lama) || [''])[0]).filter(Boolean).join(' ')
    const al = `<alignment horizontal="${mode}" vertical="center"${jaga ? ' ' + jaga : ''}/>`
    let y = x.replace(/<alignment\b[^>]*?\/>/, '')
    y = /\/>$/.test(y) ? y.replace(/\/>$/, `>${al}</xf>`) : y.replace(/^(<xf\b[^>]*?>)/, `$1${al}`)
    if (!/applyAlignment=/.test(y)) y = y.replace(/<xf\b/, '<xf applyAlignment="1"')
    return y
  }
  for (const c of sel) {
    if (!xfs[c.s]) continue
    const sisi = adaGaris(c.s) && c.r !== rKop ? sisiDari(c) : []
    // daftar nama (kolom B, E, H, K) dan sel "Rp." di kanan bawah rata kiri; selain itu rata tengah
    const kiriSaja = (['B', 'E', 'H', 'K'].includes(c.k) && c.r >= rMin + 1 && c.r <= rMax - 2) || (c.k === 'J' && c.r >= rMax - 1)
    const mode = kiriSaja ? 'left' : 'center'
    const judul = c.r === rMin
    const kop = c.r === rKop
    const nomor = ['A', 'D', 'G', 'J'].includes(c.k) && c.r >= rMin + 1 && c.r <= rMax - 2
    const kunci = `${c.s}|${sisi.join(',')}|${mode}|${judul}|${kop}|${nomor}`
    if (!petaXf.has(kunci)) {
      let x = xfs[c.s]
      if (kop) {
        x = x.replace(/borderId="\d+"/, 'borderId="0"')
        if (!/applyBorder=/.test(x)) x = x.replace(/<xf\b/, '<xf applyBorder="1"')
      } else if (sisi.length > 0) {
        const bid = idBorder(c.s)
        const bk = `${bid}|${sisi.join(',')}`
        if (!petaBorder.has(bk)) {
          let bb = borders[bid]
          for (const nm of sisi) {
            bb = bb.replace(new RegExp(`<${nm}\\b([^>]*?)>[\\s\\S]*?</${nm}>`), (u, atr) =>
              /style="/.test(atr) ? `<${nm}${atr}><color rgb="${WARNA_GARIS_LEMBARAN}"/></${nm}>` : u,
            )
          }
          petaBorder.set(bk, borders.length + borderBaru.length)
          borderBaru.push(bb)
        }
        x = x.replace(/borderId="\d+"/, `borderId="${petaBorder.get(bk)}"`)
        if (!/applyBorder=/.test(x)) x = x.replace(/<xf\b/, '<xf applyBorder="1"')
      }
      petaXf.set(kunci, xfs.length + xfBaru.length)
      xfBaru.push(ratakan(judul ? jadikanJudul(x) : nomor ? jadikanNomor(x) : x, mode))
    }
    hasil.set(`${c.k}${c.r}`, petaXf.get(kunci))
  }
  if (xfBaru.length === 0) return { styles: stylesXml, sheet: sheetXml }
  let styles = stylesXml
    .replace(blokB[0], `<borders count="${borders.length + borderBaru.length}">${blokB[2]}${borderBaru.join('')}</borders>`)
    .replace(blokXf[0], `<cellXfs count="${xfs.length + xfBaru.length}">${blokXf[2]}${xfBaru.join('')}</cellXfs>`)
  if (fontBaru.length > 0) styles = styles.replace(blokFont[0], `<fonts count="${fonts.length + fontBaru.length}"${blokFont[2]}>${blokFont[3]}${fontBaru.join('')}</fonts>`)
  if (fillBaru.length > 0) styles = styles.replace(blokFill[0], `<fills count="${fills.length + fillBaru.length}">${blokFill[2]}${fillBaru.join('')}</fills>`)
  const sheet = sheetXml.replace(/(<c\b[^>]*? r="([A-Z]+\d+)"[^>]*? s=")(\d+)(")/g, (u, a, ref, n, c) => (hasil.has(ref) ? a + hasil.get(ref) + c : u))
  return { styles, sheet }
}

function sisipkanPemisahHalaman(xml) {
  const brk = []
  for (let r = LOT_BARIS_PER_HALAMAN; r < LOT_BARIS_MAKS; r += LOT_BARIS_PER_HALAMAN) {
    brk.push(`<brk id="${r}" max="16383" man="1"/>`)
  }
  const bersih = xml.replace(/<rowBreaks[\s\S]*?<\/rowBreaks>/, '')
  if (brk.length === 0) return bersih
  const blok = `<rowBreaks count="${brk.length}" manualBreakCount="${brk.length}">${brk.join('')}</rowBreaks>`
  return bersih.replace(/(<pageSetup[^>]*\/>)(<headerFooter[\s\S]*?<\/headerFooter>)?/, (m) => m + blok)
}

function buatLot(xml, daftar, gayaLot20) {
  const barisSeragam = xml.replace(/<row r="(\d+)"([^>]*?)(\/?>)/g, (utuh, noStr, atribut, tutup) => {
    const r = Number(noStr)
    if (r > LOT_BARIS_MAKS) return utuh
    const atrib = atribut.replace(/\s+ht="[^"]*"/, '').replace(/\s+customHeight="[^"]*"/, '')
    return `<row r="${r}"${atrib} ht="${TINGGI_LOT}" customHeight="1"${tutup}`
  })
  const terisi = barisSeragam.replace(
    /<c r="([A-F])(\d+)"([^>/]*)>((?:(?!<\/c>)[\s\S])*)<\/c>/g,
    (utuh, kol, noStr, atribut, isi) => {
      const r = Number(noStr)
      if (r > LOT_BARIS_MAKS) return utuh
      const slot = (r - 1) * LOT_PER_BARIS + (kol.charCodeAt(0) - 64)
      const asli = daftar[slot - 1] || ''
      // "ERTE 1" dst. tetap satu baris; nama lain: spasi jadi baris baru.
      const nama = /^ERTE /.test(asli) ? asli : asli.replace(/\s+/g, '\n')
      const formula = (isi.match(/<f[\s\S]*?(?:<\/f>|\/>)/) || [''])[0]
      // Satu kata sampai 6 karakter, ERTE n, dan nama dua baris yang tiap katanya maksimal 4 karakter memakai font 20.
      const besar = /^[^\s]{1,6}$/.test(asli) || /^ERTE \d$/.test(asli) || /^\S{1,4}( \S{1,4})+$/.test(asli)
      const atr = besar ? atribut.replace(/\ss="\d+"/, ` s="${gayaLot20}"`) : atribut
      return `<c r="${kol}${r}"${atr}>${formula}<v>${esc(nama)}</v></c>`
    },
  )
  return sisipkanPemisahHalaman(terisi)
}

// ---- INDEX dan INDEX (2): nama = PROPER(SUMBER!A{baris-2}) di 6 blok -------------------
function perluasIndex(xml) {
  if (!/<row r="230"/.test(xml) || /<row r="231"/.test(xml)) return xml
  const barisAsli = (xml.match(/<row r="230"[\s\S]*?<\/row>/) || [''])[0]
  if (!barisAsli) return xml
  let tambahan = ''
  for (let r = INDEX_BARIS_TEMPLATE + 1; r <= INDEX_BARIS_AKHIR; r++) {
    // sel nomor (kolom A, T, AM, BF, BY, CR) berisi nomor urut = baris - 2
    tambahan += salinBaris(barisAsli, INDEX_BARIS_TEMPLATE, r).replace(
      /(<c r="[A-Z]{1,3}\d+" s="\d+"><v>)\d+(<\/v><\/c>)/g,
      (m, awal, akhir) => `${awal}${r - 2}${akhir}`,
    )
  }
  return xml
    .replace(barisAsli, barisAsli + tambahan)
    .replace(/(<dimension ref="A1:[A-Z]+)230"/, (m, awal) => `${awal}${INDEX_BARIS_AKHIR}"`)
    .replace(/(<conditionalFormatting sqref="[A-Z]+3:[A-Z]+)230"/g, (m, awal) => `${awal}${INDEX_BARIS_AKHIR}"`)
    .replace(/<row r="(\d+)"([^>]*?)\sht="[^"]*"/g, (utuh, noStr, atribut) =>
      Number(noStr) >= 3 && Number(noStr) <= INDEX_BARIS_AKHIR ? `<row r="${noStr}"${atribut} ht="${TINGGI_INDEX}"` : utuh,
    )
}

// INDEX3 F4 = sheet baru untuk judul kolom bernomor 205-255 (INDEX F4 = 1-102, INDEX2 F4 = 103-204 tidak berubah,
// tetap 36 halaman). Dibuat saat ekspor dari salinan INDEX2 (sheet4): hanya 3 blok pertama yang dipakai, yaitu
// 205-221, 222-238, dan 239-255 (masing-masing 17 kolom; nomor 241-255 hanya judul kolom kosong untuk cadangan).
// Gaya, garis diagonal judul, zebra, lebar kolom, dan rumus nama ikut tersalin. Blok pertama, kedua, ketiga mulai
// di kolom 1, 20, 39. Total 3 blok x 6 halaman = 18 halaman.
const BLOK_INDEX3 = [
  { awal: 1, isi: 17, nomorAwal: 205 },
  { awal: 20, isi: 17, nomorAwal: 222 },
  { awal: 39, isi: 17, nomorAwal: 239 },
]
const KOLOM_AKHIR_INDEX3 = 57 // kolom BE
const NAMA_SHEET_INDEX3 = 'INDEX3 F4'

function hurufKol(n) {
  let h = ''
  for (; n > 0; n = Math.floor((n - 1) / 26)) h = String.fromCharCode(65 + ((n - 1) % 26)) + h
  return h
}
function nomorKol(h) {
  return [...h].reduce((j, c) => j * 26 + c.charCodeAt(0) - 64, 0)
}

function potongKeIndex3(xml) {
  let out = xml.replace(/<row r="(\d+)"([^>]*)>([\s\S]*?)<\/row>/g, (utuh, noStr, atribut, isi) => {
    const r = Number(noStr)
    const sisa = isi.replace(/<c r="([A-Z]{1,3})\d+"[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g, (c, kol) => {
      const k = nomorKol(kol)
      if (k > KOLOM_AKHIR_INDEX3) return ''
      const blok = BLOK_INDEX3.find((b) => k >= b.awal && k < b.awal + 19)
      if (!blok || k - blok.awal >= 2 + blok.isi) return ''
      if (r === 2 && k - blok.awal >= 2) {
        return c.replace(/(<v>)\d+(<\/v>)/, (x, a, z) => `${a}${blok.nomorAwal + (k - blok.awal - 2)}${z}`)
      }
      return c
    })
    return `<row r="${noStr}"${atribut.replace(/spans="1:\d+"/, `spans="1:${KOLOM_AKHIR_INDEX3}"`)}>${sisa}</row>`
  })
  out = out.replace(/(<dimension ref="A1:)[A-Z]+(\d+")/, (m, a, z) => `${a}${hurufKol(KOLOM_AKHIR_INDEX3)}${z}`)
  // zebra: hanya untuk 3 blok yang dipakai
  out = out.replace(/<conditionalFormatting sqref="([A-Z]+)3:([A-Z]+)(\d+)">[\s\S]*?<\/conditionalFormatting>/g, (cf, k1, k2, baris) => {
    const awal = nomorKol(k1)
    const blok = BLOK_INDEX3.find((b) => b.awal + 1 === awal)
    if (!blok) return ''
    return cf.replace(/sqref="[^"]*"/, `sqref="${k1}3:${hurufKol(awal + blok.isi)}${baris}"`)
  })
  // sheet baru tidak punya berkas pengaturan printer sendiri,
  // dan punya penanda unik sendiri (bukan kembar dengan INDEX2)
  return out
    .replace(/(<pageSetup\b[^>]*?)\sr:id="[^"]*"/, '$1')
    .replace(/xr:uid="\{[^}]*\}"/, 'xr:uid="{7C1E4B52-9A3D-4E68-B0F1-2D5A8C3E9F10}"')
}

function tambahSheetIndex3(wb, rels, tipe) {
  return {
    wb: wb.replace(/(<sheet name="INDEX2 F4"[^>]*\/>)/, `$1<sheet name="${NAMA_SHEET_INDEX3}" sheetId="10" r:id="rId13"/>`),
    rels: rels.replace('</Relationships>', '<Relationship Id="rId13" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet7.xml"/></Relationships>'),
    tipe: tipe.replace('</Types>', '<Override PartName="/xl/worksheets/sheet7.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
  }
}

// INDEX F4 dan INDEX2 F4 dicetak di kertas A4 (kode 9), boleh bolak-balik (dua sisi, balik sisi panjang).
// Skala, huruf, dan lebar kolom dibiarkan seperti template. Margin kiri = kanan (0,35") supaya sisi depan dan
// belakang sejajar; margin atas = bawah (0,3") dan rata tengah vertikal dihidupkan. Satu blok dibagi rata 6 halaman x 40 nomor lewat
// pemisah halaman manual: jumlah halaman genap, jadi tiap blok selalu mulai di sisi depan lembar.
const KERTAS_A4 = '9'
const MARGIN_KIRI_KANAN = '0.35'
const MARGIN_ATAS_BAWAH = '0.3' // atas = bawah, ditambah rata tengah vertikal: jarak atas dan bawah tabel sama
const INDEX_BARIS_JUDUL = 2 // baris 1-2 = judul kolom (hanya di halaman pertama blok)
const INDEX_NOMOR_PER_HALAMAN = 40 // 6 halaman x 40 = 240 nomor

function siapkanCetakIndex(xml) {
  let out = xml.replace(/(<pageSetup\b[^>]*?)\spaperSize="\d+"/, (m, awal) => `${awal} paperSize="${KERTAS_A4}"`)
  out = out.replace(/(<pageMargins\b[^>]*?)\sleft="[^"]*"([^>]*?)\sright="[^"]*"/, (m, a, b) =>
    `${a} left="${MARGIN_KIRI_KANAN}"${b} right="${MARGIN_KIRI_KANAN}"`,
  )
  out = out.replace(/(<pageMargins\b[^>]*?)\stop="[^"]*"([^>]*?)\sbottom="[^"]*"/, (m, a, b) =>
    `${a} top="${MARGIN_ATAS_BAWAH}"${b} bottom="${MARGIN_ATAS_BAWAH}"`,
  )
  out = out.replace(/<printOptions\b([^>]*?)\/>/, (m, atribut) =>
    /verticalCentered=/.test(atribut) ? m : `<printOptions${atribut} verticalCentered="1"/>`,
  )
  const brk = []
  for (let r = INDEX_BARIS_JUDUL + INDEX_NOMOR_PER_HALAMAN; r < INDEX_BARIS_AKHIR; r += INDEX_NOMOR_PER_HALAMAN) {
    brk.push(`<brk id="${r}" max="16383" man="1"/>`)
  }
  const blok = `<rowBreaks count="${brk.length}" manualBreakCount="${brk.length}">${brk.join('')}</rowBreaks>`
  out = out.replace(/<rowBreaks[\s\S]*?<\/rowBreaks>/, '')
  return out.replace(/(<pageSetup[^>]*\/>)(<headerFooter[\s\S]*?<\/headerFooter>)?/, (m) => m + blok)
}

function buatIndex(xmlAsli, daftar, sebagianIndex3 = false) {
  const diperluas = perluasIndex(xmlAsli)
  const xml = siapkanCetakIndex(sebagianIndex3 ? potongKeIndex3(diperluas) : diperluas)
  const pola = new RegExp(`<c r="(${KOLOM_NAMA_INDEX.join('|')})(\\d+)"([^>]*)>(?:(?!</c>)[\\s\\S])*</c>`, 'g')
  return xml.replace(pola, (utuh, kol, noStr, atribut) => {
    const r = Number(noStr)
    if (r < 3 || r > INDEX_BARIS_AKHIR) return utuh
    const gaya = (atribut.match(/\ss="(\d+)"/) || [])[1]
    return sel(`${kol}${r}`, gaya, `PROPER(SUMBER!A${r - 2})`, proper(daftar[r - 3] || ''))
  })
}

// ---- print folio: daftar iuran, 4 blok x 60 baris (240 nomor) (nomor tetap, nama kapital dari SUMBER) ---
const KOLOM_LEMBARAN = { B: 'A', E: 'D', H: 'G', K: 'J' } // kolom nama -> kolom nomor

// Lebar huruf kapital (per 1000 em, mirip Arial) x 0,85 untuk font Aptos Narrow 11 pt.
const LEBAR_HURUF = {A:667,B:667,C:722,D:722,E:667,F:611,G:778,H:722,I:278,J:500,K:667,L:556,M:833,N:722,O:778,P:667,Q:778,R:722,S:667,T:611,U:722,V:667,W:944,X:667,Y:667,Z:611,' ':278,'.':278,"'":191,'-':333}
const BATAS_LEBAR_PX = 107 // kolom nama 16,14 karakter (~118 px) dikurangi spasi dan tepi
const GAYA_FONT_11 = { 91: 97, 92: 98, 93: 99, 94: 100, 95: 101 } // gaya nama -> gaya yang sama dengan font 11

const NAMA_DIPERKECIL = new Set(['TONI SUGIARTO']) // diperkecil 1 pt atas permintaan

function terlaluLebar(nama) {
  if (NAMA_DIPERKECIL.has(nama.toUpperCase().trim())) return true
  const px = [...nama.toUpperCase()].reduce((j, c) => j + (LEBAR_HURUF[c] ?? 600), 0) * 0.85 * 0.016 * (11 / 12)
  return px > BATAS_LEBAR_PX
}

// Template asli: 56 baris data (3-58) + footer (59-60). Diperluas jadi 60 baris data (3-62) + footer (63-64):
// baris 58-61 salinan baris tengah (57), baris 62 = baris akhir asli (bergaris bawah), footer bergeser 4 baris.
const LEMBARAN_BARIS_AKHIR = 62
const TINGGI_LEMBARAN = '13.5' // 60 baris x 13,5 pt (18 px) + header 112,5 pt + judul + footer tetap muat 1 halaman Legal
const BLOK_LEMBARAN = 60 // nomor kolom ke-2, 3, 4 = +60, +120, +180

function perluasLembaran(xml) {
  if (!/<row r="58"/.test(xml) || /<row r="63"/.test(xml)) return xml
  const ambil = (n) => (xml.match(new RegExp(`<row r="${n}"[\\s\\S]*?</row>`)) || [''])[0]
  const [b57, b58, b59, b60] = [57, 58, 59, 60].map(ambil)
  if (!b57 || !b58 || !b59 || !b60) return xml
  let baru = ''
  for (let r = 58; r <= 61; r++) baru += salinBaris(b57, 57, r)
  baru += salinBaris(b58, 58, 62) + salinBaris(b59, 59, 63) + salinBaris(b60, 60, 64)
  let out = xml.replace(b57 + b58 + b59 + b60, b57 + baru)
  if (out === xml) return xml
  out = out
    .replace(/<dimension ref="A1:L60"\/>/, '<dimension ref="A1:L64"/>')
    .replace(/<mergeCell ref="([AEJ])59:([DIL])60"\/>/g, (m, a, z) => `<mergeCell ref="${a}63:${z}64"/>`)
    .replace(/(<conditionalFormatting sqref="[A-Z]+3:[A-Z]+)58"/g, (m, awal) => `${awal}${LEMBARAN_BARIS_AKHIR}"`)
    // nomor urut: kolom A = baris-2, D/G/J = +60/+120/+180
    .replace(/<c r="([ADGJ])(\d+)"([^>/]*)><v>\d+<\/v><\/c>/g, (m, kol, noStr, atribut) => {
      const r = Number(noStr)
      if (r < 3 || r > LEMBARAN_BARIS_AKHIR) return m
      const blok = { A: 0, D: 1, G: 2, J: 3 }[kol]
      return `<c r="${kol}${r}"${atribut}><v>${r - 2 + blok * BLOK_LEMBARAN}</v></c>`
    })
    .replace(/<row r="(\d+)"([^>]*?)\sht="[^"]*"/g, (m, noStr, atribut) =>
      Number(noStr) >= 3 && Number(noStr) <= LEMBARAN_BARIS_AKHIR ? `<row r="${noStr}"${atribut} ht="${TINGGI_LEMBARAN}"` : m,
    )
  return out
}

// Kolom nama (B, E, H, K) dilebarkan 1 huruf: 15,14 -> 16,14.
const KOLOM_NAMA_LEMBARAN = [2, 5, 8, 11]
const LEBAR_NAMA_LEMBARAN = '16.140625'

function lebarkanKolomNama(xml) {
  return xml.replace(/<col\b[^>]*\/>/g, (tag) => {
    const min = Number((tag.match(/\smin="(\d+)"/) || [])[1])
    const max = Number((tag.match(/\smax="(\d+)"/) || [])[1])
    if (min !== max || !KOLOM_NAMA_LEMBARAN.includes(min)) return tag
    return tag.replace(/\swidth="[^"]*"/, ` width="${LEBAR_NAMA_LEMBARAN}"`)
  })
}

// Judul kolom iuran di baris 2 (C, F, I, L): "Rp" diganti "10".
const JUDUL_IURAN = '10'

function gantiJudulIuran(xml) {
  return xml.replace(/<c r="([CFIL])2"([^>]*?) t="s"><v>2<\/v><\/c>/g, (m, kol, atribut) =>
    `<c r="${kol}2"${atribut} t="inlineStr"><is><t>${JUDUL_IURAN}</t></is></c>`,
  )
}

// Header baru print folio: satu gambar banner selebar tabel (kolom A-L, baris 1), mengganti logo, kotak, dan judul lama.
const TINGGI_HEADER_LEMBARAN = '112.5' // 150 px; lebar kolom A-L = 776 px, gambar berbanding 5,2 : 1
const DRAWING_HEADER_LEMBARAN = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>12</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Header folio"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="7391400" cy="1428750"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`
const RELS_DRAWING_HEADER_LEMBARAN = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/header-folio.png"/></Relationships>`

async function muatHeaderFolio() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}header-folio.png`)
    if (res.ok) return new Uint8Array(await res.arrayBuffer())
  } catch {
    // tanpa gambar header baru, header lama dari template tetap dipakai
  }
  return null
}

function buatLembaran(xmlAsli, daftar, pakaiHeaderBaru = false) {
  let xml = gantiJudulIuran(lebarkanKolomNama(perluasLembaran(xmlAsli)))
  if (pakaiHeaderBaru) xml = xml.replace(/(<row r="1"[^>]*?\sht=")[^"]*(")/, `$1${TINGGI_HEADER_LEMBARAN}$2`)
  const nomor = new Map()
  for (const m of xml.matchAll(/<c r="([ADGJ])(\d+)"[^>/]*><v>(\d+)<\/v><\/c>/g)) {
    nomor.set(`${m[1]}${m[2]}`, Number(m[3]))
  }
  return xml.replace(
    /<c r="([BEHK])(\d+)"([^>/]*)>((?:(?!<\/c>)[\s\S])*)<\/c>/g,
    (utuh, kol, noStr, atribut, isi) => {
      const r = Number(noStr)
      if (r < 3 || r > LEMBARAN_BARIS_AKHIR) return utuh
      const no = nomor.get(`${KOLOM_LEMBARAN[kol]}${r}`)
      const formula = (isi.match(/<f[\s\S]*?(?:<\/f>|\/>)/) || [''])[0]
      if (!formula || !no) return utuh
      const nama = daftar[no - 1] || ''
      let atr = atribut
      if (terlaluLebar(nama)) {
        atr = atr.replace(/\ss="(\d+)"/, (m, s) => (GAYA_FONT_11[s] ? ` s="${GAYA_FONT_11[s]}"` : m))
      }
      return `<c r="${kol}${r}"${atr}>${formula}<v>${esc(nama)}</v></c>`
    },
  )
}

// ---- Bagian lain: hitung ulang, hapus calcChain, area cetak LOT, bersihkan teks lama ----
function rapikanWorkbook(xml) {
  let out = xml.replace(/<calcPr([^>]*?)\s*\/>/, (m, a) =>
    /fullCalcOnLoad/.test(a) ? m : `<calcPr${a} fullCalcOnLoad="1"/>`,
  )
  const barisCetak = LOT_BARIS_MAKS
  const area = `<definedName name="_xlnm.Print_Area" localSheetId="0">'LOT A4'!$A$1:$F$${barisCetak}</definedName>`
  out = out.replace(/<definedNames>[\s\S]*?<\/definedNames>/, '')
  // Urutan elemen workbook.xml wajib: sheets, externalReferences, definedNames, calcPr. Salah urutan = Excel menyebut file corrupt.
  if (/<calcPr\b/.test(out)) out = out.replace(/<calcPr\b/, `<definedNames>${area}</definedNames><calcPr`)
  else out = out.replace(/<\/sheets>/, `</sheets><definedNames>${area}</definedNames>`)
  return out
}

function kosongkanStringTakTerpakai(sst, sheetXmls) {
  const dipakai = new Set()
  for (const x of sheetXmls) {
    for (const m of x.matchAll(/t="s"[^>]*><v>(\d+)<\/v>/g)) dipakai.add(Number(m[1]))
  }
  let i = -1
  return sst.replace(/<si>[\s\S]*?<\/si>/g, (si) => {
    i += 1
    return dipakai.has(i) ? si : '<si><t></t></si>'
  })
}

export async function buatXlsx(templateBytes, daftarMentah, headerFolio) {
  const daftar = daftarMentah.map((n) => String(n).trim()).filter(Boolean)
  if (daftar.length > MAKS_NAMA) {
    throw new Error(`File Excel hanya mendukung sampai ${MAKS_NAMA} nama (sekarang ${daftar.length}).`)
  }
  const zip = await JSZip.loadAsync(templateBytes)
  const baca = (p) => zip.file(p).async('string')

  const [s1, s2, s3, s4, s5] = await Promise.all(
    ['sheet1', 'sheet2', 'sheet3', 'sheet4', 'sheet5'].map((n) => baca(`xl/worksheets/${n}.xml`)),
  )
  const gayaBaru = tambahGayaLot20(await baca('xl/styles.xml'), s1)
  const lot = buatLot(s1, daftar, gayaBaru.gaya)
  const sumber = buatSumber(s2, daftar)
  const index1 = buatIndex(s3, daftar)
  const index2 = buatIndex(s4, daftar)
  const index3 = buatIndex(s4, daftar, true)
  const bytesHeader = headerFolio === undefined ? await muatHeaderFolio() : headerFolio
  const hijau = hijaukanGarisLembaran(gayaBaru.xml, buatLembaran(s5, daftar, Boolean(bytesHeader)))
  const lembaran = hijau.sheet

  zip.file('xl/styles.xml', hijau.styles)
  zip.file('xl/worksheets/sheet1.xml', lot)
  zip.file('xl/worksheets/sheet2.xml', sumber)
  zip.file('xl/worksheets/sheet3.xml', index1)
  zip.file('xl/worksheets/sheet4.xml', index2)
  zip.file('xl/worksheets/sheet5.xml', lembaran)
  zip.file('xl/worksheets/sheet7.xml', index3)
  if (bytesHeader) {
    zip.file('xl/media/header-folio.png', bytesHeader)
    zip.file('xl/drawings/drawing1.xml', DRAWING_HEADER_LEMBARAN)
    zip.file('xl/drawings/_rels/drawing1.xml.rels', RELS_DRAWING_HEADER_LEMBARAN)
  }

  const tambah = tambahSheetIndex3(rapikanWorkbook(await baca('xl/workbook.xml')), await baca('xl/_rels/workbook.xml.rels'), await baca('[Content_Types].xml'))
  zip.file('xl/workbook.xml', tambah.wb)

  if (zip.file('xl/sharedStrings.xml')) {
    // Semua sheet (termasuk Laporan Kas dan sheet lain di luar lima yang diisi di atas) harus ikut
    // dihitung; kalau tidak, teks yang hanya dipakai sheet tersebut ikut dikosongkan.
    const semuaSheet = await Promise.all(zip.file(/^xl\/worksheets\/sheet\d+\.xml$/).map((f) => f.async('string')))
    zip.file('xl/sharedStrings.xml', kosongkanStringTakTerpakai(await baca('xl/sharedStrings.xml'), semuaSheet))
  }

  // calcChain lama tidak cocok lagi; Excel membuatnya ulang sendiri.
  if (zip.file('xl/calcChain.xml')) zip.remove('xl/calcChain.xml')
  // daftar nama sheet di docProps/app.xml ikut ditambah INDEX3 F4 (supaya sesuai isi workbook)
  if (zip.file('docProps/app.xml')) {
    zip.file(
      'docProps/app.xml',
      (await baca('docProps/app.xml'))
        .replace(/(<vt:lpstr>Worksheets<\/vt:lpstr><\/vt:variant><vt:variant><vt:i4>)(\d+)(<\/vt:i4>)/, (m, a, n, z) => `${a}${Number(n) + 1}${z}`)
        .replace(/(<TitlesOfParts><vt:vector size=")(\d+)(")/, (m, a, n, z) => `${a}${Number(n) + 1}${z}`)
        .replace('<vt:lpstr>INDEX2 F4</vt:lpstr>', `<vt:lpstr>INDEX2 F4</vt:lpstr><vt:lpstr>${NAMA_SHEET_INDEX3}</vt:lpstr>`),
    )
  }
  zip.file(
    '[Content_Types].xml',
    tambah.tipe.replace(/<Override[^>]*calcChain[^>]*\/>/, ''),
  )
  zip.file(
    'xl/_rels/workbook.xml.rels',
    tambah.rels.replace(/<Relationship[^>]*calcChain[^>]*\/>/, ''),
  )

  // entri folder kosong (mis. 'xl/') tidak diperlukan dan tidak ada di file Excel asli
  for (const n of Object.keys(zip.files)) if (zip.files[n].dir) delete zip.files[n]

  return zip
}

export async function buatXlsxBytes(templateBytes, daftar, tipe = 'uint8array', headerFolio) {
  const zip = await buatXlsx(templateBytes, daftar, headerFolio)
  return zip.generateAsync({ type: tipe, compression: 'DEFLATE' })
}

export async function unduhExcel(daftar) {
  const url = `${import.meta.env.BASE_URL}template-lot-index.xlsx`
  // no-store + penanda waktu: selalu ambil template terbaru, bukan salinan lama di cache browser.
  const res = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Template Excel tidak ditemukan.')
  const blob = await buatXlsxBytes(await res.arrayBuffer(), daftar, 'blob')
  const href = URL.createObjectURL(
    new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
  )
  const a = document.createElement('a')
  a.href = href
  a.download = 'lot-index.xlsx'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}
