import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { buatXlsx } from './excelExport.js'
import { bacaBentuk, gambarBentuk } from './pdfBentuk.js'

// Ekspor PDF per sheet. Membaca isi file Excel hasil ekspor (nilai, gaya, lebar kolom, tinggi baris,
// pengaturan cetak, gambar) lalu menggambarnya ke PDF vektor dengan ukuran kertas yang sama.

const MDW = 7.6 // piksel per karakter (metrik cetak Excel); lebar kolom dalam pt = lebar x MDW x 0,75
const KERTAS = { 1: [612, 792], 5: [612, 1008], 9: [595.28, 841.89] } // Letter, Legal, A4
const INCI = 72
const JILID_MM = 8 // lebar ruang jilid tambahan untuk sheet INDEX (jilid di kiri)

// ---------- bantu XML ----------
const lepas = (s) =>
  String(s)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
const atr = (tag, nama) => {
  const m = new RegExp(`\\s${nama}="([^"]*)"`).exec(tag)
  return m ? lepas(m[1]) : undefined
}
const teksT = (xml) => [...xml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => lepas(m[1])).join('')

function kolomKeNomor(huruf) {
  let n = 0
  for (const c of huruf) n = n * 26 + (c.charCodeAt(0) - 64)
  return n
}
const parseRef = (ref) => {
  const m = /^\$?([A-Z]+)\$?(\d+)$/.exec(ref)
  return m ? { c: kolomKeNomor(m[1]), r: Number(m[2]) } : null
}
const parseRange = (rng) => {
  const [a, b] = rng.replace(/^.*!/, '').split(':')
  const p = parseRef(a)
  const q = parseRef(b || a)
  return p && q ? { r1: p.r, c1: p.c, r2: q.r, c2: q.c } : null
}

// ---------- warna ----------
function bacaTema(xml) {
  const ambil = (nama) => {
    const m = new RegExp(`<a:${nama}>([\\s\\S]*?)</a:${nama}>`).exec(xml || '')
    const w = m && (/lastClr="([0-9A-Fa-f]{6})"/.exec(m[1]) || /val="([0-9A-Fa-f]{6})"/.exec(m[1]))
    return w ? w[1] : '000000'
  }
  return ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map(ambil)
}
const INDEKS_WARNA = { 8: '000000', 9: 'FFFFFF', 10: 'FF0000', 64: '000000' }

function warna(tag, tema) {
  if (!tag) return null
  let hex
  const rgbA = atr(tag, 'rgb')
  const th = atr(tag, 'theme')
  const idx = atr(tag, 'indexed')
  if (rgbA) hex = rgbA.slice(-6)
  else if (th !== undefined) hex = tema[Number(th)] || '000000'
  else if (idx !== undefined) hex = INDEKS_WARNA[Number(idx)] || '000000'
  else if (atr(tag, 'auto')) hex = '000000'
  else return null
  let [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const tint = Number(atr(tag, 'tint') || 0)
  if (tint > 0) [r, g, b] = [r, g, b].map((v) => v + (255 - v) * tint)
  else if (tint < 0) [r, g, b] = [r, g, b].map((v) => v * (1 + tint))
  return rgb(Math.max(0, Math.min(1, r / 255)), Math.max(0, Math.min(1, g / 255)), Math.max(0, Math.min(1, b / 255)))
}

// ---------- gaya ----------
function bacaGaya(xml, tema) {
  const blok = (nama) => (new RegExp(`<${nama}\\b[^>]*>([\\s\\S]*?)</${nama}>`).exec(xml) || [, ''])[1]
  const numFmt = new Map()
  for (const m of xml.matchAll(/<numFmt\b[^>]*>/g)) numFmt.set(Number(atr(m[0], 'numFmtId')), atr(m[0], 'formatCode'))

  const fonts = [...blok('fonts').matchAll(/<font\b[^>]*?(?:\/>|>([\s\S]*?)<\/font>)/g)].map((m) => {
    const x = m[1] || ''
    return {
      b: /<b\b(?![a-z])/.test(x) && !/<b val="0"/.test(x),
      i: /<i\b(?![a-z])/.test(x) && !/<i val="0"/.test(x),
      sz: Number(atr((/<sz\b[^>]*>/.exec(x) || [''])[0], 'val') || 11),
      warna: warna((/<color\b[^>]*>/.exec(x) || [''])[0], tema) || rgb(0, 0, 0),
      nama: atr((/<name\b[^>]*>/.exec(x) || [''])[0], 'val') || '',
    }
  })
  const fills = [...blok('fills').matchAll(/<fill>([\s\S]*?)<\/fill>/g)].map((m) => {
    if (!/patternType="solid"/.test(m[1])) return null
    return warna((/<fgColor\b[^>]*>/.exec(m[1]) || [''])[0], tema)
  })
  const borders = [...blok('borders').matchAll(/<border\b([^>]*?)(?:\/>|>([\s\S]*?)<\/border>)/g)].map((m) => {
    const x = m[2] || ''
    const sisi = (n) => {
      const mm = new RegExp(`<${n}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${n}>)`).exec(x)
      const gaya = mm && atr(mm[1], 'style')
      if (!gaya) return null
      return { gaya, warna: warna((/<color\b[^>]*>/.exec(mm[2] || '') || [''])[0], tema) || rgb(0, 0, 0) }
    }
    return {
      l: sisi('left'),
      r: sisi('right'),
      t: sisi('top'),
      b: sisi('bottom'),
      d: sisi('diagonal'),
      naik: atr(m[1], 'diagonalUp') === '1',
      turun: atr(m[1], 'diagonalDown') === '1',
    }
  })
  const xfs = [...blok('cellXfs').matchAll(/<xf\b([^>]*?)(?:\/>|>([\s\S]*?)<\/xf>)/g)].map((m) => {
    const al = (/<alignment\b[^>]*>/.exec(m[2] || '') || [''])[0]
    return {
      numFmtId: Number(atr(m[1], 'numFmtId') || 0),
      font: fonts[Number(atr(m[1], 'fontId') || 0)] || fonts[0],
      fill: fills[Number(atr(m[1], 'fillId') || 0)] || null,
      border: borders[Number(atr(m[1], 'borderId') || 0)] || null,
      h: atr(al, 'horizontal'),
      v: atr(al, 'vertical') || 'bottom',
      wrap: atr(al, 'wrapText') === '1',
      indent: Number(atr(al, 'indent') || 0),
    }
  })
  const dxfs = [...blok('dxfs').matchAll(/<dxf>([\s\S]*?)<\/dxf>/g)].map((m) => {
    const bg = /<bgColor\b[^>]*>/.exec(m[1])
    const fg = /<fgColor\b[^>]*>/.exec(m[1])
    return warna(bg ? bg[0] : fg ? fg[0] : '', tema)
  })
  return { numFmt, xfs, dxfs }
}

// ---------- format angka ----------
function formatAngka(nilai, id, kode) {
  const bawaan = { 0: 'General', 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%' }
  const fmt = kode || bawaan[id] || 'General'
  if (fmt === 'General') {
    return { teks: Number.isInteger(nilai) ? String(nilai) : String(Number(nilai.toPrecision(10))), merah: false }
  }
  const bagian = fmt.split(';')
  const negatif = nilai < 0
  const sec = negatif && bagian[1] ? bagian[1] : bagian[0]
  const merah = /\[Red\]/i.test(sec)
  const tanpaTanda = negatif && !bagian[1] ? '-' : ''
  const bersih = sec.replace(/\[[^\]]*\]/g, '')
  const pola = /[#0,]*[#0](?:\.[0#]+)?/.exec(bersih.replace(/"[^"]*"/g, (q) => ' '.repeat(q.length)))
  const rapi = (s) =>
    s
      .replace(/"([^"]*)"/g, '$1')
      .replace(/\\(.)/g, '$1')
      .replace(/_(.)/g, ' ')
      .replace(/\*(.)/g, '')
  if (!pola) return { teks: tanpaTanda + rapi(bersih), merah }
  const p = pola[0]
  const desimal = p.includes('.') ? p.split('.')[1].length : 0
  const persen = bersih.includes('%')
  let v = Math.abs(nilai) * (persen ? 100 : 1)
  let s = v.toFixed(desimal)
  let [bulat, pecah] = s.split('.')
  if (p.includes(',')) bulat = bulat.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const angka = pecah ? `${bulat},${pecah}` : bulat
  const depan = rapi(bersih.slice(0, pola.index))
  const belakang = rapi(bersih.slice(pola.index + p.length))
  return { teks: `${tanpaTanda}${depan}${angka}${belakang}`, merah }
}

// ---------- baca sheet ----------
function bacaSheet(xml, gaya, sst) {
  const kolom = new Map()
  for (const m of (/<cols>([\s\S]*?)<\/cols>/.exec(xml) || [, ''])[1].matchAll(/<col\b[^>]*>/g)) {
    const [a, b] = [Number(atr(m[0], 'min')), Number(atr(m[0], 'max'))]
    for (let c = a; c <= b; c++) kolom.set(c, { w: Number(atr(m[0], 'width')), sembunyi: atr(m[0], 'hidden') === '1' })
  }
  const fmtBaris = /<sheetFormatPr[^>]*>/.exec(xml)?.[0] || ''
  const lebarBawaan = Number(atr(fmtBaris, 'defaultColWidth') || 8.43)
  const tinggiBawaan = Number(atr(fmtBaris, 'defaultRowHeight') || 15)

  const baris = new Map()
  const sel = new Map()
  let rMax = 0
  let cMax = 0
  for (const m of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const r = Number(atr(m[1], 'r'))
    baris.set(r, { ht: atr(m[1], 'ht') ? Number(atr(m[1], 'ht')) : tinggiBawaan, sembunyi: atr(m[1], 'hidden') === '1' })
    for (const cm of (m[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = parseRef(atr(cm[1], 'r'))
      if (!ref) continue
      const t = atr(cm[1], 't')
      const isi = cm[2] || ''
      const v = (/<v>([\s\S]*?)<\/v>/.exec(isi) || [, ''])[1]
      let nilai = ''
      if (t === 's') nilai = sst[Number(v)] ?? ''
      else if (t === 'inlineStr') nilai = teksT(isi)
      else if (t === 'str' || t === 'e' || t === 'b') nilai = lepas(v)
      else if (v !== '') nilai = Number(v)
      sel.set(`${ref.r},${ref.c}`, { r: ref.r, c: ref.c, s: gaya.xfs[Number(atr(cm[1], 's') || 0)], nilai })
      rMax = Math.max(rMax, ref.r)
      cMax = Math.max(cMax, ref.c)
    }
  }
  const gabung = []
  for (const m of xml.matchAll(/<mergeCell\b[^>]*>/g)) gabung.push(parseRange(atr(m[0], 'ref')))
  const cf = []
  for (const m of xml.matchAll(/<conditionalFormatting\b([^>]*)>([\s\S]*?)<\/conditionalFormatting>/g)) {
    for (const rule of m[2].matchAll(/<cfRule\b([^>]*)>\s*<formula>([\s\S]*?)<\/formula>/g)) {
      const mod = /MOD\(ROW\(\),2\)=(\d)/.exec(lepas(rule[2]))
      const fill = gaya.dxfs[Number(atr(rule[1], 'dxfId'))]
      if (mod && fill) {
        for (const rng of atr(m[1], 'sqref').split(/\s+/)) {
          const p = parseRange(rng)
          if (p) cf.push({ ...p, sisa: Number(mod[1]), fill })
        }
      }
    }
  }
  const pemisah = [...xml.matchAll(/<rowBreaks\b[^>]*>([\s\S]*?)<\/rowBreaks>/g)].flatMap((m) =>
    [...m[1].matchAll(/<brk\b[^>]*>/g)].map((b) => Number(atr(b[0], 'id'))),
  )
  const tag = (re) => (re.exec(xml) || [''])[0]
  const setup = tag(/<pageSetup\b[^>]*>/)
  const margin = tag(/<pageMargins\b[^>]*>/)
  const opsi = tag(/<printOptions\b[^>]*>/)
  return {
    kolom,
    lebarBawaan,
    baris,
    sel,
    rMax,
    cMax,
    gabung,
    cf,
    pemisah,
    fit: /fitToPage="1"/.test(tag(/<sheetPr\b[\s\S]*?<\/sheetPr>|<sheetPr\b[^>]*\/>/)),
    skala: Number(atr(setup, 'scale') || 100) / 100,
    kertas: Number(atr(setup, 'paperSize') || 9),
    lanskap: atr(setup, 'orientation') === 'landscape',
    mg: {
      l: Number(atr(margin, 'left') ?? 0.7) * INCI,
      r: Number(atr(margin, 'right') ?? 0.7) * INCI,
      t: Number(atr(margin, 'top') ?? 0.75) * INCI,
      b: Number(atr(margin, 'bottom') ?? 0.75) * INCI,
    },
    tengahH: atr(opsi, 'horizontalCentered') === '1',
    tengahV: atr(opsi, 'verticalCentered') === '1',
  }
}

// ---------- gambar (logo) dan bentuk (kotak) ----------
async function bacaGambar(zip, jalurSheet, tema) {
  const namaRel = jalurSheet.replace('worksheets/', 'worksheets/_rels/') + '.rels'
  const rel = zip.file(namaRel)
  if (!rel) return []
  const relXml = await rel.async('string')
  const dr = /Target="\.\.\/drawings\/([^"]+)"/.exec(relXml)
  if (!dr) return []
  // buang cadangan mc:Fallback supaya bentuk yang sama tidak tergambar dua kali
  const drXml = (await zip.file(`xl/drawings/${dr[1]}`).async('string')).replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '')
  const drRel = zip.file(`xl/drawings/_rels/${dr[1]}.rels`)
  const peta = new Map()
  if (drRel) {
    for (const m of (await drRel.async('string')).matchAll(/<Relationship\b[^>]*>/g)) {
      peta.set(atr(m[0], 'Id'), atr(m[0], 'Target').replace('../', 'xl/'))
    }
  }
  const hasil = []
  for (const m of drXml.matchAll(/<xdr:(twoCellAnchor|oneCellAnchor)\b[\s\S]*?<\/xdr:\1>/g)) {
    const nomor = (t, k) => Number((new RegExp(`<xdr:${k}>(-?\\d+)</xdr:${k}>`).exec(t) || [, 0])[1])
    const dari = (/<xdr:from>([\s\S]*?)<\/xdr:from>/.exec(m[0]) || [, ''])[1]
    const ke = (/<xdr:to>([\s\S]*?)<\/xdr:to>/.exec(m[0]) || [, ''])[1]
    const emb = /r:embed="([^"]+)"/.exec(m[0])
    const ext = /<a:ext\b[^>]*cx="(\d+)"[^>]*cy="(\d+)"/.exec(m[0])
    const posisi = {
      dari: { c: nomor(dari, 'col') + 1, co: nomor(dari, 'colOff') / 12700, r: nomor(dari, 'row') + 1, ro: nomor(dari, 'rowOff') / 12700 },
      ke: ke ? { c: nomor(ke, 'col') + 1, co: nomor(ke, 'colOff') / 12700, r: nomor(ke, 'row') + 1, ro: nomor(ke, 'rowOff') / 12700 } : null,
      ukuran: ext ? [Number(ext[1]) / 12700, Number(ext[2]) / 12700] : null,
    }
    const berkas = emb && peta.get(emb[1])
    if (berkas && zip.file(berkas)) {
      hasil.push({ berkas, ...posisi })
      continue
    }
    const bentuk = bacaBentuk(m[0], tema)
    if (bentuk) hasil.push({ bentuk, ...posisi })
  }
  return hasil
}

// ---------- gambar halaman ----------
const WINANSI_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ')
const GANTI = { '−': '-', '‐': '-', '‑': '-', '\u00a0': ' ', '\u202f': ' ', '\u2009': ' ' }
const bersihkan = (s) => [...String(s)].map((ch) => GANTI[ch] || (ch.charCodeAt(0) <= 255 || WINANSI_EXTRA.has(ch) ? ch : '?')).join('')

const TEBAL_GARIS = { hair: 0.25, thin: 0.5, dotted: 0.5, dashed: 0.5, medium: 1, double: 1.5, thick: 1.75 }

async function siapkanFont(doc) {
  const cache = new Map()
  return async (f) => {
    const serif = /times|georgia|cambria|garamond|serif|palatino/i.test(f.nama)
    const kunci = `${serif ? 's' : 'h'}${f.b ? 'b' : ''}${f.i ? 'i' : ''}`
    if (!cache.has(kunci)) {
      const SF = StandardFonts
      const pilih = serif
        ? f.b && f.i ? SF.TimesRomanBoldItalic : f.b ? SF.TimesRomanBold : f.i ? SF.TimesRomanItalic : SF.TimesRoman
        : f.b && f.i ? SF.HelveticaBoldOblique : f.b ? SF.HelveticaBold : f.i ? SF.HelveticaOblique : SF.Helvetica
      cache.set(kunci, await doc.embedFont(pilih))
    }
    return cache.get(kunci)
  }
}

function bungkus(font, teks, ukuran, lebar) {
  const hasil = []
  for (const para of teks.split('\n')) {
    let baris = ''
    for (const kata of para.split(' ')) {
      const coba = baris ? `${baris} ${kata}` : kata
      if (baris && font.widthOfTextAtSize(coba, ukuran) > lebar) {
        hasil.push(baris)
        baris = kata
      } else baris = coba
    }
    hasil.push(baris)
  }
  return hasil
}

async function gambarSheet(doc, zip, info, opsi) {
  const { sheet: S, jalur, gambar } = info
  const ambilFont = await siapkanFont(doc)
  const [pw0, ph0] = KERTAS[S.kertas] || KERTAS[9]
  const [pw, ph] = S.lanskap ? [ph0, pw0] : [pw0, ph0]
  const area = opsi.area || { r1: 1, c1: 1, r2: S.rMax, c2: S.cMax }

  const lebarKol = (c) => {
    const k = S.kolom.get(c)
    if (k?.sembunyi) return 0
    return (k?.w ?? S.lebarBawaan) * MDW * 0.75
  }
  const tinggiBar = (r) => {
    const b = S.baris.get(r)
    return b?.sembunyi ? 0 : (b?.ht ?? 15)
  }
  const mulaiKol = new Map()
  const mulaiBar = new Map()
  let x = 0
  for (let c = 1; c <= area.c2 + 40; c++) {
    mulaiKol.set(c, x)
    x += lebarKol(c)
  }
  let y = 0
  for (let r = 1; r <= area.r2 + 40; r++) {
    mulaiBar.set(r, y)
    y += tinggiBar(r)
  }

  // kelompok kolom (satu halaman lebar per kelompok)
  const kelompok = []
  const per = opsi.kolomPerKelompok || area.c2 - area.c1 + 1
  for (let c = area.c1; c <= area.c2; c += per) kelompok.push([c, Math.min(area.c2, c + per - 1)])

  const dataLebar = pw - S.mg.l - S.mg.r
  const dataTinggi = ph - S.mg.t - S.mg.b
  const gabungDi = new Map()
  const tertutup = new Set()
  for (const g of S.gabung) {
    if (!g) continue
    gabungDi.set(`${g.r1},${g.c1}`, g)
    for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) if (r !== g.r1 || c !== g.c1) tertutup.add(`${r},${c}`)
  }
  const gambarCache = new Map()

  for (const [c1, c2] of kelompok) {
    const lebarKel = mulaiKol.get(c2 + 1) - mulaiKol.get(c1)
    let skala = S.fit ? 1 : S.skala
    if (opsi.satuHalaman) {
      // Satu kertas penuh: perbesar/perkecil seragam agar seluruh area cetak (lebar dan tinggi)
      // pas memenuhi halaman, lalu diletakkan di tengah.
      const tinggiKel = mulaiBar.get(area.r2 + 1) - mulaiBar.get(area.r1)
      skala = Math.min(dataLebar / lebarKel, dataTinggi / tinggiKel)
    } else if (!opsi.tanpaPerkecil && lebarKel * skala > dataLebar) skala = dataLebar / lebarKel
    const tinggiHal = dataTinggi / skala

    // halaman baris
    const halaman = []
    if (opsi.satuHalaman) {
      halaman.push([area.r1, area.r2])
    } else {
      let awal = area.r1
      let isi = 0
      for (let r = area.r1; r <= area.r2; r++) {
        const h = tinggiBar(r)
        if (r > awal && (isi + h > tinggiHal + 0.01 || S.pemisah.includes(r - 1))) {
          halaman.push([awal, r - 1])
          awal = r
          isi = 0
        }
        isi += h
      }
      halaman.push([awal, area.r2])
    }

    for (const [r1, r2] of halaman) {
      const hal = doc.addPage([pw, ph])
      // Margin cermin untuk jilid di kiri (cetak dua sisi, balik sisi panjang): halaman ganjil (depan)
      // bergeser ke kanan, halaman genap (belakang) ke kiri, masing-masing setengah lebar jilid.
      const geserJilid = opsi.jilidKiriPt ? (doc.getPageCount() % 2 === 1 ? 1 : -1) * (opsi.jilidKiriPt / 2) : 0
      const lebarIsi = (mulaiKol.get(c2 + 1) - mulaiKol.get(c1)) * skala
      // sheet INDEX: halaman lanjutan (baris data bukan dari awal) diberi ulang baris judul kolom (baris 1-2) di atasnya
      const pakaiJudul = Boolean(opsi.ulangJudul) && r1 > opsi.ulangJudul
      const tinggiJudul = pakaiJudul ? mulaiBar.get(opsi.ulangJudul + 1) - mulaiBar.get(1) : 0
      const tinggiIsi = (mulaiBar.get(r2 + 1) - mulaiBar.get(r1) + tinggiJudul) * skala
      // opsi.tengahHalaman (tombol "sementara"): isi tiap halaman ditaruh persis di tengah kertas (kiri, kanan, atas, bawah), tanpa geser jilid.
      const x0 = opsi.tengahHalaman ? (pw - lebarIsi) / 2 : S.mg.l + (S.tengahH || opsi.satuHalaman ? (dataLebar - lebarIsi) / 2 : 0) + geserJilid
      const y0 = opsi.tengahHalaman ? (ph - tinggiIsi) / 2 : S.mg.t + (S.tengahV || opsi.satuHalaman ? (dataTinggi - tinggiIsi) / 2 : 0)
      const kx = (c) => x0 + (mulaiKol.get(c) - mulaiKol.get(c1)) * skala
      const ky = (r) =>
        pakaiJudul && r < r1
          ? y0 + (mulaiBar.get(Math.min(r, opsi.ulangJudul + 1)) - mulaiBar.get(1)) * skala
          : y0 + (tinggiJudul + mulaiBar.get(r) - mulaiBar.get(r1)) * skala
      const Y = (v) => ph - v // balik sumbu
      const kotak = (r, c, g) => {
        const rr = g ? g.r2 : r
        const cc = g ? g.c2 : c
        const ke_c = Math.min(cc, c2) + 1
        const ke_r = Math.min(rr, r2) + 1
        return { x: kx(c), y: ky(r), w: kx(ke_c) - kx(c), h: ky(ke_r) - ky(r) }
      }
      const sel = []
      for (const s of S.sel.values()) {
        if (s.c < c1 || s.c > c2) continue
        if ((s.r < r1 && !(pakaiJudul && s.r <= opsi.ulangJudul)) || s.r > r2) continue
        sel.push(s)
      }

      // 1. isian sel
      for (const s of sel) {
        // sheet INDEX: sel angka judul kolom (baris 2, yang berisi angka 1, 2, 3, ...) diberi latar sendiri
        const judulAngka = opsi.indexSheet && s.r === 2 && s.nilai !== ''
        if (!s.s.fill && !judulAngka) continue
        const g = gabungDi.get(`${s.r},${s.c}`)
        if (tertutup.has(`${s.r},${s.c}`)) continue
        const k = kotak(s.r, s.c, g)
        hal.drawRectangle({ x: k.x, y: Y(k.y + k.h), width: k.w, height: k.h, color: judulAngka ? (pakaiJudul ? WARNA_INDEX.latarJudulAngka : WARNA_INDEX.latarJudulAngkaAwal) : s.s.fill })
      }
      // 1b. pemformatan bersyarat (baris genap berwarna)
      for (const f of opsi.tanpaZebra ? [] : S.cf) {
        for (let r = Math.max(f.r1, r1); r <= Math.min(f.r2, r2); r++) {
          if (r % 2 !== f.sisa || tinggiBar(r) === 0) continue
          const ca = Math.max(f.c1, c1)
          const cb = Math.min(f.c2, c2)
          if (ca > cb) continue
          hal.drawRectangle({ x: kx(ca), y: Y(ky(r + 1)), width: kx(cb + 1) - kx(ca), height: ky(r + 1) - ky(r), color: f.fill })
        }
      }
      // 2. garis tepi
      for (const s of sel) {
        const b = s.s.border
        if (!b || tertutup.has(`${s.r},${s.c}`)) continue
        const g = gabungDi.get(`${s.r},${s.c}`)
        const k = kotak(s.r, s.c, g)
        const garis = (sisi, x1, y1, x2, y2) => {
          if (!sisi) return
          const tebal = (TEBAL_GARIS[sisi.gaya] ?? 0.5) * Math.max(skala, 0.7)
          if (sisi.gaya === 'double') {
            const dx = x1 === x2 ? 1 : 0
            const dy = y1 === y2 ? 1 : 0
            for (const o of [-1, 1]) {
              hal.drawLine({
                start: { x: x1 + dx * o, y: Y(y1 + dy * o) },
                end: { x: x2 + dx * o, y: Y(y2 + dy * o) },
                thickness: 0.6,
                color: sisi.warna,
              })
            }
          } else {
            hal.drawLine({ start: { x: x1, y: Y(y1) }, end: { x: x2, y: Y(y2) }, thickness: tebal, color: sisi.warna })
          }
        }
        garis(b.l, k.x, k.y, k.x, k.y + k.h)
        garis(b.r, k.x + k.w, k.y, k.x + k.w, k.y + k.h)
        garis(b.t, k.x, k.y, k.x + k.w, k.y)
        garis(b.b, k.x, k.y + k.h, k.x + k.w, k.y + k.h)
        if (b.d && (b.naik || b.turun)) {
          if (b.naik) garis(b.d, k.x, k.y + k.h, k.x + k.w, k.y)
          if (b.turun) garis(b.d, k.x, k.y, k.x + k.w, k.y + k.h)
        }
      }
      // 2b. print folio: nama yang digrup ditandai kurung siku "]" di kanan sel nama, setebal 1 pt, berwarna maroon #800000 (sama dengan judul kolom).
      // opsi.tandaGrup = id grup per nomor urut nama (atau null); deretan berurutan dengan id sama dalam satu kolom = satu kurung.
      if (opsi.tandaGrup) {
        for (const [blok, c] of [2, 5, 8, 11].entries()) {
          const warnaKurung = rgb(0x80 / 255, 0, 0) // maroon klasik #800000, sama dengan judul kolom tabel
          let i = 0
          while (i < 60) {
            const id = opsi.tandaGrup[blok * 60 + i]
            let j = i
            if (id) while (j + 1 < 60 && opsi.tandaGrup[blok * 60 + j + 1] === id) j++
            if (id && 3 + i >= r1 && 3 + j <= r2) {
              const ka = kotak(3 + i, c)
              const kb = kotak(3 + j, c)
              const xr = ka.x + ka.w - 1.6
              const yA = ka.y + 1.6
              const yB = kb.y + kb.h - 1.6
              const t = 1 * Math.max(skala, 0.7)
              hal.drawLine({ start: { x: xr - 4, y: Y(yA) }, end: { x: xr, y: Y(yA) }, thickness: t, color: warnaKurung })
              hal.drawLine({ start: { x: xr, y: Y(yA) }, end: { x: xr, y: Y(yB) }, thickness: t, color: warnaKurung })
              hal.drawLine({ start: { x: xr - 4, y: Y(yB) }, end: { x: xr, y: Y(yB) }, thickness: t, color: warnaKurung })
            }
            i = j + 1
          }
        }
      }
      // 3. gambar dan bentuk
      for (const g of gambar) {
        if (g.dari.r < r1 || g.dari.r > r2 || g.dari.c < c1 || g.dari.c > c2) continue
        const ax = (mulaiKol.get(g.dari.c) + g.dari.co - mulaiKol.get(c1)) * skala + x0
        const ay = (mulaiBar.get(g.dari.r) + g.dari.ro - mulaiBar.get(r1)) * skala + y0
        let w
        let h
        if (g.ke) {
          w = (mulaiKol.get(g.ke.c) + g.ke.co - mulaiKol.get(g.dari.c) - g.dari.co) * skala
          h = (mulaiBar.get(g.ke.r) + g.ke.ro - mulaiBar.get(g.dari.r) - g.dari.ro) * skala
        } else {
          w = g.ukuran[0] * skala
          h = g.ukuran[1] * skala
        }
        if (g.bentuk) {
          gambarBentuk(hal, g.bentuk, ax, ay, w, h, ph, skala)
          continue
        }
        let img = gambarCache.get(g.berkas)
        if (!img) {
          const bytes = await zip.file(g.berkas).async('uint8array')
          img = /\.jpe?g$/i.test(g.berkas) ? await doc.embedJpg(bytes) : await doc.embedPng(bytes)
          gambarCache.set(g.berkas, img)
        }
        hal.drawImage(img, { x: ax, y: Y(ay + h), width: w, height: h })
      }
      // 4. teks
      for (const s of sel) {
        if (s.nilai === '' || tertutup.has(`${s.r},${s.c}`)) continue
        const f = s.s.font
        const font = await ambilFont(f)
        let teks
        let merah = false
        if (typeof s.nilai === 'number') {
          const h = formatAngka(s.nilai, s.s.numFmtId, opsi.numFmt.get(s.s.numFmtId))
          teks = h.teks
          merah = h.merah
        } else teks = s.nilai
        teks = bersihkan(teks)
        if (!teks.trim()) continue
        const g = gabungDi.get(`${s.r},${s.c}`)
        const k = kotak(s.r, s.c, g)
        const spasiI = s.s.numFmtId === 166 ? 1 : 0 // format "_i@": tambah jarak selebar huruf i
        let ukuran = f.sz * skala
        const pad = 1.6 * skala
        const geser = (s.s.indent || 0) * 5.25 * skala
        let lebarTersedia = k.w - 2 * pad - geser
        // tulisan tanpa bungkus boleh meluber ke sel kosong di kanannya (rata kiri)
        const ratakiri = s.s.h === 'left' || (!s.s.h && typeof s.nilai !== 'number') || s.s.h === 'general'
        if (!s.s.wrap && ratakiri) {
          let c = (g ? g.c2 : s.c) + 1
          while (c <= c2 && !S.sel.get(`${s.r},${c}`)?.nilai && S.sel.get(`${s.r},${c}`)?.nilai !== 0) {
            lebarTersedia += kx(c + 1) - kx(c)
            c += 1
          }
        }
        const spasi = spasiI ? font.widthOfTextAtSize('i', ukuran) : 0
        let baris
        if (s.s.wrap) {
          // kecilkan huruf bila satu kata melebihi lebar sel
          const kataMax = Math.max(...teks.split(/[\s]+/).map((w) => font.widthOfTextAtSize(w, ukuran)))
          if (kataMax > lebarTersedia - spasi) ukuran *= Math.max(0.5, (lebarTersedia - spasi) / kataMax)
          baris = bungkus(font, teks, ukuran, lebarTersedia - spasi)
        } else {
          baris = [teks.replace(/\n/g, ' ')]
          const lw = font.widthOfTextAtSize(baris[0], ukuran) + spasi
          if (lw > lebarTersedia) ukuran *= Math.max(0.5, lebarTersedia / lw)
        }
        const tinggiBaris = ukuran * 1.15
        const total = tinggiBaris * baris.length
        let yAtas
        if (s.s.v === 'top') yAtas = k.y + 1
        else if (s.s.v === 'center') yAtas = k.y + (k.h - total) / 2
        else yAtas = k.y + k.h - total - 1
        const warnaTeks = merah ? rgb(0.85, 0, 0) : f.warna
        baris.forEach((tx, i) => {
          const lw = font.widthOfTextAtSize(tx, ukuran)
          const h = s.s.h || (typeof s.nilai === 'number' ? 'right' : 'left')
          let tx0
          if (h === 'center' || h === 'centerContinuous') tx0 = k.x + (k.w - lw) / 2
          else if (h === 'right') tx0 = k.x + k.w - pad - lw
          else tx0 = k.x + pad + geser + spasi
          const by = yAtas + i * tinggiBaris + ukuran * 0.95
          hal.drawText(tx, { x: tx0, y: Y(by), size: ukuran, font, color: warnaTeks })
        })
      }
    }
  }
}

// Warna PDF sheet INDEX, INDEX2, INDEX3 (sama untuk ketiganya, hanya di PDF; Excel tidak berubah):
// zebra abu-abu #EDEDED, kolom nomor biru muda dengan angka hitam tebal, judul kolom biru tua.
const WARNA_INDEX = {
  zebra: rgb(0xed / 255, 0xed / 255, 0xed / 255), // #EDEDED
  kolomNomor: rgb(0xd6 / 255, 0xe4 / 255, 0xf5 / 255), // #D6E4F5
  angkaNomor: rgb(0, 0, 0), // #000000
  judul: rgb(0x1f / 255, 0x38 / 255, 0x64 / 255), // #1F3864
  latarJudulAngka: rgb(0x6e / 255, 0xc3 / 255, 0xd3 / 255), // #6EC3D3 (latar sel angka judul kolom 1, 2, 3, ... di halaman lanjutan)
  latarJudulAngkaAwal: rgb(0xf8 / 255, 0xbb / 255, 0xd0 / 255), // #F8BBD0 (merah muda: latar angka judul di halaman pertama tiap blok)
}

function terapkanWarnaIndex(gaya) {
  gaya.dxfs = gaya.dxfs.map(() => WARNA_INDEX.zebra)
  gaya.xfs = gaya.xfs.map((x) => {
    if (x.fill) return { ...x, fill: WARNA_INDEX.kolomNomor, font: { ...x.font, warna: WARNA_INDEX.angkaNomor, b: true } }
    if (x.font && (x.font.i || x.font.sz <= 9)) return { ...x, font: { ...x.font, warna: WARNA_INDEX.judul } }
    return x
  })
}

// ---------- titik masuk ----------
export const NAMA_SHEET_PDF = ['LOT A4', 'SUMBER', 'INDEX F4', 'INDEX2 F4', 'INDEX3 F4', 'print folio', 'Laporan Kas A4']

export async function buatPdfSheet(templateBytes, daftar, indeks, pilihan = {}) {
  const zip = await buatXlsx(templateBytes, daftar, pilihan.headerFolio)
  const baca = (p) => zip.file(p).async('string')
  const wb = await baca('xl/workbook.xml')
  const rels = await baca('xl/_rels/workbook.xml.rels')
  const lembar = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => {
    const rid = atr(m[0], 'r:id')
    const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].find((r) => atr(r[0], 'Id') === rid)
    return { nama: atr(m[0], 'name'), jalur: atr(rel[0], 'Target').replace(/^\/?(xl\/)?/, '') }
  })
  const dipilih = lembar[indeks]
  if (!dipilih) throw new Error('Sheet tidak ditemukan.')

  const tema = bacaTema(zip.file('xl/theme/theme1.xml') ? await baca('xl/theme/theme1.xml') : '')
  const stylesXml = await baca('xl/styles.xml')
  const gaya = bacaGaya(stylesXml, tema)
  if (/^INDEX/.test(dipilih.nama.toUpperCase())) terapkanWarnaIndex(gaya)
  const sst = zip.file('xl/sharedStrings.xml')
    ? [...(await baca('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => teksT(m[1]))
    : []
  const sheet = bacaSheet(await baca(`xl/${dipilih.jalur}`), gaya, sst)
  const gambar = await bacaGambar(zip, `xl/${dipilih.jalur}`, tema)

  // area cetak (jika ada)
  let area = null
  for (const m of wb.matchAll(/<definedName\b([^>]*)>([^<]*)<\/definedName>/g)) {
    if (atr(m[1], 'name') === '_xlnm.Print_Area' && Number(atr(m[1], 'localSheetId')) === indeks) area = parseRange(lepas(m[2]))
  }
  const jenis = dipilih.nama.toUpperCase()
  const opsi = {
    area,
    numFmt: gaya.numFmt,
    // INDEX: satu blok (19 kolom) per halaman lebar
    kolomPerKelompok: /^INDEX/.test(jenis) ? 19 : null,
    // INDEX (A4): ukuran huruf dan lebar kolom dipertahankan; blok tidak dikecilkan, cukup ditaruh di tengah.
    tanpaPerkecil: /^INDEX/.test(jenis),
    // INDEX: ruang jilid 8 mm di sisi kiri halaman depan (kanan halaman belakang); 6 halaman per blok = genap.
    jilidKiriPt: /^INDEX/.test(jenis) ? (JILID_MM * 72) / 25.4 : 0,
    // Laporan Kas: seluruh isi dipaskan memenuhi 1 lembar kertas A4
    satuHalaman: /^LAPORAN KAS/.test(jenis),
    // print folio: tanpa garis zebra, nomor nama yang digrup diberi latar pastel dan angka tebal (hanya PDF)
    tanpaZebra: /^PRINT FOLIO/.test(jenis),
    tandaGrup: /^PRINT FOLIO/.test(jenis) ? pilihan.tandaGrup || null : null,
    indexSheet: /^INDEX/.test(jenis), // sheet INDEX/INDEX2/INDEX3 (latar angka judul kolom)
    // INDEX: judul kolom (baris 1-2: nomor kolom dan garis diagonal) diulang di atas setiap halaman, hanya di PDF
    ulangJudul: /^INDEX/.test(jenis) ? 2 : 0,
  }
  if (pilihan.tengahHalaman) {
    opsi.tengahHalaman = true
    opsi.jilidKiriPt = 0
  }
  const doc = await PDFDocument.create()
  doc.setTitle(dipilih.nama)
  doc.setCreator('Lot Undian')
  await gambarSheet(doc, zip, { sheet, jalur: dipilih.jalur, gambar }, opsi)
  return { bytes: await doc.save(), nama: dipilih.nama }
}

export async function unduhPdfSheet(daftar, indeks, pilihan = {}) {
  const url = `${import.meta.env.BASE_URL}template-lot-index.xlsx`
  const res = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Template Excel tidak ditemukan.')
  const { bytes, nama } = await buatPdfSheet(await res.arrayBuffer(), daftar, indeks, pilihan)
  const href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
  const a = document.createElement('a')
  a.href = href
  a.download = `${nama.replace(/[^\w\- ]+/g, '').trim() || 'sheet'}.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

// Tombol "sementara": PDF INDEX F4 dengan isi tiap halaman rata tengah (atas, bawah, kiri, kanan).
// Jalur terpisah; unduhPdfSheet (tombol INDEX F4) tidak berubah.
export async function unduhPdfIndexTengah(daftar) {
  const url = `${import.meta.env.BASE_URL}template-lot-index.xlsx`
  const res = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Template Excel tidak ditemukan.')
  const { bytes, nama } = await buatPdfSheet(await res.arrayBuffer(), daftar, NAMA_SHEET_PDF.indexOf('INDEX F4'), { tengahHalaman: true })
  const href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
  const a = document.createElement('a')
  a.href = href
  a.download = `${nama.replace(/[^\w\- ]+/g, '').trim() || 'sheet'} sementara.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}
