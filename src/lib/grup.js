// Pengelompokan nama. Setiap nama punya `grup` (teks id grup atau null). Nama satu grup ditaruh berurutan.
// Warna grup acak (tersimpan di id grup) dan dijaga supaya grup yang berdekatan tidak mirip (web dan PDF memakai perhitungan yang sama).

// Warna acak: sudut warna (hue 0-359) diundi saat grup dibuat dan ikut tersimpan di id grup ("<hue>:<kode>"), jadi
// warnanya tetap sama setiap dibuka dan sama di web dan PDF. Id lama tanpa hue diubah jadi hue dari kodenya.
function hueDariId(id) {
  const m = /^(\d{1,3}):/.exec(id)
  if (m) return Number(m[1]) % 360
  let h = 0
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
}
const jarakHue = (a, b) => Math.min(Math.abs(a - b) % 360, 360 - (Math.abs(a - b) % 360))

function hslKeHex(h, s, l) {
  const a = s * Math.min(l, 1 - l)
  const f = (n) => {
    const k = (n + h / 30) % 12
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(v * 255).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}
export const hueKeHex = (h) => hslKeHex(h, 0.68, 0.42)

// Id grup baru dengan warna acak yang dijauhkan dari warna grup lain yang sudah ada.
export function idGrupBaru(daftar) {
  const ada = [...new Set(daftar.filter((d) => d.grup).map((d) => hueDariId(d.grup)))]
  let hue = Math.floor(Math.random() * 360)
  for (let i = 0; i < 60 && ada.some((h) => jarakHue(h, hue) < 35); i++) hue = Math.floor(Math.random() * 360)
  const kode = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}${Math.random().toString(36).slice(2, 8)}`
  return `${hue}:${kode}`
}

// Deretan nama berurutan yang satu grup (minimal 2 nama) = satu "blok" yang dilingkari.
function cariBlok(daftar) {
  const blok = []
  let i = 0
  while (i < daftar.length) {
    const g = daftar[i].grup
    let j = i
    if (g) while (j + 1 < daftar.length && daftar[j + 1].grup === g) j++
    if (g && j > i) blok.push({ grup: g, awal: i, akhir: j })
    i = j + 1
  }
  return blok
}

// Warna tiap grup. Blok yang bertetangga (blok sebelum dan sesudahnya dalam daftar) selalu berbeda warna.
export function warnaGrup(daftar) {
  const blok = cariBlok(daftar)
  const tetangga = new Map()
  const tambah = (a, b) => {
    if (a === b) return
    if (!tetangga.has(a)) tetangga.set(a, new Set())
    tetangga.get(a).add(b)
  }
  blok.forEach((b, i) => {
    if (i > 0) {
      tambah(b.grup, blok[i - 1].grup)
      tambah(blok[i - 1].grup, b.grup)
    }
  })
  // hue tiap grup; kalau bertetangga terlalu mirip dengan grup lain (kurang dari 40 derajat), digeser sampai cukup beda
  const hue = new Map()
  for (const b of blok) {
    if (hue.has(b.grup)) continue
    const dekat = [...(tetangga.get(b.grup) || [])].map((g) => hue.get(g)).filter((h) => h !== undefined)
    let h = hueDariId(b.grup)
    for (let i = 0; i < 12 && dekat.some((x) => jarakHue(x, h) < 40); i++) h = (h + 47) % 360
    hue.set(b.grup, h)
  }
  const warna = new Map([...hue].map(([g, h]) => [g, hueKeHex(h)]))
  return { blok, warna }
}

// Untuk tampilan web: id nama -> { warna, awal, akhir } (hanya nama yang ada di blok grup).
export function posisiGrup(daftar) {
  const { blok, warna } = warnaGrup(daftar)
  const peta = new Map()
  for (const b of blok) {
    for (let i = b.awal; i <= b.akhir; i++) {
      peta.set(daftar[i].id, { warna: warna.get(b.grup), awal: i === b.awal, akhir: i === b.akhir })
    }
  }
  return peta
}

// Untuk PDF: warna per nomor urut nama (indeks 0..n-1), atau null kalau tidak digrup.
export function tandaGrupPdf(daftar) {
  const peta = posisiGrup(daftar)
  return daftar.map((d) => peta.get(d.id)?.warna ?? null)
}

// Grup yang anggotanya kurang dari 2 dibubarkan.
export function rapikanGrup(daftar) {
  const hitung = new Map()
  daftar.forEach((d) => d.grup && hitung.set(d.grup, (hitung.get(d.grup) || 0) + 1))
  return daftar.map((d) => (d.grup && hitung.get(d.grup) < 2 ? { ...d, grup: null } : d))
}

// Jadikan nama yang dipilih satu grup baru; mereka dikumpulkan berurutan, mulai dari posisi nama terpilih yang paling atas.
export function buatGrup(daftar, pilih, idBaru) {
  const awal = daftar.findIndex((d) => pilih.has(d.id))
  if (awal < 0) return daftar
  const dipilih = daftar.filter((d) => pilih.has(d.id)).map((d) => ({ ...d, grup: idBaru }))
  const sisa = daftar.filter((d) => !pilih.has(d.id))
  const posisi = daftar.slice(0, awal).filter((d) => !pilih.has(d.id)).length
  return rapikanGrup([...sisa.slice(0, posisi), ...dipilih, ...sisa.slice(posisi)])
}

// Keluarkan nama yang dipilih dari grupnya.
export function lepasGrup(daftar, pilih) {
  return rapikanGrup(daftar.map((d) => (pilih.has(d.id) ? { ...d, grup: null } : d)))
}
