import { rgb } from 'pdf-lib'

// Bentuk (shape) di template Excel, mis. kotak nama persegi membulat di pojok kiri atas sheet print folio.
// Dulu hanya gambar (pic) yang dibaca, jadi bentuk kosong tanpa gambar tidak ikut tergambar di PDF.

// urutan sama dengan bacaTema di pdfSheet.js: lt1, dk1, lt2, dk2, accent1..accent6
const SKEMA = { bg1: 0, tx1: 1, bg2: 2, tx2: 3, lt1: 0, dk1: 1, lt2: 2, dk2: 3, accent1: 4, accent2: 5, accent3: 6, accent4: 7, accent5: 8, accent6: 9 }

const ke255 = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))

// terapkan lumMod dan lumOff (HSL) pada warna 0-255; hasil 0-1
function terangkan([r0, g0, b0], mod, off) {
  const [r, g, b] = [r0 / 255, g0 / 255, b0 / 255]
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const d = mx - mn
  let h = 0
  let s = 0
  let l = (mx + mn) / 2
  if (d) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0)
    else if (mx === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h /= 6
  }
  l = Math.max(0, Math.min(1, l * mod + off))
  if (!s) return [l, l, l]
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const hue = (t0) => {
    const t = t0 < 0 ? t0 + 1 : t0 > 1 ? t0 - 1 : t0
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  return [hue(h + 1 / 3), hue(h), hue(h - 1 / 3)]
}

function warnaBlok(blok, tema) {
  const m = /<a:(srgbClr|schemeClr)\b[^>]*?\sval="([^"]+)"[^>]*?(?:\/>|>([\s\S]*?)<\/a:\1>)/.exec(blok || '')
  if (!m) return null
  const hex = m[1] === 'srgbClr' ? m[2] : tema[SKEMA[m[2]]]
  if (!hex || !/^[0-9A-Fa-f]{6}$/.test(hex)) return null
  const anak = m[3] || ''
  const mod = Number((/<a:lumMod val="(\d+)"/.exec(anak) || [, 100000])[1]) / 100000
  const off = Number((/<a:lumOff val="(\d+)"/.exec(anak) || [, 0])[1]) / 100000
  const c = mod !== 1 || off !== 0 ? terangkan(ke255(hex), mod, off) : ke255(hex).map((v) => v / 255)
  return rgb(c[0], c[1], c[2])
}

// t = XML satu jangkar (anchor) dari berkas drawing; mengembalikan null kalau bukan bentuk.
export function bacaBentuk(t, tema) {
  const sp = /<xdr:sp\b[\s\S]*?<\/xdr:sp>/.exec(t)
  if (!sp) return null
  const spPr = (/<xdr:spPr\b[\s\S]*?<\/xdr:spPr>/.exec(sp[0]) || [''])[0]
  const prst = (/<a:prstGeom\b[^>]*?\sprst="([^"]+)"/.exec(spPr) || [, 'rect'])[1]
  const adjM = /<a:gd\b[^>]*?name="adj"[^>]*?fmla="val (\d+)"/.exec(spPr)
  const adj = adjM ? Number(adjM[1]) / 100000 : 0.16667

  const garisM = /<a:ln\b([^>]*?)(?:\/>|>([\s\S]*?)<\/a:ln>)/.exec(spPr)
  const garisIsi = garisM ? garisM[2] || '' : ''
  const lebarGaris = garisM && /\sw="(\d+)"/.exec(garisM[1])
  const garis =
    garisM && /<a:noFill\s*\/>/.test(garisIsi)
      ? null
      : {
          warna: warnaBlok(garisIsi, tema) || rgb(0x7f / 255, 0x7f / 255, 0x7f / 255),
          tebal: lebarGaris ? Number(lebarGaris[1]) / 12700 : 2.25,
        }

  const sisa = spPr
    .replace(/<a:ln\b[^>]*?\/>|<a:ln\b[\s\S]*?<\/a:ln>/, '')
    .replace(/<a:effectLst>[\s\S]*?<\/a:effectLst>/, '')
    .replace(/<a:prstGeom[\s\S]*?<\/a:prstGeom>/, '')
  const isi = /<a:noFill\s*\/>/.test(sisa) ? null : warnaBlok(sisa, tema) || rgb(0xf2 / 255, 0xf2 / 255, 0xf2 / 255)

  // bayangan: dari effectLst bentuk, atau dari gaya bawaan (effectRef) bila tidak dikosongkan
  let bayangan = null
  const sh = /<a:outerShdw\b([^>]*)>/.exec(spPr)
  const efekGaya = Number((/<a:effectRef\b[^>]*?idx="(\d+)"/.exec(sp[0]) || [, 0])[1])
  if (sh || (efekGaya > 0 && !/<a:effectLst\s*\/>/.test(spPr))) {
    const dist = sh && /\sdist="(\d+)"/.exec(sh[1]) ? Number(/\sdist="(\d+)"/.exec(sh[1])[1]) / 12700 : 3
    const arah = sh && /\sdir="(\d+)"/.exec(sh[1]) ? Number(/\sdir="(\d+)"/.exec(sh[1])[1]) / 60000 : 45
    const rad = (arah * Math.PI) / 180
    bayangan = { dx: dist * Math.cos(rad), dy: dist * Math.sin(rad) }
  }
  return { prst, adj, isi, garis, bayangan }
}

function jalurBentuk(prst, adj, w, h) {
  if (prst === 'ellipse') {
    const a = w / 2
    const c = h / 2
    return `M0,${c} A${a},${c} 0 1,0 ${w},${c} A${a},${c} 0 1,0 0,${c} Z`
  }
  if (prst === 'roundRect') {
    const r = Math.min(w, h) * Math.min(adj, 0.5)
    return `M${r},0 L${w - r},0 Q${w},0 ${w},${r} L${w},${h - r} Q${w},${h} ${w - r},${h} L${r},${h} Q0,${h} 0,${h - r} L0,${r} Q0,0 ${r},0 Z`
  }
  return `M0,0 L${w},0 L${w},${h} L0,${h} Z`
}

// x, y = pojok kiri atas bentuk (y diukur dari atas halaman); ph = tinggi halaman
export function gambarBentuk(hal, b, x, y, w, h, ph, skala) {
  if (!(w > 0) || !(h > 0) || (!b.isi && !b.garis)) return
  const d = jalurBentuk(b.prst, b.adj, w, h)
  if (b.bayangan) {
    hal.drawSvgPath(d, { x: x + b.bayangan.dx * skala, y: ph - y - b.bayangan.dy * skala, color: rgb(0, 0, 0), opacity: 0.28 })
  }
  const opsi = { x, y: ph - y }
  if (b.isi) opsi.color = b.isi
  if (b.garis) {
    opsi.borderColor = b.garis.warna
    opsi.borderWidth = b.garis.tebal * skala
  }
  hal.drawSvgPath(d, opsi)
}
