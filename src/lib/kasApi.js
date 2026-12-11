import { supabase } from './supabase.js'

export const NOMINAL_BAWAAN = 20000
const KOLOM = 'id, tanggal, penerima, nominal, dibuat'

export async function ambilKas() {
  const { data, error } = await supabase
    .from('lot_kas')
    .select(KOLOM)
    .order('tanggal', { ascending: true })
    .order('dibuat', { ascending: true })
  if (error) throw error
  return data
}

export async function tambahKas({ tanggal, penerima, nominal }) {
  const { data, error } = await supabase
    .from('lot_kas')
    .insert({ tanggal, penerima, nominal })
    .select(KOLOM)
    .single()
  if (error) throw error
  return data
}

export async function ubahKas(id, { tanggal, penerima, nominal }) {
  const { data, error } = await supabase
    .from('lot_kas')
    .update({ tanggal, penerima, nominal })
    .eq('id', id)
    .select(KOLOM)
    .single()
  if (error) throw error
  return data
}

export async function hapusKas(id) {
  const { error } = await supabase.from('lot_kas').delete().eq('id', id)
  if (error) throw error
}

// ---- Format tanggal dan uang (tanggal disimpan sebagai 'YYYY-MM-DD') ----
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

export function formatTanggal(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  const hari = HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${hari}, ${d} ${BULAN[m - 1]} ${y}`
}

export function formatRupiah(n) {
  return Number(n || 0).toLocaleString('id-ID')
}

export function hariIni() {
  const t = new Date()
  const p = (x) => String(x).padStart(2, '0')
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`
}

export function tambahHari(iso, hari) {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + hari))
  const p = (x) => String(x).padStart(2, '0')
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`
}

export function pesanKas() {
  return 'Terjadi kesalahan saat menghubungi database. Coba lagi.'
}
