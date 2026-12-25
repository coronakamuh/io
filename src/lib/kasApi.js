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

// ---- Pengeluaran kas (tabel lot_kas_keluar): tanggal, keterangan bebas, nominal (awal 0) ----
export const NOMINAL_KELUAR_BAWAAN = 0
const KOLOM_KELUAR = 'id, tanggal, keterangan, nominal, dibuat'

export async function ambilKeluar() {
  const { data, error } = await supabase
    .from('lot_kas_keluar')
    .select(KOLOM_KELUAR)
    .order('tanggal', { ascending: true })
    .order('dibuat', { ascending: true })
  if (error) throw error
  return data
}

export async function tambahKeluar({ tanggal, keterangan, nominal }) {
  const { data, error } = await supabase
    .from('lot_kas_keluar')
    .insert({ tanggal, keterangan, nominal })
    .select(KOLOM_KELUAR)
    .single()
  if (error) throw error
  return data
}

export async function ubahKeluar(id, { tanggal, keterangan, nominal }) {
  const { data, error } = await supabase
    .from('lot_kas_keluar')
    .update({ tanggal, keterangan, nominal })
    .eq('id', id)
    .select(KOLOM_KELUAR)
    .single()
  if (error) throw error
  return data
}

export async function hapusKeluar(id) {
  const { error } = await supabase.from('lot_kas_keluar').delete().eq('id', id)
  if (error) throw error
}

// ---- Pinjaman internal (tabel lot_pinjaman): uang yang dipinjam; belum lunas mengurangi saldo ----
const KOLOM_PINJAM = 'id, tanggal, peminjam, keterangan, nominal, lunas, tanggal_lunas, dibuat'

export async function ambilPinjaman() {
  const { data, error } = await supabase
    .from('lot_pinjaman')
    .select(KOLOM_PINJAM)
    .order('tanggal', { ascending: true })
    .order('dibuat', { ascending: true })
  if (error) throw error
  return data
}

export async function tambahPinjaman({ tanggal, peminjam, keterangan, nominal }) {
  const { data, error } = await supabase
    .from('lot_pinjaman')
    .insert({ tanggal, peminjam, keterangan, nominal })
    .select(KOLOM_PINJAM)
    .single()
  if (error) throw error
  return data
}

export async function ubahPinjaman(id, isi) {
  const { data, error } = await supabase
    .from('lot_pinjaman')
    .update(isi)
    .eq('id', id)
    .select(KOLOM_PINJAM)
    .single()
  if (error) throw error
  return data
}

export async function hapusPinjaman(id) {
  const { error } = await supabase.from('lot_pinjaman').delete().eq('id', id)
  if (error) throw error
}

// ---- Format tanggal dan uang (tanggal disimpan sebagai 'YYYY-MM-DD', tampil dd-mm-yyyy) ----
export function formatTanggal(iso) {
  const [y, m, d] = iso.split('-')
  return `${d}-${m}-${y}`
}

// Tampilan tabel: 2026-12-01 -> 1 Des 2026
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
export function formatTanggalPendek(iso) {
  const [y, m, d] = iso.split('-')
  return `${Number(d)} ${BULAN_PENDEK[Number(m) - 1]} ${y}`
}

// Uang dengan titik ribuan: 20000 -> 20.000
export function formatRupiah(n) {
  return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

// Ketikan tanggal: hanya angka, tanda hubung disisipkan otomatis (ddmmyyyy -> dd-mm-yyyy)
export function rapikanKetikTanggal(teks) {
  const a = String(teks).replace(/\D/g, '').slice(0, 8)
  if (a.length <= 2) return a
  if (a.length <= 4) return `${a.slice(0, 2)}-${a.slice(2)}`
  return `${a.slice(0, 2)}-${a.slice(2, 4)}-${a.slice(4)}`
}

// 'dd-mm-yyyy' -> 'YYYY-MM-DD'; null kalau bukan tanggal yang benar
export function teksKeIso(teks) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(String(teks).trim())
  if (!m) return null
  const [, d, mo, y] = m
  const t = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)))
  if (t.getUTCFullYear() !== Number(y) || t.getUTCMonth() !== Number(mo) - 1 || t.getUTCDate() !== Number(d)) return null
  return `${y}-${mo}-${d}`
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
