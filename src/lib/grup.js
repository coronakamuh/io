// Pengelompokan nama. Setiap nama punya `grup` (teks id grup atau null). Nama satu grup ditaruh berurutan.
// Warna grup tidak disimpan: dihitung dari urutan daftar supaya grup yang berdekatan tidak pernah sama warnanya
// (web dan PDF memakai perhitungan yang sama).

export const PALET_GRUP = ['#E67E22', '#16A085', '#8E44AD', '#2980B9', '#C0392B', '#B7950B', '#27AE60', '#D81B60', '#5D6D7E']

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
  const warna = new Map()
  for (const b of blok) {
    if (warna.has(b.grup)) continue
    const dipakai = new Set([...(tetangga.get(b.grup) || [])].map((g) => warna.get(g)).filter(Boolean))
    const pilihan = PALET_GRUP.find((w) => !dipakai.has(w)) || PALET_GRUP[warna.size % PALET_GRUP.length]
    warna.set(b.grup, pilihan)
  }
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
