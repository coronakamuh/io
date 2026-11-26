import { supabase } from './supabase.js'

// Catatan perubahan (tambah, ubah, hapus, pindah, urungkan, ulangi) beserta waktunya.
// Gagal mencatat tidak boleh mengganggu pekerjaan utama, jadi error hanya diabaikan.
export async function tulisRiwayat(entri) {
  if (!entri || entri.length === 0) return
  try {
    const { error } = await supabase.from('lot_riwayat').insert(
      entri.map((e) => ({ aksi: e.aksi, nama: e.nama ?? null, nomor: e.nomor ?? null, keterangan: e.keterangan ?? null })),
    )
    if (error) console.warn('Riwayat tidak tersimpan:', error.message)
  } catch (e) {
    console.warn('Riwayat tidak tersimpan:', e)
  }
}

export async function ambilRiwayat(batas = 500) {
  const { data, error } = await supabase
    .from('lot_riwayat')
    .select('id, waktu, aksi, nama, nomor, keterangan')
    .order('waktu', { ascending: false })
    .limit(batas)
  if (error) throw error
  return data
}
